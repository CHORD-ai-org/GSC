-- PAYMENT_SYSTEM_PLAN batch A: PayPal billing + metered entitlements.
-- channel reserves 'usdt' in the value domain but no USDT adapter is implemented.
CREATE TABLE IF NOT EXISTS payment_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('paypal', 'usdt')),
  kind TEXT NOT NULL CHECK (kind IN ('subscription', 'credit_pack')),
  plan_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('created', 'authorized', 'captured', 'refunded', 'canceled')),
  amount_usd_cents INTEGER NOT NULL,
  external_order_id TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
  UNIQUE (channel, external_order_id)
);

CREATE TABLE IF NOT EXISTS payment_webhook_events (
  id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('paypal', 'usdt')),
  type TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('received', 'processed', 'failed')),
  received_at TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY (channel, id)
);

CREATE TABLE IF NOT EXISTS entitlements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'past_due', 'canceled')),
  bt_allowance_bytes DOUBLE PRECISION NOT NULL,
  ac_allowance INTEGER NOT NULL,
  period_start TIMESTAMP WITH TIME ZONE NOT NULL,
  period_end TIMESTAMP WITH TIME ZONE NOT NULL,
  external_sub_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE IF NOT EXISTS usage_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('bt', 'ac')),
  amount INTEGER NOT NULL,
  provider TEXT,
  model TEXT,
  request_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_usage_ledger_user_kind ON usage_ledger (user_id, kind, created_at);

CREATE TABLE IF NOT EXISTS provider_prices (
  version TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  in_miss_micro_usd INTEGER NOT NULL,
  out_micro_usd INTEGER NOT NULL,
  cache_micro_usd INTEGER NOT NULL,
  effective_from TIMESTAMP WITH TIME ZONE NOT NULL,
  PRIMARY KEY (version, provider, model)
);
