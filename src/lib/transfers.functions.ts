import { createServerFn } from '@tanstack/react-start';
import { db } from '@/db';
import { transferRequests } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';

export const fetchTransfers = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    const me = await getCurrentUser();
    const rows = await db.select().from(transferRequests);
    const transfers = rows.filter(request => request.status === 'completed' || me?.role === 'super' || Boolean(me && (request.initiatedBy === me.id || request.fromTeamId === me.teamId || request.toTeamId === me.teamId)));
    return { ready: true, transfers };
  } catch (error) {
    console.warn('[manar] transfer storage is unavailable:', error instanceof Error ? error.message : String(error));
    return { ready: false, transfers: [] };
  }
});
