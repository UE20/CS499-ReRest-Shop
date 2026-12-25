// The shop's API: products, input checks and orders. Run all tests with "npm test".
// supertest sends requests straight to the app, so the server does not need to be running.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { database, pool, visitor, signedIn, testAddress } from './helpers.js';

const { default: app } = await import('../app.js');
await database.migrate();
await database.seedProducts();

const API = '/shop/api';
const guest = visitor(app);
const admin = await signedIn(app, 'admin');
const buyer = await signedIn(app);
const kit = { name: 'Test Kit', category: 'Hygiene kits', priceCents: 1200, stock: 3 };

test('everyone can see the products, with prices in cents', async () => {
  const list = await guest.get(API + '/products');
  assert.equal(list.status, 200);
  assert.equal(list.body.length, 8);
  assert.equal(list.body[0].priceCents, 1800);

  const missing = await guest.get(API + '/products/99999');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.message, 'Product not found.');
});

test('an admin adds, edits and deletes a product', async () => {
  const added = await admin.post(API + '/admin/products').send({ ...kit, includes: ['1 pouch', ' '] });
  assert.equal(added.status, 201);
  assert.deepEqual(added.body.includes, ['1 pouch']);

  const path = API + '/admin/products/' + added.body.id;
  assert.equal((await admin.put(path).send({ ...kit, priceCents: 2150 })).body.priceCents, 2150);
  assert.equal((await guest.get(API + '/products/' + added.body.id)).body.priceCents, 2150);
  assert.equal((await admin.delete(path)).status, 200);
  assert.equal((await admin.put(path).send(kit)).status, 404);
});

test('a product with wrong values is refused and not saved', async () => {
  const wrong = [
    { priceCents: -500 },
    { priceCents: 0 },
    { priceCents: 12.5 },
    { priceCents: '1200' },
    { priceCents: undefined },
    { stock: -1 },
    { stock: 1.5 },
    { category: 'Cars' },
    { name: 'x' },
    { name: 'x'.repeat(81) },
    { description: 'x'.repeat(2001) },
    { image: 'javascript:alert(1)' },
    { image: 'http://example.com/a.jpg' },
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

test('an order uses the names and prices from the database', async () => {
  const items = [{ productId: 5, quantity: 2, priceCents: 1, name: 'Cheap' }];
  const res = await buyer.post(API + '/orders').send({ items, address: testAddress, userId: admin.user.id });
  assert.equal(res.status, 201);
  assert.equal(res.body.items[0].priceCents, 600);
  assert.equal(res.body.items[0].name, 'Pocket Wipes');
  assert.equal(res.body.customerEmail, buyer.user.email); // the userId in the request is ignored
  assert.equal((await guest.get(API + '/products/5')).body.stock, 38);
});

test('wrong bags and addresses are refused', async () => {
  const item = { productId: 5, quantity: 1 };
  const wrong = [
    { items: [], address: testAddress },
    { items: [item, item], address: testAddress },
    { items: [{ productId: 5, quantity: 0 }], address: testAddress },
    { items: [{ productId: 5, quantity: -2 }], address: testAddress },
    { items: [{ productId: 5, quantity: 1.5 }], address: testAddress },
    { items: [{ productId: 5, quantity: 9999 }], address: testAddress },
    { items: [{ productId: 6, quantity: 1 }], address: testAddress }, // out of stock
    { items: [item] },
    { items: [item], address: { ...testAddress, state: 'XX' } },
    { items: [item], address: { ...testAddress, zip: '4772' } },
    { items: [item], address: { ...testAddress, country: 'Canada' } },
  ];
  for (const body of wrong) {
    assert.equal((await buyer.post(API + '/orders').send(body)).status, 400, JSON.stringify(body).slice(0, 80));
  }
  assert.equal((await guest.get(API + '/products/5')).body.stock, 38);
});

test('many buyers of the same two products at once all get a real answer', async () => {
  // This used to fail: the products were locked in a different order each time.
  const before = (await guest.get(API + '/products/4')).body.stock;
  const bags = Array.from({ length: 16 }, (_, i) => (i % 2 === 0 ? [4, 5] : [5, 4]));
  const buyers = [await signedIn(app), await signedIn(app)]; // two people, because one can only order 20 times
  const answers = await Promise.all(
    bags.map((ids, i) =>
      buyers[i % 2].post(API + '/orders').send({ address: testAddress, items: ids.map((id) => ({ productId: id, quantity: 1 })) }),
    ),
  );
  assert.deepEqual([...new Set(answers.map((res) => res.status))], [201]);
  assert.equal((await guest.get(API + '/products/4')).body.stock, before - 16);
});

test('only a paid order can be marked as shipped', async () => {
  const order = await pool.query(`INSERT INTO orders (user_id, status) VALUES ($1, 'pending') RETURNING id`, [buyer.user.id]);
  const path = API + '/admin/orders/' + order.rows[0].id;
  assert.equal((await admin.patch(path).send({ status: 'shipped' })).status, 400);
  assert.equal((await admin.patch(path).send({ status: 'pending' })).status, 400);
  await pool.query(`UPDATE orders SET status = 'paid' WHERE id = $1`, [order.rows[0].id]);
  assert.equal((await admin.patch(path).send({ status: 'shipped' })).body.status, 'shipped');
  assert.equal((await admin.patch(API + '/admin/orders/999999').send({ status: 'shipped' })).status, 404);
});
