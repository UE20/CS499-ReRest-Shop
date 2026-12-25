-- Payments with Stripe. Existing orders stay as they are.

ALTER TABLE orders DROP CONSTRAINT orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check
  CHECK (status IN ('pending', 'paid', 'packed', 'shipped', 'delivered', 'refunded', 'canceled'));

ALTER TABLE orders
  ADD COLUMN total_cents INTEGER CHECK (total_cents >= 0),
  -- The browser makes one key per checkout, so a double click gives the same order and not two.
  ADD COLUMN checkout_key TEXT,
  ADD COLUMN stripe_session_id TEXT UNIQUE,
  ADD COLUMN stripe_payment_id TEXT UNIQUE,
  ADD COLUMN stripe_url TEXT,
  -- A pending order holds its items: they are already taken out of products.stock.
  ADD COLUMN stock_held BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN hold_expires_at TIMESTAMPTZ,
  -- Why a pending order was closed without a payment.
  ADD COLUMN close_reason TEXT CHECK (close_reason IN ('canceled', 'expired', 'failed')),
  ADD COLUMN card_declined_at TIMESTAMPTZ,
  ADD COLUMN paid_at TIMESTAMPTZ,
  ADD COLUMN refunded_cents INTEGER NOT NULL DEFAULT 0 CHECK (refunded_cents >= 0),
  ADD COLUMN refunded_at TIMESTAMPTZ,
  -- A note for the admin when something needs a person to look at it.
  ADD COLUMN problem TEXT,
  ADD CONSTRAINT orders_checkout_key UNIQUE (user_id, checkout_key);

CREATE INDEX orders_held_idx ON orders (hold_expires_at) WHERE stock_held;

-- Fill in the total of the orders that were already paid.
UPDATE orders o
SET total_cents = o.shipping_cents + o.tax_cents
  + (SELECT COALESCE(SUM(i.price_cents * i.quantity), 0) FROM order_items i WHERE i.order_id = o.id)
WHERE o.shipping_cents IS NOT NULL AND o.tax_cents IS NOT NULL;

-- Every Stripe message we have handled, so the same message sent twice does nothing the second time.
CREATE TABLE stripe_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
