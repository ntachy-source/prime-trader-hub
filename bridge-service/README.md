# Prime Chopper Bridge Service

The Bridge Service is a lightweight Windows service that runs on the same AWS
Windows VPS where your MetaTrader 4/5 terminal + Expert Advisor lives. It:

- reads JSON files written by the EA (`account.json`, `open_trades.json`,
  `closed_trades.json`, `logs.json`) from `C:\PrimeChopper\mt-data`
- forwards them to the Prime Chopper backend over HTTPS
- receives commands (`start`, `stop`, `pause`, `resume`, `update_settings`)
  and writes `command.json` for the EA to consume
- sends heartbeats so the dashboard shows the VPS as online

## Install

1. Install the .NET 8 SDK on the VPS (only needed for the build step).
2. Copy the `bridge-service/` folder onto the VPS.
3. In an **elevated PowerShell** window, run:

   ```powershell
   cd C:\path\to\bridge-service
   .\install.ps1
   ```

4. Edit `C:\PrimeChopper\Bridge\appsettings.json` and set:
   - `BackendUrl` — your published Prime Chopper URL (e.g. `https://your-app.lovable.app`)
   - `ApiKey` — the API key generated on the **Accounts & API keys** page

5. Start the service:

   ```powershell
   Start-Service PrimeChopperBridge
   ```

Logs are written to `C:\PrimeChopper\Bridge\logs\bridge-YYYYMMDD.log`.

## Uninstall

```powershell
.\uninstall.ps1
```

## Wire up the EA

Point your Expert Advisor at `C:\PrimeChopper\mt-data` (or set
`MtDataPath` to your MT4/MT5 `Files\` directory). See
[`../docs/EA_PROTOCOL.md`](../docs/EA_PROTOCOL.md) and
[`mt-reference/PrimeChopper.mqh`](mt-reference/PrimeChopper.mqh).
