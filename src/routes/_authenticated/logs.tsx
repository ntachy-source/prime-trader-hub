import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useSelectedAccount } from "@/lib/account-context";
import { AccountPicker } from "@/components/account-picker";
import { cn } from "@/lib/utils";

type Log = Database["public"]["Tables"]["robot_logs"]["Row"];

export const Route = createFileRoute("/_authenticated/logs")({
  head: () => ({ meta: [{ title: "Robot logs — Prime Chopper" }, { name: "description", content: "Review robot activity and bridge connection logs in Prime Chopper." }, { property: "og:title", content: "Robot logs — Prime Chopper" }, { property: "og:description", content: "Review robot activity and bridge connection logs in Prime Chopper." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Logs,
});

const levelStyle: Record<string, string> = {
  debug: "text-muted-foreground",
  info: "text-foreground",
  warn: "text-warning",
  error: "text-destructive",
};

function Logs() {
  const { accounts, selectedId, select } = useSelectedAccount();
  const [rows, setRows] = useState<Log[]>([]);
  const [level, setLevel] = useState<string>("all");
  const [category, setCategory] = useState<string>("all");

  useEffect(() => {
    if (!selectedId) return;
    let q = supabase.from("robot_logs").select("*").eq("trading_account_id", selectedId).order("occurred_at", { ascending: false }).limit(500);
    q.then(({ data }) => setRows(data ?? []));
    const ch = supabase.channel(`logs-${selectedId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "robot_logs", filter: `trading_account_id=eq.${selectedId}` },
        (p) => setRows((r) => [p.new as Log, ...r].slice(0, 500)))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [selectedId]);

  const filtered = rows.filter((r) => (level === "all" || r.level === level) && (category === "all" || r.category === category));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Robot logs</h1>
          <p className="text-sm text-muted-foreground">Live event stream from the Bridge Service and Expert Advisor.</p>
        </div>
        <AccountPicker accounts={accounts} selectedId={selectedId} onChange={select} />
      </div>
      <div className="flex flex-wrap gap-2">
        {["all","debug","info","warn","error"].map((l) => (
          <button key={l} onClick={() => setLevel(l)} className={cn("rounded-full border px-3 py-1 text-xs capitalize", level===l ? "border-primary text-primary" : "border-border text-muted-foreground")}>{l}</button>
        ))}
        <div className="w-2" />
        {["all","robot","trade","connection","sync","heartbeat","system"].map((c) => (
          <button key={c} onClick={() => setCategory(c)} className={cn("rounded-full border px-3 py-1 text-xs capitalize", category===c ? "border-primary text-primary" : "border-border text-muted-foreground")}>{c}</button>
        ))}
      </div>
      <div className="rounded-xl border border-border bg-card">
        {filtered.length === 0
          ? <div className="p-10 text-center text-sm text-muted-foreground">No log entries.</div>
          : (
            <ul className="divide-y divide-border">
              {filtered.map((r) => (
                <li key={r.id} className="flex items-start gap-3 px-4 py-2 text-sm">
                  <span className="mono-num text-xs text-muted-foreground shrink-0 w-40">{new Date(r.occurred_at).toLocaleString()}</span>
                  <span className={cn("shrink-0 w-14 text-xs uppercase font-medium", levelStyle[r.level])}>{r.level}</span>
                  <span className="shrink-0 w-24 text-xs uppercase tracking-wider text-muted-foreground">{r.category}</span>
                  <span className="flex-1">{r.message}</span>
                </li>
              ))}
            </ul>
          )}
      </div>
    </div>
  );
}
