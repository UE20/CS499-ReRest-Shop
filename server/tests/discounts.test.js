// Discount codes: every rule, two buyers at once, and codes that come back after a canceled order.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { database, pool, visitor, signedIn, clickPay } from './helpers.js';
import { makeFakeStripe } from '../fake-stripe/client.js';
import { calculateTotals } from '../../shared/money.js';

const { createApp } = await import('../app.js');
await database.migrate();
await database.seedProducts();

const API = '/shop/api';
const stripe = makeFakeStripe();
const app = createApp(stripe);
const admin = await signedIn(app, 'admin');

const deliver = ({ payload, signature }) =>
  request(app).post(API + '/stripe/webhook').set('Content-Type', 'application/json').set('stripe-signature', signature).send(payload);

let counter = 0;
async function newCode(changes = {}) {
  counter += 1;
  const code = 'CODE' + counter;
  const values = {
    code, kind: 'percent', value: 10, minSpendCents: 0, startsAt: null, endsAt: null, maxUses: null, oncePerCustomer: false, ...changes,
  };
  const res = await admin.post(API + '/admin/discounts').send(values);
  assert.equal(res.status, 201, res.body.message);
  return code;
}
async function newProduct(priceCents, stock = 50) {
  const res = await admin.post(API + '/admin/products').send({ name: 'Item ' + priceCents, category: 'Other', priceCents, stockChange: stock, isHidden: false });
  return res.body.id;
}
const apply = (buyer, code, items) =>
  buyer.post(API + '/checkout/discount').send({ discountCode: code, items: items.map(([productId, quantity]) => ({ productId, quantity })) });
const orderOf = async (buyer, id) => (await buyer.get(API + '/orders/' + id)).body;
const sessionOf = async (orderId) =>
  stripe.sessions.get((await pool.query('SELECT stripe_session_id AS id FROM orders WHERE id = $1', [orderId])).rows[0].id);
const codeInfo = async (code) => (await admin.get(API + '/admin/discounts')).body.find((row) => row.code === code);

const pouch = await newProduct(2000);

test('the page, Stripe and the order have the same total, to the cent', async () => {
  const cases = [
    // [price, quantity, code, discount, shipping, total]
    [1999, 3, { value: 15 }, 900, 400, 5497], // 899.55 is rounded to 900
    [333, 1, { value: 33 }, 110, 400, 623],
    [2000, 1, { kind: 'amount', value: 500 }, 500, 400, 1900],
    [8000, 1, { value: 10 }, 800, 400, 7600], // $72 after the code, so shipping is not free (the example in Figma)
    [8400, 1, { value: 10 }, 840, 0, 7560], // $75.60 after the code: free shipping
    [600, 1, { kind: 'amount', value: 5000 }, 600, 400, 400], // never more than the products cost, shipping stays
    [600, 1, { value: 100 }, 600, 400, 400],
  ];
  for (const [price, quantity, rules, discount, shipping, total] of cases) {
    const code = await newCode(rules);
    const product = await newProduct(price);
    const buyer = await signedIn(app);
    const applied = await apply(buyer, code.toLowerCase(), [[product, quantity]]); // small letters work too
    assert.equal(applied.status, 200, applied.body.message);

    const page = calculateTotals([{ priceCents: price, quantity }], 'IN', applied.body); // what React shows
    assert.deepEqual([page.discountCents, page.shippingCents, page.totalCents], [discount, shipping, total]);

    const paid = await clickPay(buyer, [[product, quantity]], { discountCode: code, shownTotalCents: page.totalCents });
    assert.equal(paid.status, 200, paid.body.message);
    const session = await sessionOf(paid.body.orderId);
    assert.equal(session.amount_total, total); // Stripe: lines minus coupon
    await deliver(stripe.pay(session.id));
    const order = await orderOf(buyer, paid.body.orderId);
    assert.deepEqual([order.status, order.discountCode, order.discountCents, order.totalCents], ['paid', code, discount, total]);
    assert.equal((await admin.get(API + '/admin/orders/' + order.id)).body.problem, null); // Stripe took what the order says
  }
});

test('the total is never zero, even with free shipping', () => {
  const lines = [{ priceCents: 60, quantity: 1 }];
  const totals = calculateTotals(lines, 'IN', { kind: 'percent', value: 100 });
  assert.ok(totals.totalCents >= 50);
  assert.equal(totals.subtotalCents - totals.discountCents + totals.shippingCents, totals.totalCents);
});

test('an amount from the browser is never used', async () => {
  const code = await newCode({ value: 10 });
  const buyer = await signedIn(app);
  const items = [{ productId: pouch, quantity: 1, priceCents: 1 }];
  const wrongTotal = await clickPay(buyer, [], { items, discountCode: code, discountCents: 1999, shownTotalCents: 1 });
  assert.equal(wrongTotal.status, 409);
  assert.match(wrongTotal.body.message, /check the new total/);
  const res = await clickPay(buyer, [], { items, discountCode: code, discountCents: 1999, discount: { kind: 'percent', value: 99 } });
  assert.equal((await orderOf(buyer, res.body.orderId)).totalCents, 2200); // $20 - 10% + $4
});

