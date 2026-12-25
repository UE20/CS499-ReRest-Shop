// Payments with a pretend Stripe. No keys, no internet, no real money.
// Only a signed message from Stripe may mark an order as paid.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { database, pool, visitor, signedIn, clickPay, newKey, testAddress, readSettings } from './helpers.js';
import { makeFakeStripe } from '../fake-stripe/client.js';

const { createApp } = await import('../app.js');
const { closeOldCheckouts } = await import('../payments/checkout.js');
await database.migrate();
await database.seedProducts();

const API = '/shop/api';
const stripe = makeFakeStripe();
const app = createApp(stripe);
const guest = visitor(app);
const admin = await signedIn(app, 'admin');

// Stripe's messages do not come from our site and have no cookie.
function deliver({ payload, signature }) {
  return request(app).post(API + '/stripe/webhook').set('Content-Type', 'application/json').set('stripe-signature', signature).send(payload);
}

// A new product with this many in stock, so the tests do not disturb each other.
async function newProduct(stock, priceCents = 1000) {
  const res = await admin.post(API + '/admin/products').send({ name: 'Test item', category: 'Other', priceCents, stockChange: stock, isHidden: false });
  return res.body.id;
}
const stockOf = async (id) => (await guest.get(API + '/products/' + id)).body.stock;
const orderOf = async (agent, id) => (await agent.get(API + '/orders/' + id)).body;
const sessionOf = async (orderId) => (await pool.query('SELECT stripe_session_id AS id FROM orders WHERE id = $1', [orderId])).rows[0].id;

// A buyer who clicked Pay and is now on Stripe's page.
async function startedOrder(stock = 5, quantity = 2) {
  const product = await newProduct(stock);
  const buyer = await signedIn(app);
  const res = await clickPay(buyer, [[product, quantity]]);
  assert.equal(res.status, 200, res.body.message);
  return { product, buyer, orderId: res.body.orderId, url: res.body.url, session: await sessionOf(res.body.orderId) };
}

test('pay: the order waits, the stock is held, and the signed message marks it paid', async () => {
  const o = await startedOrder(5, 2);
  assert.match(o.url, /^https:\/\/fake-stripe\.test\/cs_test_/);
  assert.equal((await orderOf(o.buyer, o.orderId)).status, 'pending');
  assert.equal(await stockOf(o.product), 3);

  assert.equal((await deliver(stripe.pay(o.session))).status, 200);
  const paid = await orderOf(o.buyer, o.orderId);
  assert.equal(paid.status, 'paid');
  assert.equal(paid.totalCents, 2400); // 2 x $10 + $4 shipping, no tax until the owner decides
  assert.equal(paid.problem, undefined); // notes for the admin are not sent to customers
  assert.equal(await stockOf(o.product), 3);
});

test('prices, names and the buyer come from the server, never from the browser', async () => {
  const product = await newProduct(5, 1850);
  const buyer = await signedIn(app);
  const res = await clickPay(buyer, [], {
    items: [{ productId: product, quantity: 1, priceCents: 1, name: 'Cheap' }],
    userId: admin.user.id,
    totalCents: 1,
  });
  const options = stripe.sessions.get(await sessionOf(res.body.orderId)).options;
  assert.deepEqual(options.line_items.map((line) => [line.price_data.product_data.name, line.price_data.unit_amount]), [
    ['Test item', 1850],
    ['Standard shipping', 400],
  ]);
  assert.equal(options.customer_email, buyer.user.email);
  assert.equal(options.success_url, 'http://shop.test/shop/#/order-done/' + res.body.orderId);
});

test('shipping is free from $75', async () => {
  const buyer = await signedIn(app);
  const res = await clickPay(buyer, [[await newProduct(5, 7500), 1]]);
  const order = await orderOf(buyer, res.body.orderId);
  assert.deepEqual([order.shippingCents, order.taxCents, order.totalCents], [0, 0, 7500]);
});

