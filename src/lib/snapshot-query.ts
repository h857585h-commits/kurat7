import { queryOptions } from '@tanstack/react-query';
import { fetchSnapshot } from '@/lib/app.functions';
import type { Snapshot } from '@/lib/data';
import { readSnapshotCache, writeSnapshotCache } from '@/lib/snapshot-cache';

export const snapshotQuery = (authKey: string) => queryOptions({
  queryKey: ['snapshot', authKey],
  queryFn: async (): Promise<Snapshot> => {
    try {
      const snap = await fetchSnapshot();
      if (snap?.dbError) {
        const cached = await readSnapshotCache(authKey);
        return cached ? { ...cached, dbError: snap.dbError } : snap;
      }
      if (snap) void writeSnapshotCache(authKey, snap);
      return snap;
    } catch (err) {
      const cached = await readSnapshotCache(authKey);
      if (cached) return { ...cached, dbError: 'تعذّر الاتصال بالخادم' };
      throw err;
    }
  },
  staleTime: 120_000, // keep the shared snapshot warm during navigation
  gcTime: 5 * 60_000,
  refetchOnWindowFocus: false, // منع تجميد الصفحة عند الرجوع للمتصفح
});