test('a price that changed after Apply stops the payment, so nobody sees another total on Stripe', async () => {
  const code = await newCode({ value: 10 });
  const product = await newProduct(1000);
  const buyer = await signedIn(app);
  const applied = (await apply(buyer, code, [[product, 1]])).body;
  const shown = calculateTotals([{ priceCents: 1000, quantity: 1 }], 'IN', applied).totalCents;
  await pool.query('UPDATE products SET price_cents = 1200 WHERE id = $1', [product]);
  assert.equal((await clickPay(buyer, [[product, 1]], { discountCode: code, shownTotalCents: shown })).status, 409);
  assert.equal((await buyer.get(API + '/products/' + product)).body.stock, 50); // nothing is held
});

test('clear messages, on Apply and again on Pay', async () => {
  const yesterday = new Date(Date.now() - 86400000).toISOString();
  const lastWeek = new Date(Date.now() - 7 * 86400000).toISOString();
  const tomorrow = new Date(Date.now() + 86400000).toISOString();
  const off = await newCode();
  await admin.patch(API + '/admin/discounts/' + (await codeInfo(off)).id).send({ isActive: false });

  const cases = [
    ['NOPE', 404, "This code isn't valid."],
    [off, 404, "This code isn't valid."],
    [await newCode({ startsAt: tomorrow }), 404, "This code isn't valid."],
    [await newCode({ startsAt: lastWeek, endsAt: yesterday }), 400, 'This code has expired.'],
    [await newCode({ minSpendCents: 2550 }), 400, 'Spend $5.50 more to use this code.'],
  ];
  const buyer = await signedIn(app);
  for (const [code, status, message] of cases) {
    for (const res of [await apply(buyer, code, [[pouch, 1]]), await clickPay(buyer, [[pouch, 1]], { discountCode: code })]) {
      assert.deepEqual([res.status, res.body.message], [status, message]);
    }
  }
  assert.equal((await buyer.get(API + '/orders')).body.length, 0);
  const enough = await newCode({ minSpendCents: 4000, startsAt: yesterday, endsAt: tomorrow });
  assert.equal((await apply(buyer, enough, [[pouch, 2]])).status, 200); // exactly the minimum
});

test('once per customer: used after paying, free again after canceling', async () => {
  const code = await newCode({ oncePerCustomer: true });
  const buyer = await signedIn(app);
  const first = await clickPay(buyer, [[pouch, 1]], { discountCode: code });

  // Back from Stripe without paying: the own unpaid order is not in the way
  assert.equal((await apply(buyer, code, [[pouch, 1]])).status, 200);
  const second = await clickPay(buyer, [[pouch, 1]], { discountCode: code });
  assert.equal(second.status, 200);
  assert.equal((await orderOf(buyer, first.body.orderId)).status, 'canceled');

  await deliver(stripe.pay((await sessionOf(second.body.orderId)).id));
  for (const res of [await apply(buyer, code, [[pouch, 1]]), await clickPay(buyer, [[pouch, 1]], { discountCode: code })]) {
    assert.deepEqual([res.status, res.body.message], [400, 'You already used this code.']);
  }
  assert.equal((await apply(await signedIn(app), code, [[pouch, 1]])).status, 200); // other people still can
});

test('the last use: buyers at the same moment, only one gets it', async () => {
  const buyers = await Promise.all([1, 2, 3, 4].map(() => signedIn(app)));
  // Everyone buys something else. With the same product, the lock on that product would already make them wait.
  const products = await Promise.all([1, 2, 3, 4].map(() => newProduct(2000)));
  for (let round = 0; round < 5; round++) {
    const code = await newCode({ maxUses: 1 });
    for (const [i, buyer] of buyers.entries()) {
      assert.equal((await apply(buyer, code, [[products[i], 1]])).status, 200); // Apply reserves nothing
    }
    const answers = await Promise.all(buyers.map((buyer, i) => clickPay(buyer, [[products[i], 1]], { discountCode: code })));
    assert.deepEqual(answers.map((res) => res.status).sort(), [200, 400, 400, 400]);
    assert.equal(answers.find((res) => res.status === 400).body.message, 'This code has been used up.');
    assert.deepEqual([(await codeInfo(code)).used, (await codeInfo(code)).waiting], [0, 1]);
  }
});

