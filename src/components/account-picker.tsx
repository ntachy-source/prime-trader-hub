import type { TradingAccount } from "@/lib/account-context";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function AccountPicker({
  accounts, selectedId, onChange,
}: { accounts: TradingAccount[]; selectedId: string | null; onChange: (id: string) => void }) {
  if (accounts.length === 0) return null;
  return (
    <Select value={selectedId ?? undefined} onValueChange={onChange}>
      <SelectTrigger className="w-full max-w-xs"><SelectValue placeholder="Select account" /></SelectTrigger>
      <SelectContent>
        {accounts.map((a) => (
          <SelectItem key={a.id} value={a.id}>
            {a.label} · {a.broker} · #{a.account_number}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
