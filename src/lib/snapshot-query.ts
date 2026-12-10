import { queryOptions } from '@tanstack/react-query';
import { fetchSnapshot } from '@/lib/app.functions';

export const snapshotQuery = (authKey: string) => queryOptions({
  queryKey: ['snapshot', authKey],
  queryFn: () => fetchSnapshot(),
  staleTime: 120_000, // الاحتفاظ بالبيانات دقيقتين لجعل التنقل بين الصفحات لحظياً
  refetchOnWindowFocus: false, // منع تجميد الصفحة عند الرجوع للمتصفح
});
