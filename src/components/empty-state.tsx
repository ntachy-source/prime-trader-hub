import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
export function EmptyState({ title, body, actionHref, actionLabel }: { title: string; body: string; actionHref?: string; actionLabel?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/40 p-10 text-center">
      <div className="text-lg font-medium">{title}</div>
      <div className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{body}</div>
      {actionHref && actionLabel && (
        <Button asChild className="mt-6"><Link to={actionHref}>{actionLabel}</Link></Button>
      )}
    </div>
  );
}
