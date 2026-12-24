import { prepareMediaUpload } from '@/lib/app.functions';
import { supabase } from '@/integrations/supabase/client';
import { MAX_MEDIA_BYTES, mediaUploadDetails, type MediaScope, type UploadKind } from '@/lib/media';
import type { CompressedImage } from '@/lib/utils';

export async function uploadMediaFile(file: File, kind: UploadKind, scope: MediaScope = 'public', conversationId?: number): Promise<string> {
  if (!file.size || file.size > MAX_MEDIA_BYTES) throw new Error('حجم الملف يجب أن يكون بين 1 بايت و50 ميغابايت');
  mediaUploadDetails(kind, file.type, file.name, file.size);
  const prepared = await prepareMediaUpload({ data: { kind, contentType: file.type, name: file.name, size: file.size, scope, ...(conversationId === undefined ? {} : { conversationId }) } });
  if (!prepared.ok) throw new Error(prepared.error);
  const { data, error } = await supabase.storage.from(prepared.data.bucket).uploadToSignedUrl(prepared.data.path, prepared.data.token, file, { contentType: prepared.data.contentType, upsert: false });
  if (error || !data) throw new Error(error?.message?.includes('size') ? 'الملف أكبر من سعة التخزين المسموحة. اختر ملفاً أصغر.' : 'تعذّر رفع الملف إلى التخزين. تأكد من اتصالك وحاول مجدداً.');
  return prepared.data.url;
}

export async function uploadPreparedImage(image: CompressedImage, name = 'image.webp', scope: MediaScope = 'public', conversationId?: number): Promise<string> {
  const match = /^data:([^;,]+);base64,(.+)$/.exec(image.dataUrl);
  if (!match) throw new Error('تعذّر تجهيز الصورة للرفع');
  const bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0));
  const file = new File([bytes], name.replace(/\.[^.]+$/, '') + (match[1] === 'image/png' ? '.png' : '.webp'), { type: match[1] });
  return uploadMediaFile(file, 'image', scope, conversationId);
}

export async function uploadRecordedVoice(dataUrl: string, conversationId: number): Promise<string> {
  const match = /^data:([^;,]+)(?:;[^,]*)?;base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error('تعذّر تجهيز الرسالة الصوتية');
  const bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0));
  const type = match[1];
  const file = new File([bytes], type.includes('ogg') ? 'voice.ogg' : type.includes('mp4') ? 'voice.m4a' : 'voice.webm', { type });
  return uploadMediaFile(file, 'audio', 'private', conversationId);
}
