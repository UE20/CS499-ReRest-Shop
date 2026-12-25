-- Discount codes. They are not shown anywhere in the shop, a customer has to know the code.
CREATE TABLE discount_codes (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE CHECK (code = UPPER(code)),
  kind TEXT NOT NULL CHECK (kind IN ('percent', 'amount')),
  value INTEGER NOT NULL CHECK (value > 0), -- percent: 10 is 10%. amount: cents, 500 is $5.00
  min_spend_cents INTEGER NOT NULL DEFAULT 0 CHECK (min_spend_cents >= 0),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  max_uses INTEGER CHECK (max_uses > 0), -- empty = no limit
  once_per_customer BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (kind <> 'percent' OR value <= 100),
  CHECK (ends_at > starts_at)
);

-- Each order keeps the code and the saved amount, so old orders never change.
-- How often a code was used is counted from the orders. A canceled order does not count,
-- so it gives the use back without any extra work.
ALTER TABLE orders
  ADD COLUMN discount_code_id INTEGER REFERENCES discount_codes(id),
  ADD COLUMN discount_code TEXT,
  ADD COLUMN discount_cents INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents >= 0);
CREATE INDEX orders_discount_idx ON orders (discount_code_id) WHERE discount_code_id IS NOT NULL;
