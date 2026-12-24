import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { sql } = await import("drizzle-orm");
          const { db, isDatabaseConfigured } = await import("@/db");
          if (!isDatabaseConfigured()) return Response.json({ ok: false, database: "unreachable", reason: "configuration" }, { status: 503 });
          await db.execute(sql`select 1`);
          return Response.json({ ok: true, database: "connected" });
        } catch {
          return Response.json({ ok: false, database: "unreachable", reason: "query_failed" }, { status: 503 });
        }
      },
    },
  },
});
