// The database: upgrades keep all data, seeds are safe to run again, and Neon gets SSL.

import fs from 'fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { pool, database, databaseOptions, readSettings } from './helpers.js';

const count = async (table) => (await pool.query('SELECT COUNT(*)::INTEGER AS n FROM ' + table)).rows[0].n;

test('a database from the class version is upgraded and keeps everything', async () => {
  await pool.query(fs.readFileSync(import.meta.dirname + '/class-database.sql', 'utf8'));
  const files = await database.migrate();
  assert.ok(files.length >= 2);

  const products = await pool.query('SELECT name, price_cents, stock FROM products ORDER BY id');
  assert.deepEqual(products.rows, [
    { name: 'Old Kit', price_cents: 1899, stock: 24 },
    { name: 'Old Pouch', price_cents: 29, stock: 3 },
  ]);
  const order = await pool.query('SELECT shipping_cents, tax_cents, status FROM orders WHERE id = 1042');
  assert.deepEqual(order.rows[0], { shipping_cents: 400, tax_cents: 126, status: 'paid' });
  const item = await pool.query('SELECT price_cents, quantity FROM order_items');
  assert.deepEqual(item.rows, [{ price_cents: 1899, quantity: 2 }]);
  assert.equal(await count('users'), 1);
  assert.equal(await count('orders'), 2);
});

test('running the migrations again changes nothing', async () => {
  assert.deepEqual(await database.migrate(), []);
  assert.equal(await count('products'), 2);
});

test('the product seed does nothing when there are products', async () => {
  assert.equal(await database.seedProducts(), false);
  assert.equal(await count('products'), 2);
});

test('demo data can be added twice without copies', async () => {
  await database.addDemoData();
  const before = [await count('users'), await count('orders'), await count('order_items')];
  await database.addDemoData();
  assert.deepEqual([await count('users'), await count('orders'), await count('order_items')], before);
});

test('a second product seed on an empty table adds the 8 products once', async () => {
  await pool.query('CREATE TABLE keep AS SELECT 1'); // only to show other tables are not touched
  await pool.query('UPDATE order_items SET product_id = NULL');
  await pool.query('DELETE FROM products');
  const added = await Promise.all([database.seedProducts(), database.seedProducts()]);
  assert.deepEqual(added.sort(), [false, true]);
  assert.equal(await count('products'), 8);
});

test('the database refuses wrong amounts', async () => {
  await assert.rejects(pool.query('UPDATE products SET stock = -1 WHERE id = 1'), /check constraint/);
  await assert.rejects(pool.query('UPDATE products SET price_cents = 0 WHERE id = 1'), /check constraint/);
  await assert.rejects(pool.query('UPDATE orders SET tax_cents = -5'), /check constraint/);
});

test('no migration deletes data', () => {
  const folder = import.meta.dirname + '/../sql/migrations/';
  for (const name of fs.readdirSync(folder)) {
    const sql = fs.readFileSync(folder + name, 'utf8').replace(/--.*$/gm, '');
    assert.doesNotMatch(sql, /\b(DROP\s+(TABLE|COLUMN|DATABASE|SCHEMA)|TRUNCATE|DELETE\s+FROM)\b/i, name);
  }
});

test('Neon always gets a checked SSL connection, a local database does not need one', () => {
  const neon = new pg.Client(databaseOptions('postgresql://me:p%40ss@ep-x.neon.tech/shop?sslmode=require&channel_binding=require'));
  assert.deepEqual(neon.ssl, { rejectUnauthorized: true });
  assert.equal(neon.host, 'ep-x.neon.tech');
  assert.equal(neon.password, 'p@ss');
  // Even an address that asks for no SSL gets it.
  assert.ok(new pg.Client(databaseOptions('postgresql://me:pw@ep-x.neon.tech/shop?sslmode=disable')).ssl);
  assert.equal(new pg.Client(databaseOptions('postgresql://me:pw@localhost/shop')).ssl, false);
});

test('SITE_URL is only an address', () => {
  assert.equal(readSettings({ SITE_URL: 'https://example.com/' }).siteUrl, 'https://example.com');
  assert.throws(() => readSettings({ SITE_URL: 'https://example.com/shop' }), /without \/shop/);
  assert.throws(() => readSettings({ SITE_URL: 'example.com' }), /SITE_URL/);
});

test('the server notices when the tables are older than the code', async () => {
  await database.migrate();
  assert.deepEqual(await database.missingMigrations(), []);
  await pool.query("DELETE FROM migrations WHERE name LIKE '007%'"); // only in this throwaway database
  assert.deepEqual(await database.missingMigrations(), ['007_hide_and_ship.sql']);
});
