import { createFileRoute } from '@tanstack/react-router';
import { getCurrentUser } from '@/lib/auth';
import { exportBackup } from '@/lib/backup.server';

const message = (text: string, status: number) => new Response(JSON.stringify({ error: text }), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

async function download(request: Request) {
  try {
    const me = await getCurrentUser(request.headers.get('authorization'));
    if (!me) return message('سجّل دخولك أولاً', 401);
    if (me.role !== 'super') return message('هذا الإجراء متاح لمدير المنصة فقط', 403);
    const data = await exportBackup();
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < bytes.length; i += 64 * 1024) controller.enqueue(bytes.slice(i, i + 64 * 1024));
        controller.close();
      },
    });
    const skipped = Array.isArray(data.skippedTables) ? data.skippedTables.join(',') : '';
    return new Response(stream, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="manar-backup-${new Date().toISOString().slice(0, 10)}.json"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...(skipped ? { 'X-Manar-Skipped-Tables': skipped } : {}) } });
  } catch {
    return message('تعذّر تصدير النسخة الاحتياطية. تأكد من اتصال قاعدة البيانات وحاول مجدداً.', 503);
  }
}

export const Route = createFileRoute('/api/backup')({ server: { handlers: { GET: ({ request }) => download(request) } } });
