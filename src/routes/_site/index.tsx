import { brandMeta } from "@/lib/brand";
import { createFileRoute } from "@tanstack/react-router";
import { HomeView } from "@/components/home";

export const Route = createFileRoute("/_site/")({
  head: ({ matches }) => ({
    meta: brandMeta([
      { title: "منصة المنار الرياضية | نبض الكرة الشعبية في المنار" },
      { name: "description", content: "منصة الفرق الشعبية في المنار. مباريات مباشرة، نتائج، ترتيب البطولات، تشكيلات وبوسترات كروية بهوية منصة المنار الرياضية." },
      { property: "og:title", content: "منصة المنار الرياضية | نبض الكرة الشعبية في المنار" },
      { property: "og:description", content: "منصة الفرق الشعبية في المنار. مباريات مباشرة، نتائج، ترتيب البطولات، تشكيلات وبوسترات كروية بهوية منصة المنار الرياضية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ], matches),
  }),
  component: () => <HomeView />,
});
