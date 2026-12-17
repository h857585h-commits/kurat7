import { createFileRoute } from '@tanstack/react-router';
import { brandMeta } from '@/lib/brand';
import { StaffProfile } from '@/components/staff';

export const Route = createFileRoute('/_site/staff/$role/$id')({
  head: ({ matches }) => ({ meta: brandMeta([
    { title: 'الملف الرياضي | منصة المنار الرياضية' },
    { name: 'description', content: 'ملف الجهاز الفني أو الحكم وسجل المباريات.' },
  ], matches) }),
  component: Page,
});

function Page() {
  const { role, id } = Route.useParams();
  const numericId = Number(id);
  if (!Number.isSafeInteger(numericId) || numericId <= 0) return <StaffProfile role="invalid" id={0} />;
  return <StaffProfile role={role} id={numericId} />;
}
