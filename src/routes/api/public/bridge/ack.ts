import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateBridge } from "@/lib/bridge-auth.server";

const schema = z.object({
  id: z.string().uuid(),
  ok: z.boolean(),
  error: z.string().max(500).optional(),
});

export const Route = createFileRoute("/api/public/bridge/ack")({
  server: { handlers: { POST: async ({ request }) => {
    let ctx;
    try { ctx = await authenticateBridge(request); } catch (r) { return r as Response; }
    let body; try { body = schema.parse(await request.json()); }
    catch { return new Response("invalid", { status: 400 }); }
    await ctx.supabase.from("command_queue").update({
      status: body.ok ? "ack" : "failed",
      acked_at: new Date().toISOString(),
      error: body.error ?? null,
    }).eq("id", body.id).eq("trading_account_id", ctx.trading_account_id);
    return new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json" } });
  } } },
});
