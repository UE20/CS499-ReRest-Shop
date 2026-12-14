-- Makes the four tables for ReRest Shop (from my Milestone 1 plan).
-- Running it again drops the old tables first, so it always starts clean.

DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS users;

-- One row per account. role is 'customer' or 'admin'.
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin'))
);

-- The products in the shop. includes is the list of items inside a kit.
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

-- One row per order. shipping, tax and the ship_ columns are empty (NULL) until it is paid.
-- The delivery address has one column per part. ship_apt is optional.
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

-- The items in each order. name and price_at_purchase are saved here,
-- so old orders stay the same if a product is edited or deleted later.
CREATE TABLE order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price_at_purchase NUMERIC(10, 2) NOT NULL
);