test('opening the success page alone never marks an order paid', async () => {
  const o = await startedOrder();
  for (let i = 0; i < 3; i++) {
    assert.equal((await orderOf(o.buyer, o.orderId)).status, 'pending');
  }
  // Even an admin cannot turn an unpaid order into a paid or shipped one
  assert.equal((await admin.patch(API + '/admin/orders/' + o.orderId).send({ status: 'paid' })).status, 400);
  assert.equal((await admin.patch(API + '/admin/orders/' + o.orderId).send({ status: 'shipped' })).status, 400);
});

test('a message with a wrong, missing, old or changed signature is refused', async () => {
  const o = await startedOrder();
  const good = stripe.pay(o.session);
  const wrongSecret = stripe.client.webhooks.generateTestHeaderString({ payload: good.payload, secret: 'whsec_someone_else' });
  const old = stripe.client.webhooks.generateTestHeaderString({
    payload: good.payload,
    secret: stripe.webhookSecret,
    timestamp: Math.floor(Date.now() / 1000) - 3600,
  });
  for (const signature of ['', 'made-up', wrongSecret, old]) {
    assert.equal((await deliver({ payload: good.payload, signature })).status, 400);
  }
  assert.equal((await deliver({ payload: good.payload.replace('2400', '1'), signature: good.signature })).status, 400);
  assert.equal((await orderOf(o.buyer, o.orderId)).status, 'pending');
});

test('the same message sent twice, also at the same moment, counts once', async () => {
  const o = await startedOrder(5, 2);
  const message = stripe.runOut(o.session);
  const answers = await Promise.all([deliver(message), deliver(message), deliver(message)]);
  await deliver(message);
  assert.deepEqual(answers.map((res) => res.status), [200, 200, 200]);
  assert.equal(await stockOf(o.product), 5); // given back once, not 4 times
});

test('two different messages about the same payment count once', async () => {
  const o = await startedOrder(5, 2);
  await deliver(stripe.pay(o.session));
  const firstPaidAt = (await pool.query('SELECT paid_at FROM orders WHERE id = $1', [o.orderId])).rows[0].paid_at;
  await deliver(stripe.message('checkout.session.async_payment_succeeded', stripe.sessions.get(o.session)));
  await deliver(stripe.message('checkout.session.expired', stripe.sessions.get(o.session))); // too late, already paid
  const row = (await pool.query('SELECT status, paid_at FROM orders WHERE id = $1', [o.orderId])).rows[0];
  assert.deepEqual(row, { status: 'paid', paid_at: firstPaidAt });
  assert.equal(await stockOf(o.product), 3);
});

test('canceled: Stripe\'s page is closed and the stock comes back once', async () => {
  const o = await startedOrder(5, 2);
  const cancel = () => o.buyer.post(API + '/checkout/' + o.orderId + '/cancel');
  const answers = await Promise.all([cancel(), cancel()]);
  assert.deepEqual(answers.map((res) => res.body.canceled), [true, true]);
  assert.equal(stripe.sessions.get(o.session).status, 'expired');
  await deliver(stripe.runOut(o.session)); // Stripe also tells us
  assert.equal(await stockOf(o.product), 5);
  const order = await orderOf(o.buyer, o.orderId);
  assert.deepEqual([order.status, order.closeReason, order.paymentUrl], ['canceled', 'canceled', null]);
});

test('canceling after paying does not cancel the payment', async () => {
  const o = await startedOrder(5, 2);
  const message = stripe.pay(o.session); // paid, but the message is still on its way
  assert.equal((await o.buyer.post(API + '/checkout/' + o.orderId + '/cancel')).body.canceled, false);
  assert.equal(await stockOf(o.product), 3);
  await deliver(message);
  assert.equal((await orderOf(o.buyer, o.orderId)).status, 'paid');
});

test('expired: the stock comes back', async () => {
  const o = await startedOrder(2, 2);
  assert.equal(await stockOf(o.product), 0);
  await deliver(stripe.runOut(o.session));
  assert.equal(await stockOf(o.product), 2);
  assert.equal((await orderOf(o.buyer, o.orderId)).closeReason, 'expired');
});

