import { brandMeta } from "@/lib/brand";
import { createFileRoute } from "@tanstack/react-router";
import { DashboardView } from "@/components/dashboard";

export const Route = createFileRoute("/_site/team-admin")({
  head: ({ matches }) => ({
    meta: brandMeta([
      { title: "لوحة الفريق | منصة المنار الرياضية" },
      { name: "description", content: "لوحة إدارة الفريق في منصة المنار الرياضية." },
      { property: "og:title", content: "لوحة الفريق | منصة المنار الرياضية" },
      { property: "og:description", content: "لوحة إدارة الفريق في منصة المنار الرياضية." },
      { name: "robots", content: "noindex" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ], matches),
  }),
  component: () => <DashboardView teamMode />,
});
