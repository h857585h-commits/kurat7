import { createFileRoute } from '@tanstack/react-router';
import { parseMediaReference } from '@/lib/media';
import { canReadPrivateMedia, storageUrl, verifyMediaToken } from '@/lib/media.server';

async function serve(request: Request) {
  const url = new URL(request.url);
  const ref = parseMediaReference(url.pathname);
  if (!ref) return new Response('Not found', { status: 404 });
  if (ref.scope === 'private') {
    const viewer = verifyMediaToken(ref.path, url.searchParams.get('s'), url.searchParams.get('v'), url.searchParams.get('e'));
    if (viewer === false) return new Response('Forbidden', { status: 403, headers: { 'Cache-Control': 'no-store' } });
    try {
      if (!await canReadPrivateMedia(ref, viewer)) return new Response('Forbidden', { status: 403, headers: { 'Cache-Control': 'no-store' } });
    } catch { return new Response('Media unavailable', { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
  }
  try {
    return new Response(null, { status: 302, headers: { Location: await storageUrl(ref), 'Cache-Control': ref.scope === 'public' ? 'public, max-age=3600' : 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch {
    return new Response('Media unavailable', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

export const Route = createFileRoute('/api/media/$')({ server: { handlers: { GET: ({ request }) => serve(request), HEAD: ({ request }) => serve(request) } } });
