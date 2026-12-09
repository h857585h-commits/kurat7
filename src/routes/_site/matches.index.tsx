import { brandMeta } from "@/lib/brand";
import { createFileRoute } from "@tanstack/react-router";
import { MatchesView } from "@/components/listing";

export const Route = createFileRoute("/_site/matches/")({
  head: ({ matches }) => ({
    meta: brandMeta([
      { title: "جدول المواجهات | منصة المنار الرياضية" },
      { name: "description", content: "جدول مباريات الفرق الشعبية في المنار: مباشر، قادم ومنتهٍ." },
      { property: "og:title", content: "جدول المواجهات | منصة المنار الرياضية" },
      { property: "og:description", content: "جدول مباريات الفرق الشعبية في المنار: مباشر، قادم ومنتهٍ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ], matches),
  }),
  component: () => <MatchesView />,
});
