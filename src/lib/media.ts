export type MediaScope = 'public' | 'private';
export type UploadKind = 'image' | 'video' | 'audio' | 'file';

export const PUBLIC_MEDIA_BUCKET = 'manar-media';
export const PRIVATE_MEDIA_BUCKET = 'manar-private';
export const MAX_MEDIA_BYTES = 50 * 1024 * 1024;

export type MediaReference = { scope: MediaScope; ownerId: number; conversationId?: number; objectPath: string; path: string };

const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const publicPattern = new RegExp(`^/api/media/public/([1-9][0-9]{0,9})/(${uuid}\\.[a-z0-9]{1,10})$`, 'i');
const privatePattern = new RegExp(`^/api/media/private/([1-9][0-9]{0,9})/(?:chat-([1-9][0-9]{0,9})/)?(${uuid}\\.[a-z0-9]{1,10})$`, 'i');

export function parseMediaReference(value: string): MediaReference | null {
  if (typeof value !== 'string' || value.length > 400) return null;
  const path = value.split(/[?#]/, 1)[0];
  const publicMatch = publicPattern.exec(path);
  const privateMatch = privatePattern.exec(path);
  if (publicMatch) return { scope: 'public', ownerId: Number(publicMatch[1]), objectPath: `${publicMatch[1]}/${publicMatch[2]}`, path };
  if (privateMatch) return { scope: 'private', ownerId: Number(privateMatch[1]), conversationId: privateMatch[2] ? Number(privateMatch[2]) : undefined, objectPath: `${privateMatch[1]}/${privateMatch[2] ? `chat-${privateMatch[2]}/` : ''}${privateMatch[3]}`, path };
  return null;
}

export function normalizeMediaReference(value: string, ownerId?: number): string {
  const ref = parseMediaReference(value);
  if (!ref) return value;
  if (ownerId !== undefined && ref.scope === 'private' && ref.ownerId !== ownerId) throw new Error('لا يمكنك استخدام مرفق خاص لمستخدم آخر');
  return ref.path;
}

const mimeByExtension: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', heic: 'image/heic', heif: 'image/heif', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', m4v: 'video/mp4', ogg: 'audio/ogg', oga: 'audio/ogg', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', pdf: 'application/pdf', txt: 'text/plain', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', zip: 'application/zip', csv: 'text/csv' };
const fileTypes = new Set(['application/pdf', 'application/octet-stream', 'text/plain', 'text/csv', 'application/zip', 'application/x-zip-compressed', 'application/msword', 'application/vnd.ms-excel', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.openxmlformats-officedocument.presentationml.presentation']);

export function mediaUploadDetails(kind: UploadKind, mime: string, name: string, size: number) {
  if (!['image', 'video', 'audio', 'file'].includes(kind)) throw new Error('نوع المرفق غير مدعوم');
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_MEDIA_BYTES) throw new Error('حجم الملف يجب أن يكون بين 1 بايت و50 ميغابايت');
  const rawExt = name.split('.').pop()?.toLowerCase() || '';
  const ext = /^[a-z0-9]{1,10}$/.test(rawExt) ? rawExt : '';
  const supplied = mime.split(';', 1)[0].trim().toLowerCase();
  const type = supplied === 'image/jpg' ? 'image/jpeg' : supplied && supplied !== 'application/octet-stream' ? supplied : mimeByExtension[ext] || 'application/octet-stream';
  if (kind !== 'file' && !type.startsWith(`${kind}/`)) throw new Error('نوع الملف غير مطابق للنوع المختار');
  if (kind === 'file' && !fileTypes.has(type) && !/^(image|video|audio)\//.test(type)) throw new Error('نوع الملف غير مدعوم للأمان');
  if (type === 'image/svg+xml' || type === 'text/html' || type === 'application/javascript') throw new Error('نوع الملف غير مدعوم للأمان');
  const extension = ext && (mimeByExtension[ext] === type || (ext === 'webm' && type === 'audio/webm') || (ext === 'ogg' && type === 'video/ogg')) ? ext : Object.keys(mimeByExtension).find(key => mimeByExtension[key] === type) || 'bin';
  return { type, extension };
}

export function mediaUrlIsLegacy(value: string, kind: string) {
  if (/^data:(image|video|audio)\/(png|jpeg|jpg|webp|gif|avif|mp4|webm|ogg|mpeg|wav|quicktime|mov)(?:;[a-z0-9=.+-]+)*;base64,/i.test(value)) return true;
  return kind === 'file' && /^data:(application\/(pdf|octet-stream)|text\/plain)(?:;[a-z0-9=.+-]+)*;base64,/i.test(value);
}
