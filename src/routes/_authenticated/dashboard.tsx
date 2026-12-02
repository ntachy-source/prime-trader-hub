import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useSelectedAccount } from "@/lib/account-context";
import { AccountPicker } from "@/components/account-picker";
import { EmptyState } from "@/components/empty-state";
import { Stat } from "@/components/stat";
import { StatusDot } from "@/components/status-dot";
import { money, num, pct, relTime } from "@/lib/format";

type Snap = Database["public"]["Tables"]["account_snapshots"]["Row"];
type Heartbeat = Database["public"]["Tables"]["bridge_heartbeats"]["Row"];

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Prime Chopper" }, { name: "description", content: "View account balance, equity, profit, drawdown, and VPS connection status in Prime Chopper." }, { property: "og:title", content: "Dashboard — Prime Chopper" }, { property: "og:description", content: "View account balance, equity, profit, drawdown, and VPS connection status in Prime Chopper." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { accounts, selected, selectedId, select, loading } = useSelectedAccount();
  const [snap, setSnap] = useState<Snap | null>(null);
  const [hb, setHb] = useState<Heartbeat | null>(null);

  useEffect(() => {
    if (!selectedId) { setSnap(null); setHb(null); return; }
    let cancelled = false;
    (async () => {
      const [{ data: s }, { data: h }] = await Promise.all([
        supabase.from("account_snapshots").select("*").eq("trading_account_id", selectedId).order("snapshot_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("bridge_heartbeats").select("*").eq("trading_account_id", selectedId).maybeSingle(),
      ]);
      if (!cancelled) { setSnap(s); setHb(h); }
    })();
    const ch = supabase.channel(`dash-${selectedId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "account_snapshots", filter: `trading_account_id=eq.${selectedId}` },
        (p) => setSnap(p.new as Snap))
      .on("postgres_changes", { event: "*", schema: "public", table: "bridge_heartbeats", filter: `trading_account_id=eq.${selectedId}` },
        (p) => setHb(p.new as Heartbeat))
      .subscribe();
    return () => { cancelled = true; supabase.removeChannel(ch); };
  }, [selectedId]);

  if (loading) return <div className="text-muted-foreground">Loading…</div>;
  if (accounts.length === 0) {
    return <EmptyState
      title="No trading accounts yet"
      body="Add a trading account to start receiving telemetry from your Expert Advisor."
      actionHref="/accounts" actionLabel="Add trading account" />;
  }

  const bridgeOnline = hb ? (Date.now() - new Date(hb.last_seen).getTime() < 90_000) : false;
  const c = selected?.currency ?? "USD";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Live account telemetry and robot status.</p>
        </div>
        <AccountPicker accounts={accounts} selectedId={selectedId} onChange={select} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Bridge</div>
          <div className="mt-3"><StatusDot ok={bridgeOnline} label={bridgeOnline ? "Online" : "Offline"} /></div>
          <div className="mt-2 text-xs text-muted-foreground">Last seen {relTime(hb?.last_seen)}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Connection</div>
          <div className="mt-3"><StatusDot ok={!!snap?.connection_status} label={snap?.connection_status ? "Connected" : "Disconnected"} /></div>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">VPS</div>
          <div className="mt-3"><StatusDot ok={!!snap?.vps_status} label={snap?.vps_status ? "Healthy" : "Unreachable"} /></div>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Robot</div>
          <div className="mt-3 text-lg font-medium capitalize">{snap?.robot_status ?? "stopped"}</div>
          <div className="mt-1 text-xs text-muted-foreground">Last sync {relTime(snap?.last_sync)}</div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Stat label="Balance" value={money(snap?.balance, c)} />
        <Stat label="Equity" value={money(snap?.equity, c)} />
        <Stat label="Margin" value={money(snap?.margin, c)} />
        <Stat label="Free margin" value={money(snap?.free_margin, c)} />
        <Stat label="Floating P/L" value={money(snap?.floating_pnl, c)}
          tone={(snap?.floating_pnl ?? 0) >= 0 ? "positive" : "negative"} />
        <Stat label="Today's profit" value={money(snap?.today_profit, c)}
          tone={(snap?.today_profit ?? 0) >= 0 ? "positive" : "negative"} />
        <Stat label="Drawdown" value={pct(snap?.drawdown_percent)}
          tone={(snap?.drawdown_percent ?? 0) > 10 ? "negative" : "default"} />
        <Stat label="Open / Closed" value={`${snap?.open_trades_count ?? 0} / ${snap?.closed_trades_count ?? 0}`} />
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <div className="text-sm font-medium mb-4">Account</div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <Field label="Account #" value={selected?.account_number} />
          <Field label="Broker" value={selected?.broker} />
          <Field label="Server" value={selected?.server} />
          <Field label="Platform" value={selected?.mt_version?.toUpperCase()} />
          <Field label="Type" value={selected?.account_type} />
          <Field label="Currency" value={selected?.currency} />
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 mono-num">{value ?? "—"}</div>
    </div>
  );
}
