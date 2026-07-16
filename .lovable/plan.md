# Prime Chopper — Build Plan

This is a large multi-system project. I'll build it in phases so each layer is real and testable before the next. Everything below is production code — no mock data, no placeholder endpoints.

## Architecture

```text
MT4/MT5 EA  →  Bridge Service (Windows VPS)  →  Supabase (DB + Auth + Edge Fns)  →  Web App
```

- **Web app**: TanStack Start (this project), dark premium fintech UI (black/white/grey/blue).
- **Backend**: Lovable Cloud (Supabase) — Postgres + Auth + RLS + Realtime + Edge Functions for Bridge ingest/commands.
- **Bridge Service**: standalone .NET 8 Windows service (delivered as a separate folder `bridge-service/` with source, `appsettings.json`, install script, and README). Authenticates with a per-account API key, POSTs telemetry to an Edge Function, subscribes to a commands channel via Realtime (WebSocket), and writes commands to a local file/named pipe the EA reads.
- **EA integration**: documented JSON contract + a reference `PrimeChopper.mq5` sketch showing the file/pipe bridge. (Full MQL compilation is out of scope for this project, but the contract + reference is included.)

## Phase 1 — Foundation (this turn)

1. Enable Lovable Cloud.
2. Design system in `src/styles.css` (dark, black/blue accent, premium fintech).
3. Auth: email/password + Google, email verification, forgot/reset password, session, remember me.
4. Schema + RLS + grants (migrations):
   - `profiles`, `app_role` enum + `user_roles` + `has_role()`
   - `trading_accounts` (per-user MT account, broker, server, type)
   - `robot_settings` (risk %, lot, max trades, max drawdown, symbols, hours, state: running/paused/stopped)
   - `account_snapshots` (balance/equity/margin/free/floating/today/dd/last_sync — latest row is "current")
   - `open_trades`, `closed_trades` (full fields listed in spec)
   - `robot_logs` (level, category, message, ts)
   - `notifications` (type, title, body, read)
   - `api_keys` (hashed, per trading_account, for Bridge auth)
   - `command_queue` (pending commands to Bridge; Realtime source)
   - `bridge_heartbeats` (VPS/connection status, last seen)
5. Route shell: public `/`, `/auth`, `/reset-password`; `_authenticated/` with dashboard, trades (open/closed/history/[id]), robot control, logs, notifications, settings, and `_authenticated/_admin/` for admin panel.

## Phase 2 — Web app pages

- **Dashboard**: subscribes to `account_snapshots` + `bridge_heartbeats` via Realtime; shows every field in the spec.
- **Trades**: paginated tables, filters, detail page.
- **Robot Control**: start/stop/pause/resume + settings form → writes to `command_queue`.
- **Logs**: virtualized list with level/category filters + realtime tail.
- **Notifications**: bell + page, mark-as-read.
- **Admin panel** (`has_role('admin')`): user list, suspend, account list, connected bridges, disconnect, live logs, send notifications, API key management.

## Phase 3 — Backend edge

Edge Functions (secured by API key middleware):

- `POST /bridge/telemetry` — Bridge posts account + trades + logs; server upserts snapshot, diffs trades, inserts logs, updates heartbeat.
- `POST /bridge/heartbeat` — lightweight ping.
- `GET  /bridge/commands` — Bridge long-polls fallback (Realtime is primary).
- `POST /bridge/ack` — Bridge acknowledges command execution.
- `POST /admin/issue-api-key` — admin issues key; returns once, stores hash.

Web app writes commands via authenticated server functions using `requireSupabaseAuth`; RLS restricts to the caller's trading account.

## Phase 4 — Bridge Service (`bridge-service/`)

- .NET 8 Worker Service (`PrimeChopper.Bridge`), runs as Windows Service, auto-start.
- Config: `appsettings.json` with `BackendUrl`, `ApiKey`, `AccountId`, `MtDataPath` (folder EA reads/writes).
- Loop: read EA output files (`account.json`, `trades.json`, `logs.json`) → POST to backend; open Supabase Realtime WS on `command_queue` filtered by account → write `command.json` for EA → ack.
- Reconnect with exponential backoff; local rolling log; TLS only.
- `install.ps1` (sc.exe create), `uninstall.ps1`, `README.md` with step-by-step VPS + MT4/5 setup.

## Phase 5 — EA contract

- `docs/EA_PROTOCOL.md`: exact JSON schemas for every message.
- `bridge-service/mt-reference/PrimeChopper.mqh`: MQL5 include showing file-bridge read/write helpers (reference, not compiled here).

## Phase 6 — Docs

- `README.md` (root): overview + deployment.
- `docs/DEPLOYMENT.md`: publish web, set env, create admin user.
- `docs/BRIDGE_SETUP.md`: VPS install, service registration, MT4/5 folder wiring, troubleshooting.
- `docs/SECURITY.md`: key rotation, RLS model, audit log.

## Technical details

- **Auth-protected server functions** for all mutations from the web app.
- **Rate limiting** on Edge Functions via a `rate_limits` table + fixed-window check.
- **Audit log**: `audit_events` table written by triggers on sensitive tables.
- **Realtime channels**: per-user filtered on `trading_account_id`.
- **No secrets in browser**: only publishable key; service role only in Edge Functions; Bridge holds its API key locally.

## Scope note

Phase 1 lands in this turn (Cloud enable, schema, auth, design system, route shell, dashboard wired to real Realtime data). Phases 2–6 follow across subsequent turns — each turn shipping a working slice, not stubs. I'll confirm each phase before moving on.

Approve and I'll start with Phase 1.
