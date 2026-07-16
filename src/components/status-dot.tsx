import { cn } from "@/lib/utils";
export function StatusDot({ ok, label }: { ok: boolean; label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span className={cn("h-2 w-2 rounded-full", ok ? "bg-success" : "bg-destructive")} />
      {label}
    </span>
  );
}
