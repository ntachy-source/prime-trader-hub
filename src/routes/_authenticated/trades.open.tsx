import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSelectedAccount } from "@/lib/account-context";
import { AccountPicker } from "@/components/account-picker";
import { TradesTable } from "@/components/trades-table";

export const Route = createFileRoute("/_authenticated/trades/open")({ component: OpenTrades });

function OpenTrades() {
  const { accounts, selected, selectedId, select } = useSelectedAccount();
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    if (!selectedId) return;
    supabase.from("open_trades").select("*").eq("trading_account_id", selectedId).order("opened_at", { ascending: false }).then(({ data }) => setRows(data ?? []));
    const ch = supabase.channel(`open-${selectedId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "open_trades", filter: `trading_account_id=eq.${selectedId}` }, () => {
        supabase.from("open_trades").select("*").eq("trading_account_id", selectedId).order("opened_at", { ascending: false }).then(({ data }) => setRows(data ?? []));
      }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [selectedId]);
  return (
    <div className="space-y-4">
      <AccountPicker accounts={accounts} selectedId={selectedId} onChange={select} />
      <TradesTable rows={rows} currency={selected?.currency ?? "USD"} />
    </div>
  );
}
