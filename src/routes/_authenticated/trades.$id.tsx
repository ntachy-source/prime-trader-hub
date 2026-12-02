import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { money, num, duration } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/trades/$id")({
  head: () => ({ meta: [{ title: "Trade details — Prime Chopper" }, { name: "description", content: "Review a position’s prices, profit, and duration in Prime Chopper." }, { property: "og:title", content: "Trade details — Prime Chopper" }, { property: "og:description", content: "Review a position’s prices, profit, and duration in Prime Chopper." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }), component: TradeDetail });

function TradeDetail() {
  const { id } = Route.useParams();
  const [row, setRow] = useState<any>(null);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    (async () => {
      const { data: o } = await supabase.from("open_trades").select("*").eq("id", id).maybeSingle();
      if (o) { setRow(o); return; }
      const { data: c } = await supabase.from("closed_trades").select("*").eq("id", id).maybeSingle();
      if (c) { setRow(c); setClosed(true); }
    })();
  }, [id]);
  if (!row) return <div className="text-muted-foreground">Loading…</div>;
  const dur = closed ? row.duration_seconds : Math.floor((Date.now() - new Date(row.opened_at).getTime())/1000);
  const pnl = closed ? row.profit : row.current_profit;
  return (
    <div className="space-y-6">
      <Link to="/trades/open" className="text-sm text-muted-foreground hover:text-foreground">← Back to trades</Link>
      <div>
        <h1 className="text-2xl font-semibold">#{row.ticket} · {row.symbol}</h1>
        <p className="text-sm text-muted-foreground capitalize">{row.order_type.replace("_", " ")} · {closed ? "closed" : "open"}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Lot size", num(row.lot_size, 2)],
          ["Entry price", num(row.entry_price, 5)],
          ["Stop loss", row.stop_loss ? num(row.stop_loss, 5) : "—"],
          ["Take profit", row.take_profit ? num(row.take_profit, 5) : "—"],
          [closed ? "Exit price" : "Current price", closed ? num(row.exit_price, 5) : "—"],
          ["P/L", money(pnl ?? 0)],
          ["Magic", row.magic_number ?? "—"],
          ["Duration", duration(dur)],
          ["Opened", new Date(row.opened_at).toLocaleString()],
          [closed ? "Closed" : "Updated", new Date(closed ? row.closed_at : row.updated_at).toLocaleString()],
        ].map(([k, v]) => (
          <div key={String(k)} className="rounded-xl border border-border bg-card p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{k}</div>
            <div className="mt-1 mono-num text-lg">{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
