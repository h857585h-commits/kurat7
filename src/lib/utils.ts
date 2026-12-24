export function todayKey() { return new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10); }
export function addDays(date: string, count: number) { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + count); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function compactNumber(number: number) { return number >= 1000 ? `${(number / 1000).toFixed(1)} ألف` : String(number); }
export type CompressedImage = { dataUrl: string; originalBytes: number; compressedBytes: number; width: number; height: number };

/** Decode, resize, and compress uploads before they are sent to the server/database. */
export async function compressImage(file: File): Promise<CompressedImage> {
  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name);
  if (!isImage) throw new Error('اختر صورة بصيغة JPG أو PNG أو WebP');
  if (file.size > 20 * 1024 * 1024) throw new Error('حجم الصورة الأصلية كبير جداً؛ الحد الأقصى 20 ميغابايت');

  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (!img.naturalWidth || !img.naturalHeight || img.naturalWidth * img.naturalHeight > 50_000_000) {
      throw new Error('أبعاد الصورة كبيرة جداً؛ اختر صورة بأبعاد أقل من 50 ميغابكسل');
    }

    const maxDim = 512;
    let scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    let dataUrl = '';
    let width = 0;
    let height = 0;
    // Keep the encoded image small even when a PNG has lots of detail.
    for (let attempt = 0; attempt < 5; attempt++) {
      width = Math.max(1, Math.round(img.naturalWidth * scale));
      height = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('تعذّرت معالجة الصورة؛ جرّب صورة أخرى');
      ctx.drawImage(img, 0, 0, width, height);
      const quality = Math.max(0.52, 0.82 - attempt * 0.08);
      try {
        dataUrl = canvas.toDataURL('image/webp', quality);
      } catch {
        dataUrl = canvas.toDataURL('image/png');
      }
      canvas.width = 0;
      canvas.height = 0;
      const compressedBytes = Math.ceil((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);
      if (compressedBytes <= 300 * 1024) break;
      scale *= 0.78;
    }
    if (!dataUrl || dataUrl.length > 420_000) throw new Error('تعذّر ضغط الصورة إلى حجم مناسب؛ جرّب صورة أبسط أو أصغر');
    const compressedBytes = Math.ceil((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);
    return { dataUrl, originalBytes: file.size, compressedBytes, width, height };
  } catch (error) {
    if (error instanceof Error && (error.message.includes('تعذّرت') || error.message.includes('كبير') || error.message.includes('أبعاد') || error.message.includes('ضغط'))) throw error;
    throw new Error('تعذّر فتح الصورة. جرّب صيغة JPG أو PNG أو WebP');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function imageFile(file: File, scope: 'public' | 'private' = 'public', conversationId?: number): Promise<string> {
  const compressed = await compressImage(file);
  const { uploadPreparedImage } = await import('@/lib/media-upload');
  return uploadPreparedImage(compressed, file.name, scope, conversationId);
}

export function formatFileSize(bytes: number): string {
  return bytes < 1024 ? `${bytes} بايت` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(0)} كيلوبايت` : `${(bytes / (1024 * 1024)).toFixed(1)} ميغابايت`;
}
export type MediaKind = 'image' | 'video' | 'audio' | 'file';
/** Images are normalized to small transparent-capable WebP; all media is uploaded to persistent object storage. */
export async function mediaFile(file: File, kind: MediaKind, maxMb = 50, options: { scope?: 'public' | 'private'; conversationId?: number } = {}): Promise<string> {
  if (kind === 'image') return imageFile(file, options.scope, options.conversationId);
  if (file.size > maxMb * 1024 * 1024) throw new Error(`حجم الملف يجب أن يكون أقل من ${maxMb} ميغابايت`);
  if (!file.type.startsWith(`${kind}/`) && kind !== 'file') throw new Error('نوع الملف غير مطابق للنوع المختار');
  const { uploadMediaFile } = await import('@/lib/media-upload');
  return uploadMediaFile(file, kind, options.scope, options.conversationId);
}

/** Records a voice note and returns its data URL for immediate preview/upload. */
export function recordVoice(maxSeconds = 60): Promise<{ url: string; duration: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.mediaDevices?.getUserMedia) { reject(new Error('المتصفح لا يدعم تسجيل الصوت')); return; }
    void navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      const rec = new MediaRecorder(stream); const parts: BlobPart[] = []; const started = Date.now();
      rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(parts, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => resolve({ url: String(reader.result), duration: Math.max(1, Math.round((Date.now() - started) / 1000)) });
        reader.onerror = () => reject(new Error('تعذّر حفظ التسجيل'));
        reader.readAsDataURL(blob);
      };
      rec.onerror = () => reject(new Error('فشل التسجيل'));
      rec.start();
      const stopper = setTimeout(() => rec.state !== 'inactive' && rec.stop(), maxSeconds * 1000);
      (globalThis as unknown as { __manarStopVoice?: () => void }).__manarStopVoice = () => { clearTimeout(stopper); if (rec.state !== 'inactive') rec.stop(); };
    }).catch(() => reject(new Error('امنح الإذن باستخدام الميكروفون')));
  });
}
export async function copyText(value: string) { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(value); return; } const el = document.createElement('textarea'); el.value = value; el.style.position = 'fixed'; el.style.opacity = '0'; document.body.appendChild(el); el.select(); const ok = document.execCommand('copy'); el.remove(); if (!ok) throw new Error('انسخ الرابط الظاهر يدوياً'); }
export function hexAlpha(hex: string, alpha: string) { return /^#[0-9a-f]{6}$/i.test(hex) ? hex + alpha : hex; }

// shadcn helper kept for the template ui primitives.
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }
