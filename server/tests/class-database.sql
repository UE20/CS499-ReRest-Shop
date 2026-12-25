-- A small copy of the class version's database, with data in it.
-- The tests upgrade it and check that nothing is lost.

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin'))
);

CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL CHECK (price > 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  image TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  includes TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'shipped')),
  shipping NUMERIC(10, 2),
  tax NUMERIC(10, 2),
  ship_name TEXT,
  ship_street TEXT,
  ship_apt TEXT,
  ship_city TEXT,
  ship_state CHAR(2) CHECK (ship_state ~ '^[A-Z]{2}$'), -- 2 capital letters, like IN
  ship_zip CHAR(5) CHECK (ship_zip ~ '^[0-9]{5}$'), -- 5 digits, like 47722
  ship_country TEXT DEFAULT 'United States'
);

CREATE TABLE order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price_at_purchase NUMERIC(10, 2) NOT NULL
);

INSERT INTO users (id, name, email, password_hash, role) VALUES (1, 'Old Customer', 'old@example.com', 'x', 'customer');
INSERT INTO products (id, name, category, price, stock) VALUES (1, 'Old Kit', 'Hygiene kits', 18.99, 24), (2, 'Old Pouch', 'Travel bags', 0.29, 3);
INSERT INTO orders (id, user_id, status, shipping, tax, ship_name, ship_state, ship_zip)
  VALUES (1042, 1, 'paid', 4, 1.26, 'Old Customer', 'IN', '47722'), (1041, 1, 'pending', NULL, NULL, NULL, NULL, NULL);
INSERT INTO order_items (order_id, product_id, name, quantity, price_at_purchase) VALUES (1042, 1, 'Old Kit', 2, 18.99);
SELECT setval('users_id_seq', 1), setval('products_id_seq', 2), setval('orders_id_seq', 1042);
