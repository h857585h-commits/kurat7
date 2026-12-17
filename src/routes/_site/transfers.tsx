import { createFileRoute } from '@tanstack/react-router';
import { brandMeta } from '@/lib/brand';
import { TransfersView } from '@/components/transfers';

export const Route = createFileRoute('/_site/transfers')({
  head: ({ matches }) => ({ meta: brandMeta([
    { title: 'مركز الانتقالات | منصة المنار الرياضية' },
    { name: 'description', content: 'طلبات انتقال اللاعبين والأجهزة الفنية، الموافقات وسجل الانتقالات الرسمي.' },
  ], matches) }),
  component: TransfersView,
});
