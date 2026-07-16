import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const input = z.object({
  label: z.string().trim().min(1).max(80),
  mt_version: z.enum(["mt4","mt5"]),
  broker: z.string().trim().min(1).max(120),
  server: z.string().trim().min(1).max(120),
  account_number: z.string().trim().min(1).max(40),
  account_type: z.enum(["demo","live"]),
  currency: z.string().trim().length(3).default("USD"),
});

export const createTradingAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => input.parse(raw))
  .handler(async ({ data, context }) => {
    const { data: account, error } = await context.supabase.from("trading_accounts").insert({
      ...data, user_id: context.userId, currency: data.currency.toUpperCase(),
    }).select().single();
    if (error) throw new Error(error.message);
    // Seed default robot settings
    await context.supabase.from("robot_settings").insert({ trading_account_id: account.id });
    return account;
  });
