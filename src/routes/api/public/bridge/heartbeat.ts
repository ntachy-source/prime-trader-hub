import { createFileRoute } from "@tanstack/react-router";
import { authenticateBridge } from "@/lib/bridge-auth.server";

export const Route = createFileRoute("/api/public/bridge/heartbeat")({
  server: { handlers: { POST: async ({ request }) => {
    let ctx;
    try { ctx = await authenticateBridge(request); } catch (r) { return r as Response; }
    const now = new Date().toISOString();
    await ctx.supabase.from("bridge_heartbeats").upsert({
      trading_account_id: ctx.trading_account_id, last_seen: now,
      ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      agent: request.headers.get("user-agent") ?? null, vps_ok: true, connection_ok: true,
    }, { onConflict: "trading_account_id" });
    return new Response(JSON.stringify({ ok: true, at: now }), { headers: { "content-type": "application/json" } });
  } } },
});
