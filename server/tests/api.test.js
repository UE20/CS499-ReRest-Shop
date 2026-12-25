// API tests for ReRest Shop. Run them with "npm test".
// supertest sends requests straight to the app, so the server does not need to be running.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { database } from './helpers.js';

const { default: app } = await import('../app.js');
await database.migrate();
await database.seedProducts();
await database.addDemoData();

const API = '/shop/api';

test('GET /api/products returns 200 and a list of products', async () => {
  const res = await request(app).get(API + '/products');

  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body));
  assert.ok(res.body.length > 0);
  assert.ok(res.body[0].name);
});

test('GET /api/products/99999 returns 404', async () => {
  const res = await request(app).get(API + '/products/99999');

  assert.equal(res.status, 404);
  assert.equal(res.body.message, 'Product not found.');
});

test('POST /api/products with a price of -5 returns 400', async () => {
  const res = await request(app).post(API + '/products').send({
    name: 'Test Kit',
    category: 'Hygiene kits',
    priceCents: -500,
    stock: 3,
  });

  assert.equal(res.status, 400);
  assert.match(res.body.message, /Price/);

  // Make sure it was not saved.
  const list = await request(app).get(API + '/products');
  assert.ok(!list.body.some((product) => product.name === 'Test Kit'));
});

test('POST /api/auth/signup with a bad email returns 400', async () => {
  const res = await request(app).post(API + '/auth/signup').send({
    name: 'Test User',
    email: 'not-an-email',
    password: 'test1234',
  });

  assert.equal(res.status, 400);
  assert.match(res.body.message, /valid email/);
});

test('POST /api/auth/login with the demo customer returns 200 and no password_hash', async () => {
  const res = await request(app).post(API + '/auth/login').send({
    email: 'customer@example.com',
    password: 'shop12345',
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.email, 'customer@example.com');
  assert.equal(res.body.role, 'customer');
  assert.equal(res.body.password_hash, undefined);
});

test('PUT a new price, then GET the product shows the new price', async () => {
  const before = await request(app).get(API + '/products/1');
  const product = before.body;

  const put = await request(app)
    .put(API + '/products/1')
    .send({ ...product, priceCents: 2150 });
  assert.equal(put.status, 200);

  const res = await request(app).get(API + '/products/1');
  assert.equal(res.status, 200);
  assert.equal(res.body.priceCents, 2150);

  // Put the old price back so the shop data stays the same.
  await request(app).put(API + '/products/1').send(product);
});

test('many buyers of the same two products at once all get a real answer', async () => {
  // This used to fail: the products were locked in a different order each time.
  const address = { name: 'Test Buyer', street: '1 Main St', city: 'Town', state: 'IN', zip: '47722' };
  const bags = Array.from({ length: 24 }, (_, i) => (i % 2 === 0 ? [4, 5] : [5, 4]));
  const answers = await Promise.all(
    bags.map((ids) =>
      request(app).post(API + '/orders').send({ userId: 1, address, items: ids.map((id) => ({ productId: id, quantity: 1 })) }),
    ),
  );
  assert.deepEqual([...new Set(answers.map((res) => res.status))], [201]);
  const pouch = await request(app).get(API + '/products/4');
  assert.equal(pouch.body.stock, 30 - 24);
});
