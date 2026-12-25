-- Money becomes whole cents: 18.00 is now 1800. The amounts stay the same.
-- Also adds indexes, so finding the orders of one customer stays fast.

ALTER TABLE products ALTER COLUMN price TYPE INTEGER USING ROUND(price * 100)::INTEGER;
ALTER TABLE products RENAME COLUMN price TO price_cents;

ALTER TABLE orders ALTER COLUMN shipping TYPE INTEGER USING ROUND(shipping * 100)::INTEGER;
ALTER TABLE orders RENAME COLUMN shipping TO shipping_cents;
ALTER TABLE orders ALTER COLUMN tax TYPE INTEGER USING ROUND(tax * 100)::INTEGER;
ALTER TABLE orders RENAME COLUMN tax TO tax_cents;
ALTER TABLE orders ADD CONSTRAINT orders_amounts_check CHECK (shipping_cents >= 0 AND tax_cents >= 0);

ALTER TABLE order_items ALTER COLUMN price_at_purchase TYPE INTEGER USING ROUND(price_at_purchase * 100)::INTEGER;
ALTER TABLE order_items RENAME COLUMN price_at_purchase TO price_cents;
ALTER TABLE order_items ADD CONSTRAINT order_items_price_check CHECK (price_cents >= 0);

CREATE INDEX orders_user_idx ON orders (user_id, created_at DESC);
CREATE INDEX order_items_order_idx ON order_items (order_id);
CREATE INDEX order_items_product_idx ON order_items (product_id);

-- New orders start at RR-1001 (or after the last order, if there are more already).
SELECT setval('orders_id_seq', GREATEST(1000, (SELECT last_value FROM orders_id_seq)));
