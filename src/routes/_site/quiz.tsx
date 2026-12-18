import { brandMeta } from '@/lib/brand';
import { createFileRoute } from '@tanstack/react-router';
import { QuizView } from '@/components/quiz';

export const Route = createFileRoute('/_site/quiz')({
  head: ({ matches }) => ({
    meta: brandMeta([
      { title: 'مسابقة المنار ومعلومات كرة القدم' },
      { name: 'description', content: 'اختبر معلوماتك الكروية بمسابقة تتحدث من نتائج وإحصاءات منصة المنار، واسأل المساعد الرياضي باللهجة العراقية.' },
      { property: 'og:title', content: 'مسابقة المنار الرياضية' },
      { property: 'og:description', content: 'تحدي معلومات كروية ومساعد يحچي عراقي.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ], matches),
  }),
  component: () => <QuizView />,
});
