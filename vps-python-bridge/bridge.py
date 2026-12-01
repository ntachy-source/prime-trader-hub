"""Prime Chopper — Python 3.12 Windows VPS MT5 Multi-Account Bridge & Secure API."""
from __future__ import annotations
import asyncio, json, logging, sys, threading
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
import httpx, MetaTrader5 as mt5
from fastapi import FastAPI, Header, HTTPException
import uvicorn

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger("prime-chopper-mt5")

CONFIG_PATH = Path(__file__).with_name("config.json")
ORDER_TYPE_MAP = {
    "buy": mt5.ORDER_TYPE_BUY, "sell": mt5.ORDER_TYPE_SELL,
    "buy_limit": mt5.ORDER_TYPE_BUY_LIMIT, "sell_limit": mt5.ORDER_TYPE_SELL_LIMIT,
    "buy_stop": mt5.ORDER_TYPE_BUY_STOP, "sell_stop": mt5.ORDER_TYPE_SELL_STOP,
}
POS_TYPE_LABEL = {mt5.POSITION_TYPE_BUY: "buy", mt5.POSITION_TYPE_SELL: "sell"}
mt5_lock = threading.Lock()
robot_states: dict[int, str] = {}

def iso(ts: float | int) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).isoformat().replace("+00:00", "Z")

def connect_account(acct: dict[str, Any]) -> bool:
    mt5.shutdown()
    if not mt5.initialize(path=acct["terminal_path"], login=int(acct["login"]), password=acct["password"], server=acct["server"]):
        log.error("MT5 init failed for %s: %s", acct["label"], mt5.last_error())
        return False
    return True

def read_telemetry(acct: dict[str, Any]) -> dict[str, Any] | None:
    info = mt5.account_info()
    if info is None:
        return None
    positions = mt5.positions_get() or []
    now = datetime.now(timezone.utc)
    start_day = now.replace(hour=0, minute=0, second=0, microsecond=0)
    deals = mt5.history_deals_get(now - timedelta(days=7), now) or []
    closed_deals = [d for d in deals if d.entry == mt5.DEAL_ENTRY_OUT]
    today_profit = sum(d.profit + d.swap + d.commission for d in closed_deals if d.time >= start_day.timestamp())
    floating_pnl = float(info.profit)
    balance = float(info.balance)
    dd_pct = round(max(0.0, (-floating_pnl / balance) * 100.0), 2) if balance > 0 else 0.0
    open_trades = [{
        "ticket": int(p.ticket), "symbol": p.symbol, "order_type": POS_TYPE_LABEL.get(p.type, "buy"),
        "lot_size": float(p.volume), "entry_price": float(p.price_open),
        "stop_loss": float(p.sl) if p.sl else None, "take_profit": float(p.tp) if p.tp else None,
        "current_profit": float(p.profit), "magic_number": int(p.magic), "opened_at": iso(p.time),
    } for p in positions]
    closed_trades = [{
        "ticket": int(d.position_id or d.ticket), "symbol": d.symbol,
        "order_type": "buy" if d.type == mt5.DEAL_TYPE_SELL else "sell",
        "lot_size": float(d.volume), "entry_price": float(d.price), "exit_price": float(d.price),
        "profit": float(d.profit + d.swap + d.commission), "magic_number": int(d.magic),
        "opened_at": iso(d.time), "closed_at": iso(d.time),
    } for d in closed_deals[-50:]]
    return {
        "agent": f"PrimeChopper-Python3.12/{sys.version.split()[0]}",
        "snapshot": {
            "balance": balance, "equity": float(info.equity), "margin": float(info.margin),
            "free_margin": float(info.margin_free), "floating_pnl": floating_pnl,
            "today_profit": round(today_profit, 2), "drawdown_percent": dd_pct,
            "open_trades_count": len(open_trades), "closed_trades_count": len(closed_deals),
            "robot_status": robot_states.get(int(acct["login"]), "running"),
            "connection_status": True, "vps_status": True,
        },
        "open_trades": open_trades,
        "closed_trades": closed_trades,
    }

