# Prime Chopper — Python 3.12 Windows VPS MT5 Bridge

Connects one or more MetaTrader 5 accounts on a Windows VPS to Prime Chopper (`https://algo-connect-prime.lovable.app`) using Python 3.12 and the official `MetaTrader5` package.

## Setup on Windows VPS

1. Install **Python 3.12** (64-bit) and **MetaTrader 5** on your Windows VPS.
2. In Prime Chopper → **Accounts**, add each MT5 account and issue an API key.
3. Copy `config.example.json` to `config.json` and fill in your MT5 `login`, `password`, `server`, `terminal_path`, and `api_key` for each account.
4. Install dependencies and run:
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   python bridge.py
   ```
5. Optional instant-push VPS API endpoint: place `127.0.0.1:8787` behind HTTPS (Caddy, Nginx, or Cloudflare Tunnel) and save the HTTPS URL in Prime Chopper → **Accounts** → *VPS API endpoint*.