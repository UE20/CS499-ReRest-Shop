// Every test file gets its own new database on this computer, and it is deleted at the end.
// It never touches the shop's own database, and it refuses Neon.
//
// Test files must get everything that uses the database from here or with "await import(...)".
// A normal import of db.js would connect too early, to the shop's own database. The check below catches that.

import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { after } from 'node:test';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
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
process.env.SITE_URL = process.env.TEST_SITE_URL || 'http://shop.test'; // the browser tests need a real address
// Photos from the tests go to a throwaway folder too, and never to Cloudinary.
process.env.UPLOADS_FOLDER = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-test-photos-'));
process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_SECRET = '';
process.env.RESEND_API_KEY = ''; // and no real emails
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
  fs.rmSync(process.env.UPLOADS_FOLDER, { recursive: true, force: true });
  await pool.end();
  await runOnServer('DROP DATABASE ' + testDatabase + ' WITH (FORCE)');
});

// A visitor of the shop: keeps cookies and says it comes from the shop, like a browser does.
export function visitor(app) {
  return request.agent(app).set('Origin', process.env.SITE_URL);
}

// Every test account has this password.
const passwordHash = bcrypt.hashSync('travel123', 10);

// A visitor who is signed in with a new account. role is 'customer' or 'admin'.
// The account goes straight into the test database, because the shop only allows a few sign-ups per hour.
export async function signedIn(app, role = 'customer') {
  const email = role + '-' + crypto.randomBytes(6).toString('hex') + '@example.com';
  const added = await pool.query(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
    ['Test Person', email, passwordHash, role],
  );
  const user = added.rows[0];

  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await pool.query(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, NOW() + INTERVAL '1 day')`, [
    tokenHash,
    user.id,
  ]);

  const agent = visitor(app);
  agent.jar.setCookie('shop_session=' + token + '; path=/shop', '127.0.0.1');
  agent.user = user;
  return agent;
}

export const testAddress = { name: 'Test Buyer', street: '1 Main St', apt: '', city: 'Town', state: 'IN', zip: '47722' };

export const newKey = () => crypto.randomBytes(16).toString('hex');

// Clicks "Pay" for this bag. items is [[productId, quantity], ...]
export function clickPay(agent, items, changes = {}) {
  return agent.post('/shop/api/checkout').send({
    items: items.map(([productId, quantity]) => ({ productId, quantity })),
    address: testAddress,
    checkoutKey: newKey(),
    ...changes,
  });
}
