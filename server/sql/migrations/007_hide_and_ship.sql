-- Hide a product instead of deleting it. Hidden products are not in the shop, but nothing is lost.
ALTER TABLE products ADD COLUMN is_hidden BOOLEAN NOT NULL DEFAULT FALSE;

-- Sending an order. The two email columns say when an email was sent, so nobody gets it twice.
ALTER TABLE orders
  ADD COLUMN carrier TEXT,
  ADD COLUMN tracking_number TEXT,
  ADD COLUMN packed_at TIMESTAMPTZ,
  ADD COLUMN shipped_at TIMESTAMPTZ,
  ADD COLUMN delivered_at TIMESTAMPTZ,
  ADD COLUMN order_email_at TIMESTAMPTZ,
  ADD COLUMN shipped_email_at TIMESTAMPTZ;
