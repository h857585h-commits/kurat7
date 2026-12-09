import { brandMeta } from "@/lib/brand";
import { createFileRoute } from "@tanstack/react-router";
import { TournamentsView } from "@/components/listing";

export const Route = createFileRoute("/_site/tournaments/")({
  head: ({ matches }) => ({
    meta: brandMeta([
      { title: "بطولات الأحياء | منصة المنار الرياضية" },
      { name: "description", content: "دوريات وكؤوس الأحياء في المنار." },
      { property: "og:title", content: "بطولات الأحياء | منصة المنار الرياضية" },
      { property: "og:description", content: "دوريات وكؤوس الأحياء في المنار." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ], matches),
  }),
  component: () => <TournamentsView />,
});
