import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { conversationMembers } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { MAX_MEDIA_BYTES, PRIVATE_MEDIA_BUCKET, PUBLIC_MEDIA_BUCKET, mediaUploadDetails, parseMediaReference, type MediaReference, type MediaScope, type UploadKind } from '@/lib/media';

const signingSecret = () => process.env.MEDIA_SIGNING_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const tokenSignature = (path: string, viewer: string, expires: number) => createHmac('sha256', signingSecret()).update(`${path}|${viewer}|${expires}`).digest('base64url');

export function signMediaReference(value: string, viewer: number | null = null): string {
  const ref = parseMediaReference(value);
  if (!ref || ref.scope !== 'private') return value;
  if (!signingSecret()) return ref.path;
  const key = viewer === null ? 'anon' : String(viewer);
  const expires = Math.floor(Date.now() / 1000) + 3600;
  return `${ref.path}?v=${key}&e=${expires}&s=${tokenSignature(ref.path, key, expires)}`;
}

export function verifyMediaToken(path: string, token: string | null, viewer: string | null, expires: string | null): number | null | false {
  if (!signingSecret() || !token || !viewer || !expires || !/^[0-9]{10,11}$/.test(expires) || !/^[A-Za-z0-9_-]{43}$/.test(token) || !/^(anon|[1-9][0-9]{0,9})$/.test(viewer)) return false;
  const expiry = Number(expires);
  if (expiry < Math.floor(Date.now() / 1000)) return false;
  const expected = tokenSignature(path, viewer, expiry);
  if (expected.length !== token.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(token))) return false;
  return viewer === 'anon' ? null : Number(viewer);
}

export async function canReadPrivateMedia(ref: MediaReference, viewer: number | null) {
  if (!ref.conversationId) return true;
  if (viewer === null) return false;
  const [membership] = await db.select({ id: conversationMembers.id }).from(conversationMembers).where(and(eq(conversationMembers.conversationId, ref.conversationId), eq(conversationMembers.userId, viewer))).limit(1);
  return Boolean(membership);
}

function publicStorageUrl(value: string) {
  const configured = process.env.SUPABASE_PUBLIC_URL || process.env.VITE_SUPABASE_URL || import.meta.env?.VITE_SUPABASE_URL;
  if (!configured) return value;
  try {
    const source = new URL(value);
    const publicUrl = new URL(configured);
    if (!['https:', 'http:'].includes(publicUrl.protocol)) return value;
    if (source.origin === publicUrl.origin) return value;
    const basePath = publicUrl.pathname.replace(/\/+$/, '');
    const storageIndex = source.pathname.indexOf('/storage/v1/');
    const path = storageIndex >= 0 ? source.pathname.slice(storageIndex) : source.pathname;
    const target = new URL(`${basePath}${path}${source.search}`, publicUrl.origin);
    return target.toString();
  } catch { return value; }
}

export async function storageUrl(ref: MediaReference) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const bucket = ref.scope === 'private' ? PRIVATE_MEDIA_BUCKET : PUBLIC_MEDIA_BUCKET;
  if (ref.scope === 'private') {
    const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUrl(ref.objectPath, 300);
    if (error || !data?.signedUrl) throw new Error('تعذّر فتح المرفق الخاص');
    return publicStorageUrl(data.signedUrl);
  }
  const { data } = supabaseAdmin.storage.from(bucket).getPublicUrl(ref.objectPath);
  if (!data?.publicUrl) throw new Error('تعذّر فتح المرفق');
  return publicStorageUrl(data.publicUrl);
}

export type UploadRequest = { kind: UploadKind; contentType: string; name: string; size: number; scope: MediaScope; conversationId?: number };
export async function prepareUpload(input: UploadRequest) {
  const me = await getCurrentUser();
  if (!me) throw new Error('سجّل دخولك أولاً لرفع الملفات');
  if (me.banned) throw new Error('تم حظر هذا الحساب من قِبل إدارة المنصة');
  if (input.scope !== 'public' && input.scope !== 'private') throw new Error('نطاق التخزين غير صالح');
  const { type, extension } = mediaUploadDetails(input.kind, input.contentType, input.name, input.size);
  if (input.size > MAX_MEDIA_BYTES) throw new Error('حجم الملف كبير جداً');
  if (input.conversationId !== undefined && (!Number.isSafeInteger(input.conversationId) || input.conversationId < 1)) throw new Error('المحادثة غير صالحة');
  if (input.conversationId !== undefined) {
    if (input.scope !== 'private') throw new Error('مرفقات المحادثات يجب أن تكون خاصة');
    const [membership] = await db.select({ id: conversationMembers.id }).from(conversationMembers).where(and(eq(conversationMembers.conversationId, input.conversationId), eq(conversationMembers.userId, me.id))).limit(1);
    if (!membership) throw new Error('لست ضمن هذه المحادثة');
  }
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('تخزين الملفات غير مهيّأ على الخادم. يجب إضافة عنوان Supabase ومفتاح الخدمة الآمن قبل رفع الملفات.');
  const fileName = `${randomUUID()}.${extension}`;
  const objectPath = `${me.id}/${input.conversationId ? `chat-${input.conversationId}/` : ''}${fileName}`;
  const bucket = input.scope === 'private' ? PRIVATE_MEDIA_BUCKET : PUBLIC_MEDIA_BUCKET;
  const path = `/api/media/${input.scope}/${objectPath}`;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const existing = await supabaseAdmin.storage.getBucket(bucket);
  if (existing.error && (existing.error.status === 404 || /not found|does not exist/i.test(existing.error.message))) {
    const created = await supabaseAdmin.storage.createBucket(bucket, { public: input.scope === 'public', fileSizeLimit: MAX_MEDIA_BYTES });
    if (created.error && !/already exists|duplicate/i.test(created.error.message)) throw new Error('تعذّر إنشاء حاوية التخزين. تأكد من صلاحية الخدمة في Supabase.');
  } else if (existing.error) {
    throw new Error('تعذّر الوصول إلى تخزين الملفات في Supabase. حاول لاحقاً.');
  } else if (existing.data?.public !== (input.scope === 'public')) {
    throw new Error('إعدادات خصوصية حاوية التخزين غير صحيحة. لم يتم رفع الملف.');
  }
  const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUploadUrl(objectPath, { upsert: false });
  if (error || !data?.token) throw new Error('تعذّر تجهيز التخزين. تأكد من إنشاء حاويات الوسائط في Supabase ثم حاول مجدداً.');
  return { bucket, path: objectPath, token: data.token, contentType: type, url: signMediaReference(path, me.id) };
}