test('expired without a message: the server closes old checkouts itself', async () => {
  const unpaid = await startedOrder(5, 2);
  const paid = await startedOrder(5, 2);
  const fresh = await startedOrder(5, 2);
  const lateMessage = stripe.pay(paid.session);
  await pool.query(`UPDATE orders SET hold_expires_at = NOW() - INTERVAL '5 minutes' WHERE id = ANY($1)`, [[unpaid.orderId, paid.orderId]]);

  await Promise.all([closeOldCheckouts(stripe), closeOldCheckouts(stripe)]);
  assert.equal(await stockOf(unpaid.product), 5);
  assert.equal(await stockOf(paid.product), 3); // Stripe says it is paid, so the stock stays taken
  assert.equal((await orderOf(paid.buyer, paid.orderId)).status, 'pending'); // and it waits for the signed message
  assert.equal((await orderOf(fresh.buyer, fresh.orderId)).status, 'pending');
  await deliver(lateMessage);
  assert.equal((await orderOf(paid.buyer, paid.orderId)).status, 'paid');
});

test('declined card: the order waits and the customer can try another card', async () => {
  const o = await startedOrder(5, 2);
  await deliver(stripe.decline(o.session));
  const order = await orderOf(o.buyer, o.orderId);
  assert.deepEqual([order.status, order.cardDeclined, order.paymentUrl], ['pending', true, o.url]);
  assert.equal(await stockOf(o.product), 3);
  await deliver(stripe.pay(o.session));
  assert.equal((await orderOf(o.buyer, o.orderId)).status, 'paid');
});

test('failed for good: the stock comes back', async () => {
  const o = await startedOrder(5, 2);
  await deliver(stripe.message('checkout.session.async_payment_failed', stripe.sessions.get(o.session)));
  assert.equal(await stockOf(o.product), 5);
  assert.equal((await orderOf(o.buyer, o.orderId)).closeReason, 'failed');
});

test('refunded: a part refund keeps the status, a full refund changes it', async () => {
  const o = await startedOrder(5, 2);
  await deliver(stripe.pay(o.session));
  await deliver(stripe.refund(o.session, 500));
  let order = await orderOf(o.buyer, o.orderId);
  assert.deepEqual([order.status, order.refundedCents], ['paid', 500]);
  await deliver(stripe.refund(o.session, 2400));
  order = await orderOf(o.buyer, o.orderId);
  assert.deepEqual([order.status, order.refundedCents], ['refunded', 2400]);
  assert.equal((await admin.patch(API + '/admin/orders/' + o.orderId).send({ status: 'shipped' })).status, 400);
  assert.equal(await stockOf(o.product), 3); // the admin decides if it can be sold again
});

test('a refund message that arrives before the paid message is not lost', async () => {
  const o = await startedOrder(5, 2);
  const paidMessage = stripe.pay(o.session);
  await deliver(stripe.refund(o.session, 2400));
  await deliver(paidMessage);
  assert.equal((await orderOf(o.buyer, o.orderId)).status, 'refunded');
});

test('double click on Pay makes one order and one payment page', async () => {
  const product = await newProduct(5);
  const buyer = await signedIn(app);
  const checkoutKey = newKey();
  const click = () => clickPay(buyer, [[product, 2]], { checkoutKey });
  const answers = [...(await Promise.all([click(), click(), click()])), await click()];
  assert.deepEqual(answers.map((res) => res.status), [200, 200, 200, 200]);
  assert.equal(new Set(answers.map((res) => res.body.url)).size, 1);
  assert.equal((await buyer.get(API + '/orders')).body.length, 1);
  assert.equal(await stockOf(product), 3);

  // The same key after paying does not start again
  await deliver(stripe.pay(await sessionOf(answers[0].body.orderId)));
  assert.equal((await click()).status, 409);
});

