import { brandMeta } from "@/lib/brand";
import { createFileRoute } from "@tanstack/react-router";
import { ProfileView } from "@/components/profile";

export const Route = createFileRoute("/_site/profile")({
  head: ({ matches }) => ({
    meta: brandMeta([
      { title: "ملفي الشخصي | منصة المنار الرياضية" },
      { name: "description", content: "إدارة ملفك الشخصي في منصة المنار الرياضية." },
      { property: "og:title", content: "ملفي الشخصي | منصة المنار الرياضية" },
      { property: "og:description", content: "إدارة ملفك الشخصي في منصة المنار الرياضية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ], matches),
  }),
  component: () => <ProfileView />,
});
