-- CREDITS_PLAN §9.1: independent AC credit pack ledger.
-- A pack is money the user BOUGHT (not a subscription grant): it does not reset
-- with a billing period. Idempotency is anchored to the payment order, so a
-- duplicated PayPal webhook can never credit the same purchase twice.
CREATE TABLE IF NOT EXISTS credit_packs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- The PayPal order this pack came from. One order = one grant, forever.
  order_id TEXT NOT NULL UNIQUE REFERENCES payment_orders(id) ON DELETE RESTRICT,
  granted_ac INTEGER NOT NULL CHECK (granted_ac > 0),
  used_ac INTEGER NOT NULL DEFAULT 0 CHECK (used_ac >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'exhausted', 'void')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS credit_packs_user_status ON credit_packs(user_id, status);
