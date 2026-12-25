// The shop's API: products, input checks and the admin's order status. Run all tests with "npm test".
// supertest sends requests straight to the app, so the server does not need to be running.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { database, pool, visitor, signedIn } from './helpers.js';

const { createApp } = await import('../app.js');
const app = createApp(null); // no Stripe keys
await database.migrate();
await database.seedProducts();

const API = '/shop/api';
const guest = visitor(app);
const admin = await signedIn(app, 'admin');
const buyer = await signedIn(app);
const kit = { name: 'Test Kit', category: 'Hygiene kits', priceCents: 1200, stockChange: 3, isHidden: false };

test('everyone can see the products, with prices in cents', async () => {
  const list = await guest.get(API + '/products');
  assert.equal(list.status, 200);
  assert.equal(list.body.length, 8);
  assert.equal(list.body[0].priceCents, 1800);

  const missing = await guest.get(API + '/products/99999');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.message, 'Product not found.');
});

test('an admin adds and edits a product', async () => {
  const added = await admin.post(API + '/admin/products').send({ ...kit, includes: ['1 pouch', ' '] });
  assert.equal(added.status, 201);
  assert.deepEqual([added.body.includes, added.body.stock, added.body.photos], [['1 pouch'], 3, []]);

  const path = API + '/admin/products/' + added.body.id;
  assert.equal((await admin.put(path).send({ ...kit, priceCents: 2150, stockChange: 0 })).body.priceCents, 2150);
  assert.equal((await guest.get(API + '/products/' + added.body.id)).body.priceCents, 2150);
  assert.equal((await admin.put(API + '/admin/products/99999').send(kit)).status, 404);
  assert.equal((await admin.delete(path)).status, 404); // there is no way to delete a product
  await admin.patch(path).send({ isHidden: true });
});

test('a hidden product is not in the shop and cannot be bought, but nothing is lost', async () => {
  const id = (await admin.post(API + '/admin/products').send(kit)).body.id;
  const path = API + '/admin/products/' + id;
  assert.equal((await admin.patch(path).send({ isHidden: true })).body.isHidden, true);
  assert.equal((await guest.get(API + '/products/' + id)).status, 404);
  assert.equal((await guest.get(API + '/products')).body.some((product) => product.id === id), false);
  assert.equal((await admin.get(path)).body.name, 'Test Kit');
  assert.equal((await admin.get(API + '/admin/products')).body.some((product) => product.id === id), true);
  const apply = await buyer.post(API + '/checkout/discount').send({ discountCode: 'X', items: [{ productId: id, quantity: 1 }] });
  assert.equal(apply.status, 409); // the same check as the Pay button

  assert.equal((await admin.patch(path).send({ isHidden: 'x' })).status, 400);
  assert.equal((await admin.patch(API + '/admin/products/99999').send({ isHidden: true })).status, 404);
  await admin.patch(path).send({ isHidden: false });
  assert.equal((await guest.get(API + '/products/' + id)).status, 200);
  await admin.patch(path).send({ isHidden: true });
});

test('a stock edit never brings back an item that was just sold', async () => {
  const id = (await admin.post(API + '/admin/products').send({ ...kit, isHidden: true })).body.id;
  const path = API + '/admin/products/' + id;
  // The admin opens the form (stock 3) and types 8, which is +5. Meanwhile two are sold.
  await pool.query('UPDATE products SET stock = stock - 2 WHERE id = $1', [id]);
  assert.equal((await admin.put(path).send({ ...kit, isHidden: true, stockChange: 5 })).body.stock, 6); // 3 - 2 + 5
  const tooMuch = await admin.put(path).send({ ...kit, isHidden: true, stockChange: -7 });
  assert.equal(tooMuch.status, 409);
  assert.match(tooMuch.body.message, /There are 6 left/);
});

test('a product with wrong values is refused and not saved', async () => {
  const wrong = [
    { priceCents: -500 },
    { priceCents: 0 },
    { priceCents: 12.5 },
    { priceCents: '1200' },
    { priceCents: undefined },
    { stockChange: -1 },
    { stockChange: 1.5 },
    { stockChange: '3' },
    { stockChange: 10001 },
    { isHidden: 'no' },
    { category: 'Cars' },
    { name: 'x' },
    { name: 'x'.repeat(81) },
    { description: 'x'.repeat(2001) },
    { includes: 'not a list' },
    { includes: [5] },
  ];
  for (const change of wrong) {
    const res = await admin.post(API + '/admin/products').send({ ...kit, ...change });
    assert.equal(res.status, 400, JSON.stringify(change).slice(0, 60));
    assert.ok(res.body.message.length > 5);
  }
  assert.equal((await guest.get(API + '/products')).body.length, 8);
});

test('strange requests get a clear answer, never a server error', async () => {
  const cases = [
    [guest.get(API + '/products/99999999999'), 404],
    [guest.get(API + '/products/1e3'), 404],
    [guest.get(API + '/products/-1'), 404],
    [guest.get(API + '/products/%E0%A4%A'), 400],
    [guest.get(API + '/nothing-here'), 404],
    [buyer.get(API + '/orders/99999999999'), 404],
    [guest.post(API + '/auth/login').set('Content-Type', 'application/json').send('{broken'), 400],
    [guest.post(API + '/auth/login').send({ email: 'a'.repeat(60000) }), 413],
    [guest.post(API + '/auth/login').send([1, 2]), 400],
    [guest.post(API + '/auth/login').send({ email: { a: 1 }, password: ['x'] }), 400],
    [guest.post(API + '/auth/login'), 400],
    [guest.post(API + '/auth/signup').send({ name: 'Ab\u0000', email: 'zero@example.com', password: 'travel123' }), 201],
  ];
  for (const [call, status] of cases) {
    const res = await call;
    assert.equal(res.status, status, res.req.method + ' ' + res.req.path.slice(0, 60));
    assert.equal(/ at |node_modules|SELECT|error:/.test(res.text), false, 'no details for the visitor');
  }
});
