import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { relTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type N = Database["public"]["Tables"]["notifications"]["Row"];

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({ meta: [{ title: "Notifications — Prime Chopper" }, { name: "description", content: "Review your Prime Chopper trading alerts and account notifications." }, { property: "og:title", content: "Notifications — Prime Chopper" }, { property: "og:description", content: "Review your Prime Chopper trading alerts and account notifications." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Notifications,
});

function Notifications() {
  const [rows, setRows] = useState<N[]>([]);
  useEffect(() => {
    supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(200).then(({ data }) => setRows(data ?? []));
    const ch = supabase.channel("notifs")
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications" },
        () => supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(200).then(({ data }) => setRows(data ?? [])))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  async function markAllRead() {
    await supabase.from("notifications").update({ read: true }).eq("read", false);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">System events, trade alerts, and connection changes.</p>
        </div>
        {rows.some((r) => !r.read) && <Button variant="outline" onClick={markAllRead}>Mark all read</Button>}
      </div>
      <div className="rounded-xl border border-border bg-card">
        {rows.length === 0
          ? <div className="p-10 text-center text-sm text-muted-foreground">You're all caught up.</div>
          : (
            <ul className="divide-y divide-border">
              {rows.map((r) => (
                <li key={r.id} className={cn("flex items-start gap-3 px-4 py-3", !r.read && "bg-primary/5")}>
                  <span className={cn("mt-2 h-2 w-2 rounded-full shrink-0", r.read ? "bg-muted" : "bg-primary")} />
                  <div className="flex-1">
                    <div className="text-sm font-medium">{r.title}</div>
                    {r.body && <div className="text-sm text-muted-foreground">{r.body}</div>}
                  </div>
                  <div className="text-xs text-muted-foreground shrink-0">{relTime(r.created_at)}</div>
                </li>
              ))}
            </ul>
          )}
      </div>
    </div>
  );
}
