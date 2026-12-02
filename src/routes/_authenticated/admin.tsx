import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState } from "@/components/empty-state";
import { relTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — Prime Chopper" }, { name: "description", content: "Manage Prime Chopper users and monitor trading-account bridge activity." }, { property: "og:title", content: "Admin — Prime Chopper" }, { property: "og:description", content: "Manage Prime Chopper users and monitor trading-account bridge activity." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: AdminPage,
});

function AdminPage() {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [hb, setHb] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) { setIsAdmin(false); return; }
      const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id).eq("role", "admin").maybeSingle();
      setIsAdmin(!!r);
      if (!r) return;
      const [{ data: p }, { data: a }, { data: h }, { data: l }] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(100),
        supabase.from("trading_accounts").select("*").order("created_at", { ascending: false }).limit(100),
        supabase.from("bridge_heartbeats").select("*").order("last_seen", { ascending: false }).limit(100),
        supabase.from("robot_logs").select("*").order("occurred_at", { ascending: false }).limit(50),
      ]);
      setProfiles(p ?? []); setAccounts(a ?? []); setHb(h ?? []); setLogs(l ?? []);
    })();
  }, []);

  if (isAdmin === null) return <div className="text-muted-foreground">Loading…</div>;
  if (!isAdmin) return <EmptyState title="Not authorized" body="You need the admin role to view this panel." />;

  async function toggleSuspend(id: string, next: boolean) {
    await supabase.from("profiles").update({ suspended: next }).eq("id", id);
    setProfiles((ps) => ps.map((p) => p.id === id ? { ...p, suspended: next } : p));
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
        <p className="text-sm text-muted-foreground">Manage users, view connected robots, and audit activity.</p>
      </div>

      <Section title={`Users (${profiles.length})`}>
        <table className="w-full text-sm">
          <thead className="text-xs uppercase text-muted-foreground">
            <tr className="[&>th]:px-4 [&>th]:py-2 [&>th]:text-left"><th>Email</th><th>Name</th><th>Joined</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>{profiles.map((p) => (
            <tr key={p.id} className="border-t border-border [&>td]:px-4 [&>td]:py-2">
              <td>{p.email}</td>
              <td>{p.display_name}</td>
              <td className="text-muted-foreground">{relTime(p.created_at)}</td>
              <td>{p.suspended ? <span className="text-destructive">Suspended</span> : <span className="text-success">Active</span>}</td>
              <td><button onClick={() => toggleSuspend(p.id, !p.suspended)} className="text-xs text-primary hover:underline">{p.suspended ? "Reinstate" : "Suspend"}</button></td>
            </tr>))}</tbody>
        </table>
      </Section>

      <Section title={`Trading accounts (${accounts.length})`}>
        <table className="w-full text-sm">
          <thead className="text-xs uppercase text-muted-foreground">
            <tr className="[&>th]:px-4 [&>th]:py-2 [&>th]:text-left"><th>Label</th><th>Platform</th><th>Broker</th><th>Account #</th><th>Type</th></tr>
          </thead>
          <tbody>{accounts.map((a) => (
            <tr key={a.id} className="border-t border-border [&>td]:px-4 [&>td]:py-2">
              <td>{a.label}</td><td className="uppercase">{a.mt_version}</td><td>{a.broker}</td>
              <td className="mono-num">{a.account_number}</td><td className="capitalize">{a.account_type}</td>
            </tr>))}</tbody>
        </table>
      </Section>

      <Section title={`Connected bridges (${hb.length})`}>
        <table className="w-full text-sm">
          <thead className="text-xs uppercase text-muted-foreground">
            <tr className="[&>th]:px-4 [&>th]:py-2 [&>th]:text-left"><th>Account</th><th>IP</th><th>Agent</th><th>Last seen</th></tr>
          </thead>
          <tbody>{hb.map((h) => (
            <tr key={h.trading_account_id} className="border-t border-border [&>td]:px-4 [&>td]:py-2">
              <td className="mono-num text-xs">{h.trading_account_id.slice(0,8)}…</td>
              <td className="mono-num">{h.ip ?? "—"}</td><td>{h.agent ?? "—"}</td><td>{relTime(h.last_seen)}</td>
            </tr>))}</tbody>
        </table>
      </Section>

      <Section title="Recent activity">
        <ul className="divide-y divide-border">{logs.map((l) => (
          <li key={l.id} className="flex items-start gap-3 px-4 py-2 text-sm">
            <span className="mono-num text-xs text-muted-foreground w-32">{new Date(l.occurred_at).toLocaleString()}</span>
            <span className="uppercase text-xs w-16">{l.level}</span>
            <span className="uppercase text-xs w-24 text-muted-foreground">{l.category}</span>
            <span className="flex-1">{l.message}</span>
          </li>))}</ul>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="px-4 py-3 text-sm font-medium border-b border-border">{title}</div>
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
}
