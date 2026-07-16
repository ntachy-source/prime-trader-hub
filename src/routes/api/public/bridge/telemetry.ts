import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateBridge } from "@/lib/bridge-auth.server";

const orderTypes = ["buy","sell","buy_limit","sell_limit","buy_stop","sell_stop"] as const;

const openTradeSchema = z.object({
  ticket: z.number().int().nonnegative(),
  symbol: z.string().min(1).max(20),
  order_type: z.enum(orderTypes),
  lot_size: z.number().positive(),
  entry_price: z.number(),
  stop_loss: z.number().nullable().optional(),
  take_profit: z.number().nullable().optional(),
  current_profit: z.number().default(0),
  magic_number: z.number().int().nullable().optional(),
  opened_at: z.string().datetime(),
});
const closedTradeSchema = openTradeSchema.extend({
  exit_price: z.number(),
  profit: z.number(),
  closed_at: z.string().datetime(),
});
const logSchema = z.object({
  level: z.enum(["debug","info","warn","error"]).default("info"),
  category: z.enum(["robot","trade","connection","sync","heartbeat","system"]).default("system"),
  message: z.string().max(2000),
  meta: z.record(z.string(), z.any()).optional(),
  occurred_at: z.string().datetime().optional(),
});
const bodySchema = z.object({
  agent: z.string().max(120).optional(),
  snapshot: z.object({
    balance: z.number(), equity: z.number(), margin: z.number(), free_margin: z.number(),
    floating_pnl: z.number(), today_profit: z.number(), drawdown_percent: z.number(),
    open_trades_count: z.number().int(), closed_trades_count: z.number().int(),
    robot_status: z.enum(["running","paused","stopped"]),
    connection_status: z.boolean(), vps_status: z.boolean(),
  }).optional(),
  open_trades: z.array(openTradeSchema).max(500).optional(),
  closed_trades: z.array(closedTradeSchema).max(500).optional(),
  logs: z.array(logSchema).max(200).optional(),
});

export const Route = createFileRoute("/api/public/bridge/telemetry")({
  server: { handlers: { POST: async ({ request }) => {
    let ctx;
    try { ctx = await authenticateBridge(request); } catch (r) { return r as Response; }
    let payload;
    try { payload = bodySchema.parse(await request.json()); } catch (e) {
      return new Response(JSON.stringify({ error: "invalid payload", detail: e instanceof Error ? e.message : "" }), { status: 400, headers: { "content-type": "application/json" } });
    }
    const s = ctx.supabase;
    const account_id = ctx.trading_account_id;
    const now = new Date().toISOString();
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;

    // Heartbeat
    await s.from("bridge_heartbeats").upsert({
      trading_account_id: account_id,
      last_seen: now,
      ip: ip,
      agent: payload.agent ?? request.headers.get("user-agent") ?? null,
      vps_ok: payload.snapshot?.vps_status ?? true,
      connection_ok: payload.snapshot?.connection_status ?? true,
    }, { onConflict: "trading_account_id" });

    // Snapshot
    if (payload.snapshot) {
      await s.from("account_snapshots").insert({
        trading_account_id: account_id, ...payload.snapshot, last_sync: now,
      });
    }

    // Open trades: replace set for this account (small tables per account)
    if (payload.open_trades) {
      await s.from("open_trades").delete().eq("trading_account_id", account_id);
      if (payload.open_trades.length) {
        await s.from("open_trades").insert(payload.open_trades.map((t) => ({
          trading_account_id: account_id, ...t,
        })));
      }
    }

    // Closed trades: upsert new (unique by ticket)
    if (payload.closed_trades && payload.closed_trades.length) {
      await s.from("closed_trades").upsert(payload.closed_trades.map((t) => {
        const { current_profit: _cp, ...rest } = t;
        return { trading_account_id: account_id, ...rest };
      }), { onConflict: "trading_account_id,ticket", ignoreDuplicates: true });
    }

    // Logs
    if (payload.logs && payload.logs.length) {
      await s.from("robot_logs").insert(payload.logs.map((l) => ({
        trading_account_id: account_id, level: l.level, category: l.category,
        message: l.message, meta: l.meta ?? {}, occurred_at: l.occurred_at ?? now,
      })));
    }

    return new Response(JSON.stringify({ ok: true, at: now }), { headers: { "content-type": "application/json" } });
  } } },
});
