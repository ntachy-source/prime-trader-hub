# Bridge Service setup (AWS Windows VPS)

The Bridge Service is a Windows Service (.NET 8) that shuttles JSON files
between your Expert Advisor and the Prime Chopper backend.

## Prerequisites

- AWS Windows Server 2019+ (any Windows Server that runs MT4/MT5 is fine).
- MetaTrader 4 or 5 installed and logged into your broker.
- Outbound HTTPS to `*.lovable.app` (default; nothing to open).
- .NET 8 SDK on the VPS (only required to build; the published bridge is
  self-contained after `install.ps1` finishes).

## Install

1. Copy `bridge-service/` to the VPS (e.g. `C:\PrimeChopper\src`).
2. Open an **elevated PowerShell** prompt.
3. Run the installer:

   ```powershell
   cd C:\PrimeChopper\src
   .\install.ps1
   ```

   This publishes a single-file executable to `C:\PrimeChopper\Bridge\`
   and registers the Windows Service `PrimeChopperBridge` with auto-start
   and auto-restart on failure.
4. Edit `C:\PrimeChopper\Bridge\appsettings.json`:

   ```json
   {
     "Bridge": {
       "BackendUrl": "https://your-app.lovable.app",
       "ApiKey": "pck_...",
       "MtDataPath": "C:\\PrimeChopper\\mt-data",
       "PollSeconds": 5,
       "HeartbeatSeconds": 30
     }
   }
   ```

5. Start it:

   ```powershell
   Start-Service PrimeChopperBridge
   Get-Service PrimeChopperBridge
   ```

6. Check `C:\PrimeChopper\Bridge\logs\bridge-*.log`. Within a minute the
   dashboard should show **Bridge · Online**.

## Wire up MT4/MT5

Set `MtDataPath` to either:

- the dedicated folder above (recommended; the EA writes its JSON files
  here), or
- your terminal's `MQL5\Files\` (MT5) / `MQL4\Files\` (MT4) directory.

The EA must write these files (see [`EA_PROTOCOL.md`](EA_PROTOCOL.md)):

- `account.json` — snapshot (balance, equity, margin, statuses)
- `open_trades.json` — array of open trades
- `closed_trades.json` — array of newly closed trades (bridge upserts, so
  including the last N rows is fine)
- `logs.json` — array of log entries (deleted after send)

The bridge writes `command.json` when a new command is issued from the
dashboard. Your EA polls the file, executes the command, and deletes it.

## Uninstall

```powershell
.\uninstall.ps1
```

## Troubleshooting

- **Bridge · Offline** on the dashboard → check
  `Get-Service PrimeChopperBridge` and the log file.
- **401 Invalid API key** in the log → the key is wrong or was revoked.
  Issue a new one under **Accounts & API keys**.
- **The dashboard shows no balance** → the EA isn't writing
  `account.json`, or `MtDataPath` doesn't point to the same folder.
- **You are on a corporate proxy** → set `HTTP_PROXY` /
  `HTTPS_PROXY` environment variables for the service account.

The browser never connects to the VPS. All communication is initiated
outbound by the Bridge Service.
