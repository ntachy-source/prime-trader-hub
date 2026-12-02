import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSelectedAccount } from "@/lib/account-context";
import { AccountPicker } from "@/components/account-picker";
import { TradesTable } from "@/components/trades-table";

export const Route = createFileRoute("/_authenticated/trades/history")({
  head: () => ({ meta: [{ title: "Trade history — Prime Chopper" }, { name: "description", content: "Browse your MetaTrader trading history in Prime Chopper." }, { property: "og:title", content: "Trade history — Prime Chopper" }, { property: "og:description", content: "Browse your MetaTrader trading history in Prime Chopper." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }), component: HistoryTrades });
function HistoryTrades() {
  const { accounts, selected, selectedId, select } = useSelectedAccount();
  const [rows, setRows] = useState<any[]>([]);
  const [page, setPage] = useState(0);
  const PAGE = 100;
  useEffect(() => {
    if (!selectedId) return;
    supabase.from("closed_trades").select("*").eq("trading_account_id", selectedId).order("closed_at", { ascending: false }).range(page*PAGE, page*PAGE+PAGE-1).then(({ data }) => setRows(data ?? []));
  }, [selectedId, page]);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <AccountPicker accounts={accounts} selectedId={selectedId} onChange={select} />
        <div className="flex gap-2">
          <button className="rounded-md border border-border px-3 py-1 text-sm disabled:opacity-40" disabled={page===0} onClick={() => setPage((p) => p-1)}>Prev</button>
          <span className="text-sm text-muted-foreground py-1">Page {page+1}</span>
          <button className="rounded-md border border-border px-3 py-1 text-sm disabled:opacity-40" disabled={rows.length < PAGE} onClick={() => setPage((p) => p+1)}>Next</button>
        </div>
      </div>
      <TradesTable rows={rows} currency={selected?.currency ?? "USD"} closed />
    </div>
  );
}
