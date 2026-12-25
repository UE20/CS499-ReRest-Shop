// Every test file gets its own new database on this computer, and it is deleted at the end.
// It never touches the shop's own database, and it refuses Neon.
//
// Test files must get everything that uses the database from here or with "await import(...)".
// A normal import of db.js would connect too early, to the shop's own database. The check below catches that.

import crypto from 'crypto';
import { after } from 'node:test';
import dotenv from 'dotenv';
import pg from 'pg';
import { requireLocalDatabase } from '../local-only.js';

dotenv.config({ path: import.meta.dirname + '/../.env', quiet: true });

const startUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
requireLocalDatabase(startUrl, 'npm test');

// The same login, but another database name.
function withDatabase(name) {
  const url = new URL(startUrl);
  url.pathname = '/' + name;
  return url.toString();
}

async function runOnServer(sql) {
  const client = new pg.Client({ connectionString: withDatabase('postgres') });
  await client.connect();
  await client.query(sql);
  await client.end();
}

const testDatabase = 'shop_test_' + crypto.randomBytes(6).toString('hex');
await runOnServer('CREATE DATABASE ' + testDatabase + ' TEMPLATE template0');

// The app reads DATABASE_URL when it is imported, so set it before the imports below.
process.env.DATABASE_URL = withDatabase(testDatabase);
export const { default: pool, databaseOptions } = await import('../db.js');

const connected = await pool.query('SELECT current_database() AS name');
if (connected.rows[0].name !== testDatabase) {
  await pool.end();
  await runOnServer('DROP DATABASE ' + testDatabase);
  throw new Error('Stopped: this test is not connected to its own test database. Import db.js only through helpers.js.');
}

export const { readSettings } = await import('../settings.js');
export const database = await import('../sql/database.js');

after(async () => {
  await pool.end();
  await runOnServer('DROP DATABASE ' + testDatabase + ' WITH (FORCE)');
});
