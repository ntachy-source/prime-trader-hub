
-- Enums
CREATE TYPE public.app_role AS ENUM ('admin','user');
CREATE TYPE public.mt_version AS ENUM ('mt4','mt5');
CREATE TYPE public.account_type AS ENUM ('demo','live');
CREATE TYPE public.robot_state AS ENUM ('running','paused','stopped');
CREATE TYPE public.log_level AS ENUM ('debug','info','warn','error');
CREATE TYPE public.log_category AS ENUM ('robot','trade','connection','sync','heartbeat','system');
CREATE TYPE public.command_kind AS ENUM ('start','stop','pause','resume','update_settings');
CREATE TYPE public.command_status AS ENUM ('pending','delivered','ack','failed');
CREATE TYPE public.order_type AS ENUM ('buy','sell','buy_limit','sell_limit','buy_stop','sell_stop');

-- Utility function
CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  display_name text,
  suspended boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- User roles
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE POLICY "read own profile" ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "read own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- New user trigger: create profile + default 'user' role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email,'@',1)));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Trading accounts
CREATE TABLE public.trading_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL,
  mt_version public.mt_version NOT NULL,
  broker text NOT NULL,
  server text NOT NULL,
  account_number text NOT NULL,
  account_type public.account_type NOT NULL DEFAULT 'demo',
  currency text NOT NULL DEFAULT 'USD',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ta_user_idx ON public.trading_accounts(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trading_accounts TO authenticated;
GRANT ALL ON public.trading_accounts TO service_role;
ALTER TABLE public.trading_accounts ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER ta_set_updated BEFORE UPDATE ON public.trading_accounts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "ta owner all" ON public.trading_accounts FOR ALL TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));

-- Helper: does the caller own this trading account?
CREATE OR REPLACE FUNCTION public.owns_account(_account_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.trading_accounts WHERE id = _account_id AND user_id = auth.uid())
      OR public.has_role(auth.uid(),'admin');
$$;

-- Robot settings
CREATE TABLE public.robot_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trading_account_id uuid NOT NULL UNIQUE REFERENCES public.trading_accounts(id) ON DELETE CASCADE,
  state public.robot_state NOT NULL DEFAULT 'stopped',
  risk_percent numeric(6,3) NOT NULL DEFAULT 1.0,
  lot_size numeric(10,4) NOT NULL DEFAULT 0.01,
  max_trades int NOT NULL DEFAULT 5,
  max_drawdown_percent numeric(6,3) NOT NULL DEFAULT 20.0,
  allowed_symbols text[] NOT NULL DEFAULT ARRAY['EURUSD']::text[],
  trading_hours jsonb NOT NULL DEFAULT '{"start":"00:00","end":"23:59","days":[1,2,3,4,5]}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.robot_settings TO authenticated;
GRANT ALL ON public.robot_settings TO service_role;
ALTER TABLE public.robot_settings ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER rs_set_updated BEFORE UPDATE ON public.robot_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE POLICY "rs owner all" ON public.robot_settings FOR ALL TO authenticated
  USING (public.owns_account(trading_account_id)) WITH CHECK (public.owns_account(trading_account_id));

-- Account snapshots (append-only stream)
CREATE TABLE public.account_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trading_account_id uuid NOT NULL REFERENCES public.trading_accounts(id) ON DELETE CASCADE,
  balance numeric(18,4) NOT NULL DEFAULT 0,
  equity numeric(18,4) NOT NULL DEFAULT 0,
  margin numeric(18,4) NOT NULL DEFAULT 0,
  free_margin numeric(18,4) NOT NULL DEFAULT 0,
  floating_pnl numeric(18,4) NOT NULL DEFAULT 0,
  today_profit numeric(18,4) NOT NULL DEFAULT 0,
  drawdown_percent numeric(8,4) NOT NULL DEFAULT 0,
  open_trades_count int NOT NULL DEFAULT 0,
  closed_trades_count int NOT NULL DEFAULT 0,
  robot_status public.robot_state NOT NULL DEFAULT 'stopped',
  connection_status boolean NOT NULL DEFAULT false,
  vps_status boolean NOT NULL DEFAULT false,
  last_sync timestamptz NOT NULL DEFAULT now(),
  snapshot_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX as_account_time ON public.account_snapshots(trading_account_id, snapshot_at DESC);
GRANT SELECT ON public.account_snapshots TO authenticated;
GRANT ALL ON public.account_snapshots TO service_role;
ALTER TABLE public.account_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "as owner read" ON public.account_snapshots FOR SELECT TO authenticated USING (public.owns_account(trading_account_id));

-- Open trades
CREATE TABLE public.open_trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trading_account_id uuid NOT NULL REFERENCES public.trading_accounts(id) ON DELETE CASCADE,
  ticket bigint NOT NULL,
  symbol text NOT NULL,
  order_type public.order_type NOT NULL,
  lot_size numeric(10,4) NOT NULL,
  entry_price numeric(18,5) NOT NULL,
  stop_loss numeric(18,5),
  take_profit numeric(18,5),
  current_profit numeric(18,4) NOT NULL DEFAULT 0,
  magic_number bigint,
  opened_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(trading_account_id, ticket)
);
GRANT SELECT ON public.open_trades TO authenticated;
GRANT ALL ON public.open_trades TO service_role;
ALTER TABLE public.open_trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ot owner read" ON public.open_trades FOR SELECT TO authenticated USING (public.owns_account(trading_account_id));

