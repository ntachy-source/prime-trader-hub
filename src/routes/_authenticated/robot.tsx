import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useSelectedAccount } from "@/lib/account-context";
import { AccountPicker } from "@/components/account-picker";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Play, Pause, Square, RotateCcw } from "lucide-react";
import { issueCommand } from "@/lib/commands.functions";

type Settings = Database["public"]["Tables"]["robot_settings"]["Row"];

export const Route = createFileRoute("/_authenticated/robot")({
  head: () => ({ meta: [{ title: "Robot control — Prime Chopper" }, { name: "description", content: "Manage your MetaTrader robot commands and risk settings with Prime Chopper." }, { property: "og:title", content: "Robot control — Prime Chopper" }, { property: "og:description", content: "Manage your MetaTrader robot commands and risk settings with Prime Chopper." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: RobotPage,
});

function RobotPage() {
  const { accounts, selectedId, select } = useSelectedAccount();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [form, setForm] = useState<Partial<Settings>>({});
  const [saving, setSaving] = useState(false);
  const send = useServerFn(issueCommand);

  useEffect(() => {
    if (!selectedId) return;
    supabase.from("robot_settings").select("*").eq("trading_account_id", selectedId).maybeSingle()
      .then(({ data }) => { setSettings(data); setForm(data ?? {}); });
  }, [selectedId]);

  if (accounts.length === 0) return <EmptyState title="No trading accounts" body="Add an account first." actionHref="/accounts" actionLabel="Add account" />;

  async function control(cmd: "start"|"stop"|"pause"|"resume") {
    if (!selectedId) return;
    try {
      await send({ data: { trading_account_id: selectedId, command: cmd } });
      toast.success(`Command "${cmd}" queued for delivery.`);
      const { data } = await supabase.from("robot_settings").select("*").eq("trading_account_id", selectedId).maybeSingle();
      setSettings(data); setForm(data ?? {});
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !form) return;
    setSaving(true);
    try {
      const payload = {
        risk_percent: Number(form.risk_percent),
        lot_size: Number(form.lot_size),
        max_trades: Number(form.max_trades),
        max_drawdown_percent: Number(form.max_drawdown_percent),
        allowed_symbols: (form.allowed_symbols ?? []).map((s) => s.toString().toUpperCase()),
        trading_hours: form.trading_hours as any,
      };
      await send({ data: { trading_account_id: selectedId, command: "update_settings", payload } });
      toast.success("Settings queued for the robot.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setSaving(false); }
  }

  const state = settings?.state ?? "stopped";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Robot control</h1>
          <p className="text-sm text-muted-foreground">Send commands and tune parameters. All changes are queued and delivered via the Bridge Service.</p>
        </div>
        <AccountPicker accounts={accounts} selectedId={selectedId} onChange={select} />
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">State</div>
            <div className="mt-1 text-lg font-medium capitalize">{state}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => control("start")} disabled={state === "running"}><Play className="h-4 w-4" /> Start</Button>
            <Button onClick={() => control("pause")} variant="secondary" disabled={state !== "running"}><Pause className="h-4 w-4" /> Pause</Button>
            <Button onClick={() => control("resume")} variant="secondary" disabled={state !== "paused"}><RotateCcw className="h-4 w-4" /> Resume</Button>
            <Button onClick={() => control("stop")} variant="destructive" disabled={state === "stopped"}><Square className="h-4 w-4" /> Stop</Button>
          </div>
        </div>
      </div>

      {settings && (
        <form onSubmit={saveSettings} className="rounded-xl border border-border bg-card p-5 space-y-6">
          <div className="text-sm font-medium">Trading parameters</div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NumField label="Risk %" value={form.risk_percent ?? 0} step={0.1} onChange={(v) => setForm((f) => ({ ...f, risk_percent: v }))} />
            <NumField label="Lot size" value={form.lot_size ?? 0.01} step={0.01} onChange={(v) => setForm((f) => ({ ...f, lot_size: v }))} />
            <NumField label="Max trades" value={form.max_trades ?? 5} step={1} onChange={(v) => setForm((f) => ({ ...f, max_trades: v }))} />
            <NumField label="Max drawdown %" value={form.max_drawdown_percent ?? 20} step={0.5} onChange={(v) => setForm((f) => ({ ...f, max_drawdown_percent: v }))} />
          </div>
          <div>
            <Label>Allowed symbols (comma separated)</Label>
            <Input className="mt-1" value={(form.allowed_symbols ?? []).join(", ")}
              onChange={(e) => setForm((f) => ({ ...f, allowed_symbols: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) }))} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label>Trading hours start</Label>
              <Input className="mt-1" type="time" value={(form.trading_hours as any)?.start ?? "00:00"}
                onChange={(e) => setForm((f) => ({ ...f, trading_hours: { ...(f.trading_hours as any ?? {}), start: e.target.value } as any }))} />
            </div>
            <div>
              <Label>Trading hours end</Label>
              <Input className="mt-1" type="time" value={(form.trading_hours as any)?.end ?? "23:59"}
                onChange={(e) => setForm((f) => ({ ...f, trading_hours: { ...(f.trading_hours as any ?? {}), end: e.target.value } as any }))} />
            </div>
            <div>
              <Label>Days (0=Sun … 6=Sat)</Label>
              <Input className="mt-1" value={((form.trading_hours as any)?.days ?? []).join(",")}
                onChange={(e) => setForm((f) => ({ ...f, trading_hours: { ...(f.trading_hours as any ?? {}), days: e.target.value.split(",").map((n) => parseInt(n,10)).filter((n) => !Number.isNaN(n) && n>=0 && n<=6) } as any }))} />
            </div>
          </div>
          <div className="flex justify-end"><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Send to robot"}</Button></div>
        </form>
      )}
    </div>
  );
}

function NumField({ label, value, step, onChange }: { label: string; value: number; step: number; onChange: (v: number) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <Input className="mt-1 mono-num" type="number" step={step} value={value ?? 0}
        onChange={(e) => onChange(parseFloat(e.target.value))} />
    </div>
  );
}
