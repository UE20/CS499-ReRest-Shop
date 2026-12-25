// API tests for ReRest Shop. Run them with "npm test".
// "npm test" runs db:setup first, so every run starts from the seed data.
// supertest sends requests straight to the app, so the server does not need to be running.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import pool from '../db.js';
import { requireLocalDatabase } from '../local-only.js';

// Stop here if this is not a database on this computer.
requireLocalDatabase(process.env.DATABASE_URL, 'npm test');

// Close the database connections at the end, or the test run would not finish.
after(async () => {
  await pool.end();
});

test('GET /api/products returns 200 and a list of products', async () => {
  const res = await request(app).get('/api/products');

  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body));
  assert.ok(res.body.length > 0);
  assert.ok(res.body[0].name);
});

test('GET /api/products/99999 returns 404', async () => {
  const res = await request(app).get('/api/products/99999');

  assert.equal(res.status, 404);
  assert.equal(res.body.message, 'Product not found.');
});

test('POST /api/products with a price of -5 returns 400', async () => {
  const res = await request(app).post('/api/products').send({
    name: 'Test Kit',
    category: 'Hygiene kits',
    price: -5,
    stock: 3,
  });

  assert.equal(res.status, 400);
  assert.match(res.body.message, /Price/);

  // Make sure it was not saved.
  const list = await request(app).get('/api/products');
  assert.ok(!list.body.some((product) => product.name === 'Test Kit'));
});

test('POST /api/auth/signup with a bad email returns 400', async () => {
  const res = await request(app).post('/api/auth/signup').send({
    name: 'Test User',
    email: 'not-an-email',
    password: 'test1234',
  });

  assert.equal(res.status, 400);
  assert.match(res.body.message, /valid email/);
});

test('POST /api/auth/login with the demo customer returns 200 and no password_hash', async () => {
  const res = await request(app).post('/api/auth/login').send({
    email: 'abdo@example.com',
    password: 'shop123',
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.email, 'abdo@example.com');
  assert.equal(res.body.role, 'customer');
  assert.equal(res.body.password_hash, undefined);
});

test('PUT a new price, then GET the product shows the new price', async () => {
  const before = await request(app).get('/api/products/1');
  const product = before.body;

  const put = await request(app)
    .put('/api/products/1')
    .send({ ...product, price: 21.5 });
  assert.equal(put.status, 200);

  const res = await request(app).get('/api/products/1');
  assert.equal(res.status, 200);
  assert.equal(res.body.price, 21.5);

  // Put the old price back so the shop data stays the same.
  await request(app).put('/api/products/1').send(product);
});