-- Closed trades
CREATE TABLE public.closed_trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trading_account_id uuid NOT NULL REFERENCES public.trading_accounts(id) ON DELETE CASCADE,
  ticket bigint NOT NULL,
  symbol text NOT NULL,
  order_type public.order_type NOT NULL,
  lot_size numeric(10,4) NOT NULL,
  entry_price numeric(18,5) NOT NULL,
  exit_price numeric(18,5) NOT NULL,
  stop_loss numeric(18,5),
  take_profit numeric(18,5),
  profit numeric(18,4) NOT NULL DEFAULT 0,
  magic_number bigint,
  opened_at timestamptz NOT NULL,
  closed_at timestamptz NOT NULL,
  duration_seconds int GENERATED ALWAYS AS (GREATEST(0, EXTRACT(EPOCH FROM (closed_at - opened_at))::int)) STORED,
  UNIQUE(trading_account_id, ticket)
);
CREATE INDEX ct_account_closed ON public.closed_trades(trading_account_id, closed_at DESC);
GRANT SELECT ON public.closed_trades TO authenticated;
GRANT ALL ON public.closed_trades TO service_role;
ALTER TABLE public.closed_trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ct owner read" ON public.closed_trades FOR SELECT TO authenticated USING (public.owns_account(trading_account_id));

-- Robot logs
CREATE TABLE public.robot_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trading_account_id uuid NOT NULL REFERENCES public.trading_accounts(id) ON DELETE CASCADE,
  level public.log_level NOT NULL DEFAULT 'info',
  category public.log_category NOT NULL DEFAULT 'system',
  message text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rl_account_time ON public.robot_logs(trading_account_id, occurred_at DESC);
GRANT SELECT ON public.robot_logs TO authenticated;
GRANT ALL ON public.robot_logs TO service_role;
ALTER TABLE public.robot_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rl owner read" ON public.robot_logs FOR SELECT TO authenticated USING (public.owns_account(trading_account_id));

-- Notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX n_user_time ON public.notifications(user_id, created_at DESC);
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "n owner read" ON public.notifications FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "n owner update" ON public.notifications FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- API keys (hashed, per trading account)
CREATE TABLE public.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trading_account_id uuid NOT NULL REFERENCES public.trading_accounts(id) ON DELETE CASCADE,
  key_hash text NOT NULL UNIQUE,
  key_prefix text NOT NULL,
  label text NOT NULL DEFAULT 'Bridge',
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ak_account ON public.api_keys(trading_account_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.api_keys TO authenticated;
GRANT ALL ON public.api_keys TO service_role;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ak owner all" ON public.api_keys FOR ALL TO authenticated
  USING (public.owns_account(trading_account_id)) WITH CHECK (public.owns_account(trading_account_id));

-- Command queue
CREATE TABLE public.command_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trading_account_id uuid NOT NULL REFERENCES public.trading_accounts(id) ON DELETE CASCADE,
  command public.command_kind NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status public.command_status NOT NULL DEFAULT 'pending',
  issued_by uuid REFERENCES auth.users(id),
  issued_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  acked_at timestamptz,
  error text
);
CREATE INDEX cq_account_status ON public.command_queue(trading_account_id, status, issued_at);
GRANT SELECT, INSERT, UPDATE ON public.command_queue TO authenticated;
GRANT ALL ON public.command_queue TO service_role;
ALTER TABLE public.command_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cq owner read" ON public.command_queue FOR SELECT TO authenticated USING (public.owns_account(trading_account_id));
CREATE POLICY "cq owner insert" ON public.command_queue FOR INSERT TO authenticated WITH CHECK (public.owns_account(trading_account_id) AND issued_by = auth.uid());

-- Bridge heartbeats
CREATE TABLE public.bridge_heartbeats (
  trading_account_id uuid PRIMARY KEY REFERENCES public.trading_accounts(id) ON DELETE CASCADE,
  last_seen timestamptz NOT NULL DEFAULT now(),
  ip inet,
  agent text,
  vps_ok boolean NOT NULL DEFAULT true,
  connection_ok boolean NOT NULL DEFAULT true
);
GRANT SELECT ON public.bridge_heartbeats TO authenticated;
GRANT ALL ON public.bridge_heartbeats TO service_role;
ALTER TABLE public.bridge_heartbeats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "hb owner read" ON public.bridge_heartbeats FOR SELECT TO authenticated USING (public.owns_account(trading_account_id));

-- Audit events
CREATE TABLE public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  target_table text,
  target_id text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.audit_events TO authenticated;
GRANT ALL ON public.audit_events TO service_role;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit admin read" ON public.audit_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- Enable realtime for key tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.account_snapshots;
ALTER PUBLICATION supabase_realtime ADD TABLE public.open_trades;
ALTER PUBLICATION supabase_realtime ADD TABLE public.closed_trades;
ALTER PUBLICATION supabase_realtime ADD TABLE public.robot_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.command_queue;
ALTER PUBLICATION supabase_realtime ADD TABLE public.bridge_heartbeats;
