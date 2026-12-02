import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/trades")({
  head: () => ({ meta: [{ title: "Trades — Prime Chopper" }, { name: "description", content: "Review your MetaTrader positions and trading activity in Prime Chopper." }, { property: "og:title", content: "Trades — Prime Chopper" }, { property: "og:description", content: "Review your MetaTrader positions and trading activity in Prime Chopper." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: TradesLayout,
});

function TradesLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const tabs = [
    { to: "/trades/open", label: "Open" },
    { to: "/trades/closed", label: "Closed" },
    { to: "/trades/history", label: "History" },
  ] as const;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Trades</h1>
        <p className="text-sm text-muted-foreground">Every position reported by your Expert Advisor.</p>
      </div>
      <div className="flex gap-1 border-b border-border">
        {tabs.map((t) => (
          <Link key={t.to} to={t.to}
            className={cn("px-4 py-2 text-sm border-b-2 -mb-px",
              path.startsWith(t.to) ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {t.label}
          </Link>
        ))}
      </div>
      <Outlet />
    </div>
  );
}