def execute_mt5_command(acct: dict[str, Any], cmd: dict[str, Any]) -> tuple[bool, str | None]:
    kind, p = cmd["command"], cmd.get("payload") or {}
    login = int(acct["login"])
    if kind in ("start", "resume"):
        robot_states[login] = "running"; return True, None
    if kind == "pause":
        robot_states[login] = "paused"; return True, None
    if kind == "stop":
        robot_states[login] = "stopped"; return True, None
    if kind == "update_settings":
        return True, None
    if kind == "open_trade":
        sym, otype, lots = p["symbol"], ORDER_TYPE_MAP[p["order_type"]], float(p["lot_size"])
        mt5.symbol_select(sym, True)
        tick = mt5.symbol_info_tick(sym)
        if tick is None:
            return False, f"No tick for {sym}"
        is_market = otype in (mt5.ORDER_TYPE_BUY, mt5.ORDER_TYPE_SELL)
        price = (tick.ask if otype == mt5.ORDER_TYPE_BUY else tick.bid) if is_market else float(p["price"])
        req = {
            "action": mt5.TRADE_ACTION_DEAL if is_market else mt5.TRADE_ACTION_PENDING,
            "symbol": sym, "volume": lots, "type": otype, "price": price,
            "sl": float(p.get("stop_loss") or 0.0), "tp": float(p.get("take_profit") or 0.0),
            "deviation": 20, "magic": int(p.get("magic_number") or 20260716),
            "comment": str(p.get("comment") or "PrimeChopper"),
            "type_time": mt5.ORDER_TIME_GTC, "type_filling": mt5.ORDER_FILLING_IOC,
        }
        res = mt5.order_send(req)
        return (res is not None and res.retcode == mt5.TRADE_RETCODE_DONE), (None if res and res.retcode == mt5.TRADE_RETCODE_DONE else f"retcode={getattr(res, 'retcode', 'none')} {getattr(res, 'comment', '')}")
    if kind == "modify_trade":
        pos = mt5.positions_get(ticket=int(p["ticket"]))
        if not pos:
            return False, f"Position {p['ticket']} not found"
        cur = pos[0]
        req = {
            "action": mt5.TRADE_ACTION_SLTP, "position": int(cur.ticket), "symbol": cur.symbol,
            "sl": float(p["stop_loss"]) if p.get("stop_loss") is not None else float(cur.sl),
            "tp": float(p["take_profit"]) if p.get("take_profit") is not None else float(cur.tp),
        }
        res = mt5.order_send(req)
        return (res is not None and res.retcode == mt5.TRADE_RETCODE_DONE), (None if res and res.retcode == mt5.TRADE_RETCODE_DONE else f"retcode={getattr(res, 'retcode', 'none')}")
    if kind in ("close_trade", "close_all_trades"):
        targets = (mt5.positions_get(ticket=int(p["ticket"])) or []) if kind == "close_trade" else (mt5.positions_get(symbol=p["symbol"]) if p.get("symbol") else mt5.positions_get() or [])
        for cur in targets:
            tick = mt5.symbol_info_tick(cur.symbol)
            if tick is None:
                continue
            close_type = mt5.ORDER_TYPE_SELL if cur.type == mt5.POSITION_TYPE_BUY else mt5.ORDER_TYPE_BUY
            vol = float(p.get("lot_size") or cur.volume) if kind == "close_trade" else float(cur.volume)
            req = {
                "action": mt5.TRADE_ACTION_DEAL, "position": int(cur.ticket), "symbol": cur.symbol,
                "volume": vol, "type": close_type, "price": tick.bid if close_type == mt5.ORDER_TYPE_SELL else tick.ask,
                "deviation": 20, "magic": int(cur.magic), "comment": "PrimeChopper close",
                "type_time": mt5.ORDER_TIME_GTC, "type_filling": mt5.ORDER_FILLING_IOC,
            }
            res = mt5.order_send(req)
            if res is None or res.retcode != mt5.TRADE_RETCODE_DONE:
                return False, f"Close #{cur.ticket} failed: {getattr(res, 'retcode', 'none')}"
        return True, None
    return False, f"Unknown command: {kind}"

def sync_account(cfg: dict[str, Any], acct: dict[str, Any], client: httpx.Client) -> None:
    headers = {"x-api-key": acct["api_key"], "content-type": "application/json"}
    base = cfg["backend_url"].rstrip("/")
    with mt5_lock:
        if not connect_account(acct):
            return
        try:
            body = read_telemetry(acct)
            if body:
                client.post(f"{base}/api/public/bridge/telemetry", headers=headers, json=body, timeout=15)
            r = client.get(f"{base}/api/public/bridge/commands", headers=headers, timeout=15)
            if r.status_code == 200:
                for cmd in r.json().get("commands", []):
                    ok, err = execute_mt5_command(acct, cmd)
                    client.post(f"{base}/api/public/bridge/ack", headers=headers, json={"id": cmd["id"], "ok": ok, **({"error": err} if err else {})}, timeout=15)
        finally:
            mt5.shutdown()

app = FastAPI(title="Prime Chopper VPS MT5 Bridge")
wake_event = asyncio.Event()

@app.get("/health")
def health():
    return {"ok": True}

@app.post("/webhook/command")
async def webhook_command(x_webhook_secret: str | None = Header(default=None)):
    cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    if cfg.get("webhook_secret") and x_webhook_secret != cfg["webhook_secret"]:
        raise HTTPException(status_code=401, detail="Invalid secret")
    wake_event.set()
    return {"ok": True}

async def poll_loop(cfg: dict[str, Any]) -> None:
    with httpx.Client() as client:
        while True:
            for acct in cfg["accounts"]:
                try:
                    await asyncio.to_thread(sync_account, cfg, acct, client)
                except Exception as exc:
                    log.exception("Sync error for %s: %s", acct["label"], exc)
            try:
                await asyncio.wait_for(wake_event.wait(), timeout=cfg.get("poll_seconds", 3))
                wake_event.clear()
            except asyncio.TimeoutError:
                pass

async def main() -> None:
    cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    server = uvicorn.Server(uvicorn.Config(app, host=cfg.get("webhook_host", "127.0.0.1"), port=int(cfg.get("webhook_port", 8787)), log_level="warning"))
    await asyncio.gather(poll_loop(cfg), server.serve())

if __name__ == "__main__":
    asyncio.run(main())