import { createFileRoute } from "@tanstack/react-router";
import { authenticateBridge } from "@/lib/bridge-auth.server";

// Bridge long-polls this to receive pending commands (fallback to Realtime).
export const Route = createFileRoute("/api/public/bridge/commands")({
  server: { handlers: { GET: async ({ request }) => {
    let ctx;
    try { ctx = await authenticateBridge(request); } catch (r) { return r as Response; }
    const { data } = await ctx.supabase.from("command_queue")
      .select("id, command, payload, issued_at")
      .eq("trading_account_id", ctx.trading_account_id)
      .eq("status", "pending")
      .order("issued_at").limit(20);
    if (data && data.length) {
      await ctx.supabase.from("command_queue")
        .update({ status: "delivered", delivered_at: new Date().toISOString() })
        .in("id", data.map((r) => r.id));
    }
    return new Response(JSON.stringify({ commands: data ?? [] }), { headers: { "content-type": "application/json" } });
  } } },
});
