import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const createInput = z.object({
  trading_account_id: z.string().uuid(),
  label: z.string().trim().min(1).max(80).default("Bridge"),
});

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function generateApiKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const b64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `pck_${b64}`;
}

export const issueApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => createInput.parse(raw))
  .handler(async ({ data, context }) => {
    // Verify caller owns the account via RLS-scoped SELECT
    const { data: acct, error: aErr } = await context.supabase.from("trading_accounts").select("id").eq("id", data.trading_account_id).maybeSingle();
    if (aErr || !acct) throw new Error("Trading account not found");

    const key = generateApiKey();
    const hash = await sha256Hex(key);
    const prefix = key.slice(0, 10);

    const { error } = await context.supabase.from("api_keys").insert({
      trading_account_id: data.trading_account_id, key_hash: hash, key_prefix: prefix, label: data.label,
    });
    if (error) throw new Error(error.message);
    // Return the key ONCE — never stored plaintext.
    return { key, prefix };
  });

const revokeInput = z.object({ id: z.string().uuid() });
export const revokeApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => revokeInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("api_keys").update({ revoked_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
