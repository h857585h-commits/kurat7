import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 120_000, // دقيقتين للبيانات حتى لا يعاد طلبها مع كل تنقل
        gcTime: 600_000,    // الاحتفاظ بالبيانات 10 دقائق بالذاكرة
        refetchOnWindowFocus: false,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 120_000, // كاش فوري عند لمس الروابط
    defaultPendingMs: 150,           // منع وميض شاشات التحميل أثناء التنقل السريع
  });

  return router;
};
