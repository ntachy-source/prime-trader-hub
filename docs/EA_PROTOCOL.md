# Expert Advisor ↔ Bridge protocol

The bridge exchanges plain JSON files inside `MtDataPath`. All files use
UTF-8. Timestamps are ISO-8601 (e.g. `2026-07-16T10:20:30Z`).

## Files the EA writes

### `account.json` (required)

```json
{
  "balance": 10250.42,
  "equity": 10310.11,
  "margin": 120.5,
  "free_margin": 10189.61,
  "floating_pnl": 59.69,
  "today_profit": 12.34,
  "drawdown_percent": 1.42,
  "open_trades_count": 2,
  "closed_trades_count": 173,
  "robot_status": "running",       // running | paused | stopped
  "connection_status": true,
  "vps_status": true
}
```

### `open_trades.json` (array; may be empty)

```json
[
  {
    "ticket": 123456789,
    "symbol": "EURUSD",
    "order_type": "buy",          // buy | sell | buy_limit | sell_limit | buy_stop | sell_stop
    "lot_size": 0.10,
    "entry_price": 1.08234,
    "stop_loss": 1.08000,
    "take_profit": 1.08800,
    "current_profit": 4.20,
    "magic_number": 20260716,
    "opened_at": "2026-07-16T10:12:00Z"
  }
]
```

### `closed_trades.json` (array; last N recently-closed trades)

The bridge upserts by `(trading_account_id, ticket)` — sending the same
row twice is safe.

```json
[
  {
    "ticket": 123456700,
    "symbol": "EURUSD",
    "order_type": "sell",
    "lot_size": 0.10,
    "entry_price": 1.08500,
    "exit_price": 1.08340,
    "stop_loss": 1.08700,
    "take_profit": 1.08200,
    "profit": 16.00,
    "magic_number": 20260716,
    "opened_at": "2026-07-16T09:12:00Z",
    "closed_at": "2026-07-16T10:04:00Z"
  }
]
```

### `logs.json` (array; deleted by the bridge after send)

```json
[
  { "level": "info",  "category": "trade",      "message": "Opened EURUSD BUY 0.10 @ 1.08234", "occurred_at": "2026-07-16T10:12:00Z" },
  { "level": "warn",  "category": "connection", "message": "Broker reconnect", "occurred_at": "2026-07-16T10:13:15Z" }
]
```

Categories: `robot`, `trade`, `connection`, `sync`, `heartbeat`, `system`.
Levels: `debug`, `info`, `warn`, `error`.

## Files the bridge writes

### `command.json`

The EA polls this file. When present, it holds one pending command:

```json
{
  "id": "b8b8…",
  "command": "update_settings",   // start | stop | pause | resume | update_settings
  "payload": {
    "risk_percent": 1.5,
    "lot_size": 0.05,
    "max_trades": 4,
    "max_drawdown_percent": 15,
    "allowed_symbols": ["EURUSD", "USDJPY"],
    "trading_hours": { "start": "07:00", "end": "20:00", "days": [1,2,3,4,5] }
  },
  "issued_at": "2026-07-16T10:12:00Z"
}
```

After executing the command, the EA MUST delete `command.json`.
The bridge acknowledges receipt to the backend automatically.

## Atomicity

Both sides write to `<file>.tmp` then rename to `<file>` to avoid partial
reads. See `bridge-service/mt-reference/PrimeChopper.mqh` for MQL helpers.