test('a canceled, expired or failed order gives the use back', async () => {
  const code = await newCode({ maxUses: 1 });
  const [first, second] = [await signedIn(app), await signedIn(app)];
  const endings = [
    async (orderId) => first.post(API + '/checkout/' + orderId + '/cancel'),
    async (orderId) => deliver(stripe.runOut((await sessionOf(orderId)).id)),
    async (orderId) => deliver(stripe.message('checkout.session.async_payment_failed', await sessionOf(orderId))),
  ];
  for (const end of endings) {
    const res = await clickPay(first, [[pouch, 1]], { discountCode: code });
    assert.equal(res.status, 200, res.body.message);
    assert.equal((await apply(second, code, [[pouch, 1]])).body.message, 'This code has been used up.');
    await end(res.body.orderId);
    assert.equal((await apply(second, code, [[pouch, 1]])).status, 200);
  }
  // When Stripe does not answer, the use is free again too
  stripe.isDown = true;
  assert.equal((await clickPay(first, [[pouch, 1]], { discountCode: code })).status, 502);
  stripe.isDown = false;
  assert.equal((await clickPay(second, [[pouch, 1]], { discountCode: code })).status, 200);
});

test('a double click uses the code once', async () => {
  const code = await newCode({ maxUses: 5, oncePerCustomer: true });
  const buyer = await signedIn(app);
  const checkoutKey = 'ab'.repeat(16);
  const answers = await Promise.all([1, 2, 3].map(() => clickPay(buyer, [[pouch, 1]], { discountCode: code, checkoutKey })));
  assert.deepEqual(answers.map((res) => res.status), [200, 200, 200]);
  assert.equal(new Set(answers.map((res) => res.body.url)).size, 1);
  assert.equal((await codeInfo(code)).waiting, 1);
});

test('nobody can guess codes: 10 wrong tries, then a break', async () => {
  const code = await newCode();
  const buyer = await signedIn(app);
  for (let i = 0; i < 12; i++) {
    assert.equal((await apply(buyer, code, [[pouch, 1]])).status, 200); // right codes do not count
  }
  for (let i = 0; i < 6; i++) {
    assert.equal((await apply(buyer, 'GUESS' + i, [[pouch, 1]])).status, 404);
  }
  for (let i = 0; i < 4; i++) {
    assert.equal((await clickPay(buyer, [[pouch, 1]], { discountCode: 'GUESS-' + i })).status, 404); // the Pay button counts too
  }
  assert.equal((await apply(buyer, code, [[pouch, 1]])).status, 429);
  assert.equal((await clickPay(buyer, [[pouch, 1]], { discountCode: code })).status, 429);
  assert.equal((await clickPay(buyer, [[pouch, 1]])).status, 200); // buying without a code still works
  assert.equal((await apply(await signedIn(app), code, [[pouch, 1]])).status, 200); // other people are not blocked
});

test('only signed-in people can try codes, and strange input is refused', async () => {
  assert.equal((await apply(visitor(app), 'X', [[pouch, 1]])).status, 401);
  const buyer = await signedIn(app);
  assert.equal((await apply(buyer, '', [[pouch, 1]])).status, 400);
  assert.equal((await apply(buyer, 'CODE1', [])).status, 400);
  assert.equal((await apply(buyer, { a: 1 }, [[pouch, 1]])).status, 404);
  assert.equal((await apply(buyer, "' OR 1=1 --", [[pouch, 1]])).status, 404);
  assert.equal((await apply(buyer, 'CODE1', [[99999, 1]])).status, 409);
});

test('admin: wrong codes are refused, and a code can be turned off and on', async () => {
  const good = { code: 'GOOD-1', kind: 'percent', value: 10, minSpendCents: 0, startsAt: null, endsAt: null, maxUses: null, oncePerCustomer: true };
  const wrong = [
    { code: 'AB' }, { code: 'has space' }, { code: 'x'.repeat(21) }, { kind: 'free' }, { value: 0 }, { value: 101 }, { value: 12.5 },
    { kind: 'amount', value: null }, { kind: 'amount', value: 100001 }, { minSpendCents: -1 }, { startsAt: 'soon' },
    { startsAt: '2027-02-01T00:00:00Z', endsAt: '2027-01-01T00:00:00Z' }, { maxUses: 0 }, { maxUses: 1.5 }, { oncePerCustomer: 'yes' },
  ];
  for (const change of wrong) {
    assert.equal((await admin.post(API + '/admin/discounts').send({ ...good, ...change })).status, 400, JSON.stringify(change));
  }
  assert.equal((await admin.post(API + '/admin/discounts').send(good)).status, 201);
  assert.equal((await admin.post(API + '/admin/discounts').send({ ...good, code: 'good-1' })).body.message, 'This code already exists.');

  const buyer = await signedIn(app);
  const path = API + '/admin/discounts/' + (await codeInfo('GOOD-1')).id;
  for (const [isActive, status] of [[false, 404], [true, 200]]) {
    assert.equal((await admin.patch(path).send({ isActive })).status, 200);
    assert.equal((await apply(buyer, 'GOOD-1', [[pouch, 1]])).status, status);
  }
  assert.equal((await admin.patch(path).send({ isActive: 'x' })).status, 400);
});

test('the test code only comes with the local demo data', async () => {
  assert.equal(await codeInfo('TEST10'), undefined); // not after db:migrate and db:seed
  await database.addDemoData(); // refuses every database that is not local (local-only.test.js)
  assert.equal((await codeInfo('TEST10')).value, 10);
});
