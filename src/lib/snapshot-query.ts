import { queryOptions } from '@tanstack/react-query';
import { fetchSnapshot } from '@/lib/app.functions';
import type { Snapshot } from '@/lib/data';
import { readSnapshotCache, writeSnapshotCache } from '@/lib/snapshot-cache';
import { emptySnapshot, isSnapshotForAccount, lastGoodSnapshot, SNAPSHOT_CONNECTION_ERROR } from '@/lib/snapshot-state';

export const snapshotQuery = (authKey: string) => {
  const queryKey = ['snapshot', authKey] as const;
  return queryOptions({
    queryKey,
    queryFn: async ({ client }): Promise<Snapshot> => {
      const fallback = async (message = SNAPSHOT_CONNECTION_ERROR): Promise<Snapshot> => {
        const previous = lastGoodSnapshot(client.getQueryData(queryKey), authKey);
        const cached = previous || await readSnapshotCache(authKey);
        return cached ? { ...cached, dbError: message, fromCache: true } : emptySnapshot(message);
      };
      try {
        const snap = await fetchSnapshot();
        if (!isSnapshotForAccount(snap, authKey)) return fallback();
        if (snap.dbError) return fallback();
        const fresh = { ...snap, dbError: null, fromCache: false };
        void writeSnapshotCache(authKey, fresh).catch(() => {});
        return fresh;
      } catch {
        return fallback();
      }
    },
    staleTime: query => query.state.data?.dbError ? 0 : 120_000,
    gcTime: 5 * 60_000,
    refetchOnMount: true,
    refetchOnReconnect: true,
    refetchOnWindowFocus: false,
    refetchInterval: query => query.state.data?.dbError ? 30_000 : false,
    refetchIntervalInBackground: false,
  });
};
