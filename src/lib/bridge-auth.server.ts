// Server-only helpers for verifying Bridge API keys.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function authenticateBridge(request: Request): Promise<{ trading_account_id: string; user_id: string; key_id: string; supabase: SupabaseClient<Database> }> {
  const authHeader = request.headers.get("authorization");
  const bearer = authHeader?.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : null;
  const key = request.headers.get("x-api-key")?.trim() || bearer;
  if (!key) throw new Response("Missing API key", { status: 401 });
  const hash = await sha256Hex(key);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: keyRow, error } = await supabaseAdmin.from("api_keys").select("id, trading_account_id, revoked_at").eq("key_hash", hash).maybeSingle();
  if (error) throw new Response("Auth error", { status: 500 });
  if (!keyRow || keyRow.revoked_at) throw new Response("Invalid API key", { status: 401 });
  const { data: acct } = await supabaseAdmin.from("trading_accounts").select("user_id").eq("id", keyRow.trading_account_id).single();
  if (!acct) throw new Response("Account missing", { status: 404 });
  await supabaseAdmin.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", keyRow.id);
  return { trading_account_id: keyRow.trading_account_id, user_id: acct.user_id, key_id: keyRow.id, supabase: supabaseAdmin };
}
