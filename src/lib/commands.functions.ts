import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const settingsPayload = z.object({
  risk_percent: z.number().min(0).max(100).optional(),
  lot_size: z.number().positive().max(100).optional(),
  max_trades: z.number().int().min(0).max(500).optional(),
  max_drawdown_percent: z.number().min(0).max(100).optional(),
  allowed_symbols: z.array(z.string().min(1).max(20)).max(50).optional(),
  trading_hours: z.object({
    start: z.string().regex(/^\d{2}:\d{2}$/),
    end: z.string().regex(/^\d{2}:\d{2}$/),
    days: z.array(z.number().int().min(0).max(6)).max(7),
  }).optional(),
});

const input = z.object({
  trading_account_id: z.string().uuid(),
  command: z.enum(["start","stop","pause","resume","update_settings"]),
  payload: settingsPayload.optional(),
});

export const issueCommand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => input.parse(raw))
  .handler(async ({ data, context }) => {
    // Ownership enforced by RLS on command_queue INSERT (owns_account + issued_by=auth.uid())
    const { data: row, error } = await context.supabase.from("command_queue").insert({
      trading_account_id: data.trading_account_id,
      command: data.command,
      payload: data.payload ?? {},
      issued_by: context.userId,
    }).select().single();
    if (error) throw new Error(error.message);

    // Also update robot_settings state for start/stop/pause/resume so the UI reflects intent immediately.
    const stateMap: Record<string, "running"|"stopped"|"paused"> = { start: "running", stop: "stopped", pause: "paused", resume: "running" };
    if (data.command in stateMap) {
      await context.supabase.from("robot_settings").update({ state: stateMap[data.command] }).eq("trading_account_id", data.trading_account_id);
    }
    if (data.command === "update_settings" && data.payload) {
      await context.supabase.from("robot_settings").update(data.payload).eq("trading_account_id", data.trading_account_id);
    }
    return row;
  });
