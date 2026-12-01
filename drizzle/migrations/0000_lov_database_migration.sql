ALTER TYPE public.command_kind ADD VALUE IF NOT EXISTS 'open_trade';
ALTER TYPE public.command_kind ADD VALUE IF NOT EXISTS 'modify_trade';
ALTER TYPE public.command_kind ADD VALUE IF NOT EXISTS 'close_trade';
ALTER TYPE public.command_kind ADD VALUE IF NOT EXISTS 'close_all_trades';

ALTER TABLE public.trading_accounts
  ADD COLUMN IF NOT EXISTS vps_endpoint_url TEXT;