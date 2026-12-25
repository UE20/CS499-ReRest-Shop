// Sets up the database: makes the tables, adds the products and (only on this computer) demo data.
// Nothing in this file deletes data. db.js decides which database it is.

import fs from 'fs';
import bcrypt from 'bcryptjs';
import settings from '../settings.js';
import pool, { inTransaction } from '../db.js';
import { requireLocalDatabase } from '../local-only.js';
import { demoUsers } from '../../shared/demo-users.js';

const MIGRATIONS_FOLDER = import.meta.dirname + '/migrations/';

// The numbered files, in order.
function migrationFiles() {
  return fs.readdirSync(MIGRATIONS_FOLDER).filter((name) => name.endsWith('.sql')).sort();
}

// The files this database has not seen yet. The server checks this when it starts.
export async function missingMigrations() {
  const done = await pool.query('SELECT name FROM migrations');
  return migrationFiles().filter((name) => !done.rows.some((row) => row.name === name));
}

// Runs every numbered file in "migrations" that this database has not seen yet, in order.
// To change the tables later, add a new file with the next number. Never edit an old one.
export async function migrate() {
  const newFiles = [];

  await inTransaction(async (client) => {
    // Only one migration can run at a time. The lock opens by itself at the end.
    await client.query('SELECT pg_advisory_xact_lock(4990001)');
    await client.query(
      'CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY, ran_at TIMESTAMPTZ NOT NULL DEFAULT NOW())',
    );
    const done = await client.query('SELECT name FROM migrations');
    const doneNames = done.rows.map((row) => row.name);

    for (const name of migrationFiles()) {
      if (!doneNames.includes(name)) {
        await client.query(fs.readFileSync(MIGRATIONS_FOLDER + name, 'utf8'));
        await client.query('INSERT INTO migrations (name) VALUES ($1)', [name]);
        newFiles.push(name);
      }
    }
  });
  return newFiles;
}

// Adds the starting products, but only if there are no products yet,
// so running it again never changes a price or a stock number.
export async function seedProducts() {
  return inTransaction(async (client) => {
    await client.query('LOCK TABLE products IN SHARE ROW EXCLUSIVE MODE'); // two runs at once cannot both add them
    const result = await client.query('SELECT COUNT(*)::INTEGER AS count FROM products');
    if (result.rows[0].count > 0) {
      return false;
    }
    await client.query(fs.readFileSync(import.meta.dirname + '/seed-products.sql', 'utf8'));
    return true;
  });
}

// Adds the demo accounts, the demo orders and one test code. Refuses to run on Neon.
export async function addDemoData() {
  requireLocalDatabase(settings.databaseUrl, 'Demo data');

  await inTransaction(async (client) => {
    for (const user of demoUsers) {
      await client.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4) ON CONFLICT (email) WHERE rerest_user_id IS NULL DO NOTHING`,
        [user.name, user.email, await bcrypt.hash(user.password, 10), user.role],
      );
    }

    // One code to try at checkout: 10% off, as often as you like.
    await client.query(
      `INSERT INTO discount_codes (code, kind, value, once_per_customer) VALUES ('TEST10', 'percent', 10, FALSE)
       ON CONFLICT (code) DO NOTHING`,
    );

    // ON CONFLICT DO NOTHING: orders that are already there stay as they are.
    const added = await client.query(
      `INSERT INTO orders (id, user_id, created_at, status, shipping_cents, tax_cents,
                           ship_name, ship_street, ship_apt, ship_city, ship_state, ship_zip)
       SELECT demo.id, u.id, demo.created_at::TIMESTAMPTZ, demo.status, demo.shipping, 0,
              'Demo Customer', '1800 Lincoln Ave', demo.apt, 'Evansville', 'IN', '47722'
       FROM (VALUES (1031, '2026-10-24 12:00', 'shipped', 400, NULL),
                    (1042, '2026-11-01 15:00', 'paid', 400, 'Apt 2')) AS demo (id, created_at, status, shipping, apt)
       JOIN users u ON u.email = 'customer@example.com'
       ON CONFLICT (id) DO NOTHING
       RETURNING id`,
    );
    for (const order of added.rows) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, name, quantity, price_cents)
         SELECT $1, id, name, 1, price_cents FROM products WHERE id = $2`,
        [order.id, order.id === 1031 ? 4 : 1],
      );
      await client.query(
        `UPDATE orders SET total_cents = shipping_cents + tax_cents
           + (SELECT SUM(price_cents * quantity) FROM order_items WHERE order_id = $1)
         WHERE id = $1`,
        [order.id],
      );
    }
    await client.query(`SELECT setval('orders_id_seq', GREATEST((SELECT MAX(id) FROM orders), (SELECT last_value FROM orders_id_seq)))`);
  });
}

// Makes an existing account an admin. Used once for the first admin.
export async function makeAdmin(email) {
  return inTransaction(async (client) => {
    const result = await client.query(`UPDATE users SET role = 'admin' WHERE email = $1 AND rerest_user_id IS NULL RETURNING id`, [
      String(email || '').trim().toLowerCase(),
    ]);
    return result.rows.length === 1;
  });
}
