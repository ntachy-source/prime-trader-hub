import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSelectedAccount } from "@/lib/account-context";
import { AccountPicker } from "@/components/account-picker";
import { TradesTable } from "@/components/trades-table";

export const Route = createFileRoute("/_authenticated/trades/closed")({ component: ClosedTrades });
function ClosedTrades() {
  const { accounts, selected, selectedId, select } = useSelectedAccount();
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    if (!selectedId) return;
    supabase.from("closed_trades").select("*").eq("trading_account_id", selectedId).order("closed_at", { ascending: false }).limit(200).then(({ data }) => setRows(data ?? []));
  }, [selectedId]);
  return (
    <div className="space-y-4">
      <AccountPicker accounts={accounts} selectedId={selectedId} onChange={select} />
      <TradesTable rows={rows} currency={selected?.currency ?? "USD"} closed />
    </div>
  );
}
