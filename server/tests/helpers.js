// Every test file gets its own new database on this computer, and it is deleted at the end.
// It never touches the shop's own database, and it refuses Neon.
//
// Test files must get everything that uses the database from here or with "await import(...)".
// A normal import of db.js would connect too early, to the shop's own database. The check below catches that.

import crypto from 'crypto';
import { after } from 'node:test';
import dotenv from 'dotenv';
import pg from 'pg';
import request from 'supertest';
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
process.env.SITE_URL = 'http://shop.test';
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

// A visitor of the shop: keeps cookies and says it comes from the shop, like a browser does.
export function visitor(app) {
  return request.agent(app).set('Origin', process.env.SITE_URL);
}

// A visitor who is signed in with a new account. role is 'customer' or 'admin'.
export async function signedIn(app, role = 'customer') {
  const agent = visitor(app);
  const email = role + '-' + crypto.randomBytes(6).toString('hex') + '@example.com';
  const res = await agent.post('/shop/api/auth/signup').send({ name: 'Test Person', email: email, password: 'travel123' });
  if (res.status !== 201) {
    throw new Error('Could not make a test account: ' + res.body.message);
  }
  if (role === 'admin') {
    await database.makeAdmin(email);
  }
  agent.user = { ...res.body.user, role: role };
  return agent;
}

export const testAddress = { name: 'Test Buyer', street: '1 Main St', apt: '', city: 'Town', state: 'IN', zip: '47722' };
