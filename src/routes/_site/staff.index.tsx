import { createFileRoute } from '@tanstack/react-router';
import { brandMeta } from '@/lib/brand';
import { StaffDirectory } from '@/components/staff';

export const Route = createFileRoute('/_site/staff/')({
  head: ({ matches }) => ({ meta: brandMeta([
    { title: 'الأجهزة الفنية والحكام | منصة المنار الرياضية' },
    { name: 'description', content: 'ملفات الأجهزة الفنية والحكام وسجل مشاركاتهم في مباريات المنار.' },
  ], matches) }),
  component: StaffDirectory,
});
