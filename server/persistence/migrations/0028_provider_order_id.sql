-- D2: store the PayPal-side order id separately from the local id used in
-- reference_id webhook matching. Capture needs the real PayPal id.
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS provider_order_id TEXT;
