import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type TradingAccount = Database["public"]["Tables"]["trading_accounts"]["Row"];

const KEY = "pc-selected-account";

export function useSelectedAccount() {
  const [accounts, setAccounts] = useState<TradingAccount[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(
    typeof window !== "undefined" ? localStorage.getItem(KEY) : null,
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("trading_accounts").select("*").order("created_at");
      const list = data ?? [];
      setAccounts(list);
      setSelectedId((prev) => (prev && list.find((a) => a.id === prev) ? prev : list[0]?.id ?? null));
      setLoading(false);
    })();
  }, []);

  function select(id: string) {
    localStorage.setItem(KEY, id);
    setSelectedId(id);
  }
  const selected = accounts.find((a) => a.id === selectedId) ?? null;
  return { accounts, selected, selectedId, select, loading };
}
