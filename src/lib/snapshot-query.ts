import { queryOptions } from '@tanstack/react-query';
import { fetchSnapshot } from '@/lib/app.functions';
import type { Snapshot } from '@/lib/data';

const CACHE_KEY = 'manar-offline-snapshot';

export const snapshotQuery = (authKey: string) => queryOptions({
  queryKey: ['snapshot', authKey],
  queryFn: async (): Promise<Snapshot> => {
    try {
      const snap = await fetchSnapshot();
      if (typeof window !== 'undefined' && snap) {
        try {
          // حفظ أحدث لقطة بيانات بذاكرة المتصفح للرجوع لها بدون نت
          localStorage.setItem(CACHE_KEY, JSON.stringify(snap));
        } catch {
          /* في حال امتلاء الذاكرة يتم التجاوز بأمان */
        }
      }
      return snap;
    } catch (err) {
      // عند فشل الاتصال بالإنترنت، استرجع فوراً آخر نسخة تم حفظها
      if (typeof window !== 'undefined') {
        try {
          const cached = localStorage.getItem(CACHE_KEY);
          if (cached) {
            return JSON.parse(cached) as Snapshot;
          }
        } catch {
          /* فشل قراءة الكاش */
        }
      }
      throw err;
    }
  },
  // Keep the shared site snapshot warm across route changes; mutations explicitly invalidate it.
  staleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
  refetchOnWindowFocus: false, // منع تجميد الصفحة عند الرجوع للمتصفح
});
