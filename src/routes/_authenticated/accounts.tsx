import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createTradingAccount } from "@/lib/accounts.functions";
import { issueApiKey, revokeApiKey } from "@/lib/api-keys.functions";
import { Copy, Trash2 } from "lucide-react";

type Account = Database["public"]["Tables"]["trading_accounts"]["Row"];
type ApiKey = Database["public"]["Tables"]["api_keys"]["Row"];

export const Route = createFileRoute("/_authenticated/accounts")({
  head: () => ({ meta: [{ title: "Accounts & API keys — Prime Chopper" }, { name: "description", content: "Manage your MetaTrader accounts and secure Prime Chopper Bridge API keys." }, { property: "og:title", content: "Accounts & API keys — Prime Chopper" }, { property: "og:description", content: "Manage your MetaTrader accounts and secure Prime Chopper Bridge API keys." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: AccountsPage,
});

function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const create = useServerFn(createTradingAccount);
  const issue = useServerFn(issueApiKey);
  const revoke = useServerFn(revokeApiKey);

  async function refresh() {
    const { data, error } = await supabase.from("trading_accounts").select("*").order("created_at");
    if (error) { toast.error(error.message); return; }
    setAccounts(data ?? []);
    const first = data?.[0];
    if (!selectedId && first) setSelectedId(first.id);
  }
  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (!selectedId) return;
    supabase.from("api_keys").select("*").eq("trading_account_id", selectedId).order("created_at", { ascending: false }).then(({ data }) => setKeys(data ?? []));
  }, [selectedId, newKey]);

  async function addAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const form = e.currentTarget;
    const f = new FormData(form);
    setSaving(true);
    setSaveError(null);
    try {
      const account = await create({ data: {
        label: String(f.get("label") ?? ""),
        mt_version: String(f.get("mt_version") ?? "mt5") as "mt4"|"mt5",
        broker: String(f.get("broker") ?? ""),
        server: String(f.get("server") ?? ""),
        account_number: String(f.get("account_number") ?? ""),
        account_type: String(f.get("account_type") ?? "demo") as "demo"|"live",
        currency: String(f.get("currency") ?? "USD"),
        vps_endpoint_url: String(f.get("vps_endpoint_url") ?? ""),
      } });
      setAccounts((current) => [...current, account]);
      setSelectedId(account.id);
      setKeys([]);
      setNewKey(null);
      form.reset();
      toast.success("Trading account added");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not add your account. Please try again.";
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function makeKey() {
    if (!selectedId) return;
    try {
      const res = await issue({ data: { trading_account_id: selectedId, label: "Bridge" } });
      setNewKey(res.key);
      toast.success("API key issued — copy it now, it won't be shown again.");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Failed"); }
  }

  async function drop(id: string) {
    if (!confirm("Revoke this API key? The Bridge will lose access.")) return;
    try {
      await revoke({ data: { id } });
      setKeys((k) => k.map((r) => r.id === id ? { ...r, revoked_at: new Date().toISOString() } : r));
    } catch (err) { toast.error(err instanceof Error ? err.message : "Failed"); }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Accounts & API keys</h1>
        <p className="text-sm text-muted-foreground">Manage your MT4/MT5 trading accounts and the API keys used by the Bridge Service.</p>
      </div>

      <section className="rounded-xl border border-border bg-card p-5">
        <div className="text-sm font-medium mb-4">Add a trading account</div>
        <form onSubmit={addAccount} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field name="label" label="Label" placeholder="Main live" required />
          <div>
            <Label>Platform</Label>
            <Select name="mt_version" defaultValue="mt5">
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mt4">MT4</SelectItem>
                <SelectItem value="mt5">MT5</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Account type</Label>
            <Select name="account_type" defaultValue="demo">
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="demo">Demo</SelectItem>
                <SelectItem value="live">Live</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Field name="broker" label="Broker" placeholder="Pepperstone" required />
          <Field name="server" label="MT server" placeholder="Pepperstone-Live04" required />
          <Field name="account_number" label="Account number" placeholder="12345678" required />
          <Field name="currency" label="Currency" placeholder="USD" defaultValue="USD" />
          <Field name="vps_endpoint_url" label="VPS API endpoint (optional)" placeholder="https://vps.yourdomain.com" type="url" />
          {saveError && <p role="alert" className="sm:col-span-2 lg:col-span-3 text-sm text-destructive">{saveError}</p>}
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end"><Button type="submit" disabled={saving} aria-busy={saving}>{saving ? "Adding account…" : "Add account"}</Button></div>
        </form>
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="text-sm font-medium">Bridge API keys</div>
          {accounts.length > 0 && (
            <div className="flex items-center gap-3">
              <Select value={selectedId ?? undefined} onValueChange={setSelectedId}>
                <SelectTrigger className="w-64"><SelectValue placeholder="Select account" /></SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => <SelectItem key={a.id} value={a.id}>{a.label} · #{a.account_number}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button onClick={makeKey}>Issue new key</Button>
            </div>
          )}
        </div>

        {newKey && (
          <div className="mb-4 rounded-lg border border-primary/40 bg-primary/5 p-4">
            <div className="text-sm font-medium">Copy this key now — it won't be shown again.</div>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 rounded bg-background/60 px-3 py-2 text-sm mono-num">{newKey}</code>
              <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(newKey); toast.success("Copied"); }}><Copy className="h-4 w-4" /></Button>
              <Button size="sm" variant="ghost" onClick={() => setNewKey(null)}>Dismiss</Button>
            </div>
            <div className="mt-2 text-xs text-muted-foreground">Paste this into <code>vps-python-bridge/config.json</code> (Python 3.12 VPS) or <code>appsettings.json</code>.</div>
          </div>
        )}

        <div className="rounded-lg border border-border">
          {keys.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">No API keys yet for this account.</div>
          ) : (
            <ul className="divide-y divide-border">
              {keys.map((k) => (
                <li key={k.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <div className="text-sm font-medium">{k.label} <span className="text-muted-foreground mono-num">· {k.key_prefix}…</span></div>
                    <div className="text-xs text-muted-foreground">Created {new Date(k.created_at).toLocaleString()} {k.last_used_at && `· last used ${new Date(k.last_used_at).toLocaleString()}`}</div>
                  </div>
                  {k.revoked_at
                    ? <span className="text-xs text-muted-foreground">Revoked</span>
                    : <Button size="sm" variant="ghost" onClick={() => drop(k.id)}><Trash2 className="h-4 w-4" /></Button>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function Field({ name, label, ...rest }: { name: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} className="mt-1" {...rest} />
    </div>
  );
}