test('double click where the second request fails keeps the page of the first one', async () => {
  const product = await newProduct(5);
  const buyer = await signedIn(app);
  const checkoutKey = newKey();
  const sessions = stripe.client.checkout.sessions;
  const realCreate = sessions.create;
  let calls = 0;
  let secondStarted;
  const bothAreRunning = new Promise((resolve) => (secondStarted = resolve));
  sessions.create = async (...args) => {
    calls += 1;
    if (calls === 1) {
      await bothAreRunning;
      return realCreate(...args);
    }
    secondStarted();
    // Fail only after the first click has saved its page.
    let saved = [];
    while (saved.length === 0) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      saved = (await pool.query('SELECT id FROM orders WHERE checkout_key = $1 AND stripe_url IS NOT NULL', [checkoutKey])).rows;
    }
    throw new Error('Stripe is not answering');
  };
  const click = () => clickPay(buyer, [[product, 2]], { checkoutKey });
  const answers = await Promise.all([click(), click()]);
  sessions.create = realCreate;
  assert.equal(calls, 2);
  assert.deepEqual(answers.map((res) => res.status), [200, 200]);
  assert.equal(answers[0].body.url, answers[1].body.url);
  assert.equal((await orderOf(buyer, answers[0].body.orderId)).status, 'pending');
  assert.equal(await stockOf(product), 3);
});

test('two people buying the last item: one gets it, the other gets a clear message', async () => {
  const product = await newProduct(1);
  const people = [await signedIn(app), await signedIn(app), await signedIn(app)];
  const answers = await Promise.all(people.map((person) => clickPay(person, [[product, 1]])));
  assert.deepEqual(answers.map((res) => res.status).sort(), [200, 409, 409]);
  assert.match(answers.find((res) => res.status === 409).body.message, /out of stock/);
  assert.equal(await stockOf(product), 0);

  // The first one waits too long, so the next person can buy it
  const winner = answers.find((res) => res.status === 200);
  await deliver(stripe.runOut(await sessionOf(winner.body.orderId)));
  assert.equal((await clickPay(people[2], [[product, 1]])).status, 200);
});

test('many buyers of the same products in a different order all get a real answer', async () => {
  // In the class version more than half of these failed.
  const [a, b] = [await newProduct(100), await newProduct(100)];
  const people = await Promise.all(Array.from({ length: 12 }, () => signedIn(app)));
  const answers = await Promise.all(people.map((person, i) => clickPay(person, i % 2 ? [[a, 1], [b, 1]] : [[b, 1], [a, 1]])));
  assert.deepEqual([...new Set(answers.map((res) => res.status))], [200]);
  // And giving everything back at the same time works too
  const sessions = await Promise.all(answers.map((res) => sessionOf(res.body.orderId)));
  await Promise.all(sessions.map((id) => deliver(stripe.runOut(id))));
  assert.deepEqual([await stockOf(a), await stockOf(b)], [100, 100]);
});

test('a new checkout closes the older one of the same person', async () => {
  const o = await startedOrder(5, 2);
  const again = await clickPay(o.buyer, [[o.product, 5]]); // all 5, only possible when the first 2 are back
  assert.equal(again.status, 200);
  assert.equal(stripe.sessions.get(o.session).status, 'expired');
  assert.equal(await stockOf(o.product), 0);
  assert.equal((await orderOf(o.buyer, o.orderId)).status, 'canceled');
});

test('when Stripe does not answer: no order stays open and the stock is back', async () => {
  const product = await newProduct(3);
  const buyer = await signedIn(app);
  stripe.isDown = true;
  const res = await clickPay(buyer, [[product, 3]]);
  stripe.isDown = false;
  assert.equal(res.status, 502);
  assert.match(res.body.message, /Nothing was charged/);
  assert.equal(await stockOf(product), 3);
  assert.equal((await clickPay(buyer, [[product, 3]])).status, 200);
});

test('money for an order that was already closed is shown to the admin, not lost', async () => {
  const o = await startedOrder(5, 2);
  const paid = stripe.pay(o.session);
  await pool.query(`UPDATE orders SET status = 'canceled', stock_held = FALSE WHERE id = $1`, [o.orderId]);
  await deliver(paid);
  const order = (await admin.get(API + '/admin/orders/' + o.orderId)).body;
  assert.equal(order.status, 'paid');
  assert.match(order.problem, /already closed|was closed/);
});

