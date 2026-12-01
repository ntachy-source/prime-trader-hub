import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const orderTypeSchema = z.enum(["buy", "sell", "buy_limit", "sell_limit", "buy_stop", "sell_stop"]);

const executeTradeInput = z.object({
  trading_account_id: z.string().uuid(),
  symbol: z.string().trim().min(1).max(20).transform((s) => s.toUpperCase()),
  order_type: orderTypeSchema,
  lot_size: z.number().positive().max(100),
  price: z.number().positive().optional(),
  stop_loss: z.number().positive().optional(),
  take_profit: z.number().positive().optional(),
  comment: z.string().trim().max(64).optional(),
  magic_number: z.number().int().nonnegative().optional(),
});

const modifyTradeInput = z.object({
  trading_account_id: z.string().uuid(),
  ticket: z.number().int().positive(),
  stop_loss: z.number().nonnegative().nullable().optional(),
  take_profit: z.number().nonnegative().nullable().optional(),
});

const closeTradeInput = z.object({
  trading_account_id: z.string().uuid(),
  ticket: z.number().int().positive(),
  lot_size: z.number().positive().max(100).optional(),
});

const closeAllInput = z.object({
  trading_account_id: z.string().uuid(),
  symbol: z.string().trim().min(1).max(20).optional(),
});

async function enqueueAndNotify(
  supabase: any,
  userId: string,
  tradingAccountId: string,
  command: "open_trade" | "modify_trade" | "close_trade" | "close_all_trades",
  payload: Record<string, unknown>,
) {
  const { data: row, error } = await supabase
    .from("command_queue")
    .insert({
      trading_account_id: tradingAccountId,
      command,
      payload,
      issued_by: userId,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);

  // If the account has a secure VPS API endpoint configured, send an immediate wake-up signal.
  const { data: acct } = await supabase
    .from("trading_accounts")
    .select("vps_endpoint_url, account_number")
    .eq("id", tradingAccountId)
    .maybeSingle();

  if (acct?.vps_endpoint_url) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      await fetch(`${acct.vps_endpoint_url.replace(/\/$/, "")}/webhook/command`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: row.id,
          account_number: acct.account_number,
          command,
          payload,
        }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
    } catch {
      // Non-fatal: the Python VPS bridge will pick up the queued command on its next poll.
    }
  }

  return row;
}

export const executeTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => executeTradeInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { trading_account_id, ...payload } = data;
    return enqueueAndNotify(context.supabase, context.userId, trading_account_id, "open_trade", payload);
  });

export const modifyTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => modifyTradeInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { trading_account_id, ...payload } = data;
    return enqueueAndNotify(context.supabase, context.userId, trading_account_id, "modify_trade", payload);
  });

export const closeTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => closeTradeInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { trading_account_id, ...payload } = data;
    return enqueueAndNotify(context.supabase, context.userId, trading_account_id, "close_trade", payload);
  });

export const closeAllTrades = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => closeAllInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { trading_account_id, ...payload } = data;
    return enqueueAndNotify(context.supabase, context.userId, trading_account_id, "close_all_trades", payload);
  });