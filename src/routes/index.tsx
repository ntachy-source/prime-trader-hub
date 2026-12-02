import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Activity, LineChart, ShieldCheck, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Prime Chopper — MT4/MT5 Command Center" }, { name: "description", content: "Monitor your MetaTrader accounts, positions, and robot controls with Prime Chopper." }, { property: "og:title", content: "Prime Chopper — MT4/MT5 Command Center" }, { property: "og:description", content: "Monitor your MetaTrader accounts, positions, and robot controls with Prime Chopper." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Index,
});

function Index() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSignedIn(!!s));
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground font-bold">P</div>
          <span className="text-lg font-semibold tracking-tight">Prime Chopper</span>
        </div>
        <nav className="flex items-center gap-2">
          {signedIn ? (
            <Button asChild><Link to="/dashboard">Open dashboard</Link></Button>
          ) : (
            <>
              <Button asChild variant="ghost"><Link to="/auth">Sign in</Link></Button>
              <Button asChild><Link to="/auth" search={{ mode: "signup" } as never}>Get started</Link></Button>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-24 pt-16">
        <section className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-success" /> Live MT4 / MT5 telemetry
          </div>
          <h1 className="mt-6 text-5xl font-semibold tracking-tight leading-[1.05]">
            Command your MetaTrader robot from anywhere.
          </h1>
          <p className="mt-5 text-lg text-muted-foreground">
            Prime Chopper is a secure command center for your Expert Advisor running on a Windows VPS.
            Real-time equity, trades, and risk controls — with a hardened bridge service on your server.
          </p>
          <div className="mt-8 flex gap-3">
            {signedIn ? (
              <Button asChild size="lg"><Link to="/dashboard">Open dashboard</Link></Button>
            ) : (
              <>
                <Button asChild size="lg"><Link to="/auth" search={{ mode: "signup" } as never}>Create account</Link></Button>
                <Button asChild size="lg" variant="outline"><Link to="/auth">Sign in</Link></Button>
              </>
            )}
          </div>
        </section>

        <section className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Activity, title: "Live telemetry", body: "Balance, equity, margin, floating P/L and drawdown streamed from your EA." },
            { icon: LineChart, title: "Full trade history", body: "Open, closed and historical trades with symbol, lots, SL/TP and duration." },
            { icon: Zap, title: "Instant controls", body: "Start, stop, pause, resume, and tune risk — commands delivered to the EA in seconds." },
            { icon: ShieldCheck, title: "Bridge security", body: "Hardened Windows service authenticates with a hashed API key over TLS." },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-xl border border-border bg-card p-5">
              <Icon className="h-5 w-5 text-primary" />
              <div className="mt-3 font-medium">{title}</div>
              <div className="mt-1 text-sm text-muted-foreground">{body}</div>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 text-sm text-muted-foreground">
          <span>© {new Date().getFullYear()} Prime Chopper</span>
          <span>MT4 · MT5 · Windows VPS</span>
        </div>
      </footer>
    </div>
  );
}