test('a different amount gives the admin a warning', async () => {
  const o = await startedOrder();
  stripe.sessions.get(o.session).amount_total = 100;
  await deliver(stripe.pay(o.session));
  assert.match((await admin.get(API + '/admin/orders/' + o.orderId)).body.problem, /different amount/);
});

test('messages about other shops, other modes and other things change nothing', async () => {
  const o = await startedOrder();
  const other = { ...stripe.sessions.get(o.session), id: 'cs_test_from_another_shop', payment_status: 'paid' };
  assert.equal((await deliver(stripe.message('checkout.session.completed', other))).status, 200);
  const live = stripe.message('checkout.session.completed', { ...other, id: o.session }, { livemode: true });
  assert.equal((await deliver(live)).status, 200);
  assert.equal((await deliver(stripe.message('customer.created', { id: 'cus_1' }))).status, 200);
  assert.equal((await orderOf(o.buyer, o.orderId)).status, 'pending');
});

test('wrong bags, addresses and keys are refused and hold nothing', async () => {
  const product = await newProduct(3);
  const buyer = await signedIn(app);
  const wrong = [
    [[], {}],
    [[[product, 1], [product, 1]], {}],
    [[[product, 0]], {}],
    [[[product, -2]], {}],
    [[[product, 1.5]], {}],
    [[[99999999999, 1]], {}],
    [[[product, 1]], { address: undefined }],
    [[[product, 1]], { address: { ...testAddress, state: 'XX' } }],
    [[[product, 1]], { address: { ...testAddress, zip: '4772' } }],
    [[[product, 1]], { address: { ...testAddress, country: 'Canada' } }],
    [[[product, 1]], { checkoutKey: undefined }],
    [[[product, 1]], { checkoutKey: 'short' }],
  ];
  for (const [items, changes] of wrong) {
    assert.equal((await clickPay(buyer, items, changes)).status, 400, JSON.stringify([items, changes]));
  }
  assert.equal((await clickPay(buyer, [[product, 4]])).body.message, 'Only 3 left of Test item. Please change your bag.');
  assert.equal(await stockOf(product), 3);
});

test('without keys the shop runs and checkout says so', async () => {
  const shop = createApp(null);
  assert.equal((await visitor(shop).get(API + '/products')).status, 200);
  assert.equal((await visitor(shop).get(API + '/checkout')).body.payments, 'off');
  const product = await newProduct(3);
  const res = await clickPay(await signedIn(shop), [[product, 1]]);
  assert.equal(res.status, 503);
  assert.equal(res.body.message, 'Payments are not set up yet.');
  assert.equal(await stockOf(product), 3);
  assert.equal((await request(shop).post(API + '/stripe/webhook').send({})).status, 503);
});

test('live keys are refused unless every switch is set on purpose', () => {
  // Made-up keys, built from parts so nothing here looks like a real one.
  const liveKey = ['sk', 'live', 'madeup'].join('_');
  const site = { SITE_URL: 'https://example.com', STRIPE_WEBHOOK_SECRET: 'whsec_madeup' };
  const live = { ...site, STRIPE_SECRET_KEY: liveKey };
  assert.throws(() => readSettings(live, true), /ALLOW_LIVE_PAYMENTS/);
  assert.throws(() => readSettings({ ...live, ALLOW_LIVE_PAYMENTS: 'yes' }, true), /ALLOW_LIVE_PAYMENTS/);
  assert.throws(() => readSettings({ ...live, ALLOW_LIVE_PAYMENTS: 'true' }, false), /tax/);
  assert.throws(() => readSettings({ ...live, ALLOW_LIVE_PAYMENTS: 'true', SITE_URL: 'http://example.com' }, true), /https/);
  assert.equal(readSettings({ ...live, ALLOW_LIVE_PAYMENTS: 'true' }, true).stripeIsLive, true);

  assert.equal(readSettings({ ...site, STRIPE_SECRET_KEY: 'sk_test_madeup' }).stripeIsLive, false);
  assert.throws(() => readSettings({ ...site, STRIPE_SECRET_KEY: 'pk_test_madeup' }), /secret key/);
  assert.throws(() => readSettings(live, true), (error) => !error.message.includes(liveKey));
});
