-- The four tables from the class project.
-- IF NOT EXISTS: a database that already has them keeps its tables and its data.

-- One row per account. role is 'customer' or 'admin'.
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin'))
);

-- The products in the shop. includes is the list of items inside a kit.
CREATE TABLE IF NOT EXISTS products (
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

-- One row per order. The delivery address has one column per part. ship_apt is optional.
CREATE TABLE IF NOT EXISTS orders (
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

-- The items in each order. The name and price are saved here,
-- so old orders stay the same if a product is edited later.
CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price_at_purchase NUMERIC(10, 2) NOT NULL
);
