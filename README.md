# Prime Chopper

A production-ready command center for MetaTrader 4/5 Expert Advisors running
on a Windows VPS.

## Architecture

```
MT4/MT5 EA
   ↓ (JSON files in Files\)
Prime Chopper Bridge Service (Windows VPS)
   ↓ (HTTPS with hashed API key)
Prime Chopper Backend (Supabase + TanStack Start server routes)
   ↓ (Realtime + REST)
Prime Chopper Web Application (this app)
```

- **Web app**: TanStack Start, dark premium fintech UI.
- **Backend**: Lovable Cloud (Postgres + Auth + Realtime + RLS).
- **Bridge Service**: .NET 8 Windows Service in `bridge-service/`.
- **EA contract**: see [`docs/EA_PROTOCOL.md`](docs/EA_PROTOCOL.md).

## Deployment

- Publish the web app from Lovable (uses the built-in `.lovable.app` domain
  or a custom domain).
- Sign up → create a trading account under **Accounts & API keys**.
- Issue an API key (shown once) and paste it into the Bridge Service.
- Install the Bridge Service on your VPS
  ([`bridge-service/README.md`](bridge-service/README.md)).
- Point your Expert Advisor at the bridge data folder (see the MT reference
  in `bridge-service/mt-reference/PrimeChopper.mqh`).

## Docs

- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
- [`docs/BRIDGE_SETUP.md`](docs/BRIDGE_SETUP.md)
- [`docs/EA_PROTOCOL.md`](docs/EA_PROTOCOL.md)
- [`docs/SECURITY.md`](docs/SECURITY.md)
