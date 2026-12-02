import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSelectedAccount } from "@/lib/account-context";
import { AccountPicker } from "@/components/account-picker";
import { TradesTable } from "@/components/trades-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { executeTrade, modifyTrade, closeTrade, closeAllTrades } from "@/lib/trade-commands.functions";

export const Route = createFileRoute("/_authenticated/trades/open")({
  head: () => ({ meta: [{ title: "Open trades — Prime Chopper" }, { name: "description", content: "View and manage your open MetaTrader positions in Prime Chopper." }, { property: "og:title", content: "Open trades — Prime Chopper" }, { property: "og:description", content: "View and manage your open MetaTrader positions in Prime Chopper." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }), component: OpenTrades });

function OpenTrades() {
  const { accounts, selected, selectedId, select } = useSelectedAccount();
  const [rows, setRows] = useState<any[]>([]);
  const [recentCmds, setRecentCmds] = useState<any[]>([]);
  const [orderType, setOrderType] = useState<"buy" | "sell" | "buy_limit" | "sell_limit" | "buy_stop" | "sell_stop">("buy");
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState<{ ticket: number; symbol: string; sl: string; tp: string } | null>(null);

  const runExecute = useServerFn(executeTrade);
  const runModify = useServerFn(modifyTrade);
  const runClose = useServerFn(closeTrade);
  const runCloseAll = useServerFn(closeAllTrades);

  useEffect(() => {
    if (!selectedId) return;
    const loadTrades = () =>
      supabase.from("open_trades").select("*").eq("trading_account_id", selectedId).order("opened_at", { ascending: false }).then(({ data }) => setRows(data ?? []));
    const loadCmds = () =>
      supabase.from("command_queue").select("id, command, status, error, issued_at").eq("trading_account_id", selectedId).in("command", ["open_trade", "modify_trade", "close_trade", "close_all_trades"]).order("issued_at", { ascending: false }).limit(5).then(({ data }) => setRecentCmds(data ?? []));
    loadTrades();
    loadCmds();
    const ch = supabase.channel(`open-${selectedId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "open_trades", filter: `trading_account_id=eq.${selectedId}` }, loadTrades)
      .on("postgres_changes", { event: "*", schema: "public", table: "command_queue", filter: `trading_account_id=eq.${selectedId}` }, loadCmds)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [selectedId]);

  async function handleOrder(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedId) return;
    const f = new FormData(e.currentTarget);
    const symbol = String(f.get("symbol") ?? "").trim();
    const lot_size = Number(f.get("lot_size"));
    const price = f.get("price") ? Number(f.get("price")) : undefined;
    const stop_loss = f.get("stop_loss") ? Number(f.get("stop_loss")) : undefined;
    const take_profit = f.get("take_profit") ? Number(f.get("take_profit")) : undefined;
    const comment = String(f.get("comment") ?? "").trim() || undefined;
    if (!symbol || !Number.isFinite(lot_size) || lot_size <= 0) {
      toast.error("Enter a valid symbol and positive lot size");
      return;
    }
    setSubmitting(true);
    try {
      await runExecute({
        data: {
          trading_account_id: selectedId,
          symbol,
          order_type: orderType,
          lot_size,
          ...(price ? { price } : {}),
          ...(stop_loss ? { stop_loss } : {}),
          ...(take_profit ? { take_profit } : {}),
          ...(comment ? { comment } : {}),
        },
      });
      toast.success(`Queued ${orderType.toUpperCase()} ${lot_size} ${symbol.toUpperCase()}`);
      (e.currentTarget as HTMLFormElement).reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Order failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveModify(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !editing) return;
    try {
      await runModify({
        data: {
          trading_account_id: selectedId,
          ticket: editing.ticket,
          stop_loss: editing.sl === "" ? null : Number(editing.sl),
          take_profit: editing.tp === "" ? null : Number(editing.tp),
        },
      });
      toast.success(`Queued modify for #${editing.ticket}`);
      setEditing(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Modify failed");
    }
  }

  async function handleClose(row: any) {
    if (!selectedId) return;
    if (!confirm(`Close ${row.symbol} #${row.ticket}?`)) return;
    try {
      await runClose({ data: { trading_account_id: selectedId, ticket: Number(row.ticket) } });
      toast.success(`Queued close for #${row.ticket}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Close failed");
    }
  }

  async function handleCloseAll() {
    if (!selectedId) return;
    if (!confirm("Close all open positions on this MT5 account?")) return;
    try {
      await runCloseAll({ data: { trading_account_id: selectedId } });
      toast.success("Queued close all positions");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Close all failed");
    }
  }

  const isPending = orderType !== "buy" && orderType !== "sell";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AccountPicker accounts={accounts} selectedId={selectedId} onChange={select} />
        {selectedId && rows.length > 0 && (
          <Button size="sm" variant="destructive" onClick={handleCloseAll}>Close all positions</Button>
        )}
      </div>

      {selectedId && (
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="text-sm font-medium mb-3">Execute MT5 Order</div>
          <form onSubmit={handleOrder} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div>
              <Label>Symbol</Label>
              <Input name="symbol" placeholder="EURUSD" className="mt-1 uppercase" required />
            </div>
            <div>
              <Label>Type</Label>
              <Select value={orderType} onValueChange={(v) => setOrderType(v as typeof orderType)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="buy">Buy (Market)</SelectItem>
                  <SelectItem value="sell">Sell (Market)</SelectItem>
                  <SelectItem value="buy_limit">Buy Limit</SelectItem>
                  <SelectItem value="sell_limit">Sell Limit</SelectItem>
                  <SelectItem value="buy_stop">Buy Stop</SelectItem>
                  <SelectItem value="sell_stop">Sell Stop</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Lot size</Label>
              <Input name="lot_size" type="number" step="0.01" min="0.01" defaultValue="0.01" className="mt-1" required />
            </div>
            {isPending && (
              <div>
                <Label>Entry price</Label>
                <Input name="price" type="number" step="0.00001" placeholder="1.08500" className="mt-1" required />
              </div>
            )}
            <div>
              <Label>Stop loss</Label>
              <Input name="stop_loss" type="number" step="0.00001" placeholder="Optional" className="mt-1" />
            </div>
            <div>
              <Label>Take profit</Label>
              <Input name="take_profit" type="number" step="0.00001" placeholder="Optional" className="mt-1" />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={submitting} className="w-full">{submitting ? "Sending…" : "Send order"}</Button>
            </div>
          </form>
        </section>
      )}

      {editing && (
        <section className="rounded-xl border border-primary/40 bg-card p-4">
          <form onSubmit={handleSaveModify} className="flex flex-wrap items-end gap-3">
            <div className="text-sm font-medium mr-2">Modify {editing.symbol} #{editing.ticket}</div>
            <div>
              <Label>Stop loss</Label>
              <Input type="number" step="0.00001" value={editing.sl} onChange={(e) => setEditing({ ...editing, sl: e.target.value })} className="mt-1 w-36" placeholder="0 = remove" />
            </div>
            <div>
              <Label>Take profit</Label>
              <Input type="number" step="0.00001" value={editing.tp} onChange={(e) => setEditing({ ...editing, tp: e.target.value })} className="mt-1 w-36" placeholder="0 = remove" />
            </div>
            <Button type="submit" size="sm">Save</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
          </form>
        </section>
      )}

      <TradesTable
        rows={rows}
        currency={selected?.currency ?? "USD"}
        onModify={(r) => setEditing({ ticket: Number(r.ticket), symbol: r.symbol, sl: r.stop_loss ? String(r.stop_loss) : "", tp: r.take_profit ? String(r.take_profit) : "" })}
        onClose={handleClose}
      />

      {recentCmds.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Recent trade commands</div>
          <ul className="space-y-1 text-xs">
            {recentCmds.map((c) => (
              <li key={c.id} className="flex items-center justify-between">
                <span className="mono-num">{c.command.replace(/_/g, " ")}</span>
                <span className={c.status === "failed" ? "text-destructive" : c.status === "ack" ? "text-success" : "text-muted-foreground"}>
                  {c.status}{c.error ? ` — ${c.error}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
