import { createFileRoute } from '@tanstack/react-router';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import * as s from '@/db/schema';

export const Route = createFileRoute('/api/team-logo')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const id = Number(new URL(request.url).searchParams.get('id'));
        if (!Number.isSafeInteger(id) || id < 1) return new Response('Not found', { status: 404 });
        try {
          const [team] = await db.select({ logo: s.teams.logo }).from(s.teams).where(eq(s.teams.id, id)).limit(1);
          if (!team?.logo) return new Response('Not found', { status: 404 });
          const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([a-z\d+/=]+)$/i.exec(team.logo);
          if (match) {
            const bytes = Uint8Array.from(atob(match[2]), char => char.charCodeAt(0));
            return new Response(bytes, {
              headers: {
                'Content-Type': match[1].toLowerCase().replace('jpg', 'jpeg'),
                'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
                'X-Content-Type-Options': 'nosniff',
              },
            });
          }
          if (/^https?:\/\//i.test(team.logo)) return Response.redirect(team.logo, 302);
          if (team.logo.startsWith('/') && !team.logo.startsWith('//')) return Response.redirect(new URL(team.logo, request.url), 302);
          return new Response('Not found', { status: 404 });
        } catch {
          return new Response('Logo unavailable', { status: 503, headers: { 'Cache-Control': 'no-store' } });
        }
      },
    },
  },
});
