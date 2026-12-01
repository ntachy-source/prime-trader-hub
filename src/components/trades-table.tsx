import { Link } from "@tanstack/react-router";
import { money, num, duration } from "@/lib/format";
import { cn } from "@/lib/utils";

type Row = {
  id: string; ticket: number | string; symbol: string; order_type: string;
  lot_size: number; entry_price: number; stop_loss: number | null; take_profit: number | null;
  current_profit?: number; profit?: number; magic_number?: number | null;
  opened_at: string; closed_at?: string | null; duration_seconds?: number | null;
};

export function TradesTable({
  rows,
  currency = "USD",
  closed = false,
  onModify,
  onClose,
}: {
  rows: Row[];
  currency?: string;
  closed?: boolean;
  onModify?: (row: Row) => void;
  onClose?: (row: Row) => void;
}) {
  if (rows.length === 0) return <div className="rounded-xl border border-dashed border-border bg-card/40 p-10 text-center text-sm text-muted-foreground">No trades to show yet.</div>;
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead className="text-xs uppercase text-muted-foreground">
          <tr className="[&>th]:px-4 [&>th]:py-3 [&>th]:text-left">
            <th>Ticket</th><th>Symbol</th><th>Type</th><th>Lots</th><th>Entry</th>
            <th>SL</th><th>TP</th><th>{closed ? "Exit" : "P/L"}</th><th>{closed ? "P/L" : "Age"}</th><th>Magic</th><th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const pnl = closed ? r.profit ?? 0 : r.current_profit ?? 0;
            return (
              <tr key={r.id} className="border-t border-border [&>td]:px-4 [&>td]:py-3">
                <td className="mono-num">#{r.ticket}</td>
                <td className="font-medium">{r.symbol}</td>
                <td className="capitalize">{r.order_type.replace("_", " ")}</td>
                <td className="mono-num">{num(r.lot_size, 2)}</td>
                <td className="mono-num">{num(r.entry_price, 5)}</td>
                <td className="mono-num text-muted-foreground">{r.stop_loss ? num(r.stop_loss, 5) : "—"}</td>
                <td className="mono-num text-muted-foreground">{r.take_profit ? num(r.take_profit, 5) : "—"}</td>
                <td className="mono-num">{closed ? (r as any).exit_price ? num((r as any).exit_price, 5) : "—" : <span className={cn(pnl >= 0 ? "text-success" : "text-destructive")}>{money(pnl, currency)}</span>}</td>
                <td className="mono-num">{closed ? <span className={cn(pnl >= 0 ? "text-success" : "text-destructive")}>{money(pnl, currency)}</span> : duration(Math.floor((Date.now() - new Date(r.opened_at).getTime())/1000))}</td>
                <td className="mono-num text-muted-foreground">{r.magic_number ?? "—"}</td>
                <td className="whitespace-nowrap space-x-2">
                  {!closed && onModify && (
                    <button type="button" onClick={() => onModify(r)} className="text-xs text-primary hover:underline">Modify</button>
                  )}
                  {!closed && onClose && (
                    <button type="button" onClick={() => onClose(r)} className="text-xs text-destructive hover:underline">Close</button>
                  )}
                  <Link to="/trades/$id" params={{ id: r.id }} className="text-muted-foreground hover:underline text-xs">Details</Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
