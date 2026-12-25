// Packing and sending orders, the two emails, and the sales totals.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { database, pool, signedIn, clickPay } from './helpers.js';
import { makeFakeStripe } from '../fake-stripe/client.js';

const { createApp } = await import('../app.js');
const { setMailer, sendWaitingEmails } = await import('../emails/index.js');
const { connectResend } = await import('../emails/resend.js');
await database.migrate();
await database.seedProducts();
await database.addDemoData(); // for the code TEST10 and two old orders

const API = '/shop/api';
const stripe = makeFakeStripe();
const app = createApp(stripe);
const admin = await signedIn(app, 'admin');

const deliver = ({ payload, signature }) =>
  request(app).post(API + '/stripe/webhook').set('Content-Type', 'application/json').set('stripe-signature', signature).send(payload);
const change = (id, body) => admin.patch(API + '/admin/orders/' + id).send(body);

async function paidOrder(changes = {}) {
  const buyer = await signedIn(app);
  const res = await clickPay(buyer, [[1, 1]], changes);
  assert.equal(res.status, 200, res.body.message);
  const session = (await pool.query('SELECT stripe_session_id AS id FROM orders WHERE id = $1', [res.body.orderId])).rows[0].id;
  await deliver(stripe.pay(session));
  return { buyer, id: res.body.orderId, session };
}

// A mailer that only remembers. problem makes it fail.
const sent = [];
const mailer = {
  problem: null,
  async send(email) {
    if (mailer.problem) {
      throw mailer.problem;
    }
    sent.push(email);
  },
};
const emailsTo = (buyer) => sent.filter((email) => email.to === buyer.user.email);
// The emails are sent after the answer, so give them a moment.
async function waitForEmails(buyer, count) {
  for (let i = 0; i < 100 && emailsTo(buyer).length < count; i++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  return emailsTo(buyer);
}

test('without a key no email is sent and orders work the same', async () => {
  const order = await paidOrder();
  await sendWaitingEmails();
  assert.equal((await order.buyer.get(API + '/orders/' + order.id)).body.status, 'paid');
  assert.equal(connectResend({ resendApiKey: '' }), null);
  await pool.query('UPDATE orders SET order_email_at = NOW()'); // so the next tests start clean
});

test('paid, packed, shipped, delivered, with a tracking number the customer can see', async () => {
  const { id, buyer } = await paidOrder();
  assert.equal((await change(id, { status: 'packed' })).body.status, 'packed');
  const shipped = await change(id, { status: 'shipped', carrier: 'USPS', trackingNumber: ' 9400 1000 0000 ' });
  assert.equal(shipped.body.trackingNumber, '9400 1000 0000');
  const seen = (await buyer.get(API + '/orders/' + id)).body;
  assert.equal(seen.trackingLink, 'https://tools.usps.com/go/TrackConfirmAction?tLabels=9400%201000%200000');
  assert.equal((await change(id, { status: 'delivered', carrier: 'USPS', trackingNumber: '9400 1000 0000' })).body.status, 'delivered');
  const times = (await pool.query('SELECT packed_at, shipped_at, delivered_at FROM orders WHERE id = $1', [id])).rows[0];
  assert.ok(times.packed_at <= times.shipped_at && times.shipped_at <= times.delivered_at);
});

test('wrong statuses and tracking numbers are refused', async () => {
  const { id } = await paidOrder();
  const wrong = [
    {}, { status: 'pending' }, { status: 'refunded' }, { status: 'canceled' }, { status: 'shipped', trackingNumber: '12345678' },
    { status: 'shipped', carrier: 'My cousin', trackingNumber: '12345678' }, { status: 'shipped', carrier: 'UPS', trackingNumber: '<script>' },
  ];
  for (const body of wrong) {
    assert.equal((await change(id, body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await change(999999, { status: 'shipped' })).status, 404);
});

test('an order that is not paid, canceled or refunded cannot be shipped', async () => {
  const buyer = await signedIn(app);
  const waiting = (await clickPay(buyer, [[1, 1]])).body.orderId;
  assert.equal((await change(waiting, { status: 'shipped' })).status, 400);
  await buyer.post(API + '/checkout/' + waiting + '/cancel');
  assert.equal((await change(waiting, { status: 'shipped' })).status, 400);
  const refunded = await paidOrder();
  await deliver(stripe.refund(refunded.session, stripe.sessions.get(refunded.session).amount_total));
  assert.equal((await change(refunded.id, { status: 'shipped' })).status, 400);
});

test('the customer gets one email when the order is paid and one when it ships', async () => {
  setMailer(mailer);
  const { id, buyer, session } = await paidOrder({ discountCode: 'TEST10' });
  let emails = await waitForEmails(buyer, 1);
  assert.equal(emails[0].subject, 'We got your order RR-' + id);
  for (const part of ['Traveler’s Essential × 1: $18.00', 'Code TEST10 (you saved): −$1.80', 'Shipping: $4.00', 'Total paid: $20.20', '1 Main St', 'http://shop.test/shop/']) {
    assert.ok(emails[0].text.includes(part), part + ' in ' + emails[0].text);
  }

  // The same payment again, and the timer: still one email
  await deliver(stripe.message('checkout.session.async_payment_succeeded', stripe.sessions.get(session)));
  await Promise.all([sendWaitingEmails(), sendWaitingEmails()]);
  assert.equal(emailsTo(buyer).length, 1);

  await change(id, { status: 'packed' });
  await change(id, { status: 'shipped', carrier: 'UPS', trackingNumber: '1Z999AA10' });
  emails = await waitForEmails(buyer, 2);
  assert.match(emails[1].text, /on its way/);
  assert.match(emails[1].text, /1Z999AA10 \(UPS\)/);
  assert.match(emails[1].html, /href="https:\/\/www\.ups\.com\/track\?tracknum=1Z999AA10"/);
  await change(id, { status: 'packed' });
  await change(id, { status: 'shipped', carrier: 'UPS', trackingNumber: '1Z999AA10' });
  await sendWaitingEmails();
  assert.equal(emailsTo(buyer).length, 2);
});

test('a name cannot put its own HTML into the email', async () => {
  const buyer = await signedIn(app);
  const address = { name: 'Bob <img src=x>', street: '1 Main St', apt: '', city: 'Town', state: 'IN', zip: '47722' };
  const res = await clickPay(buyer, [[1, 1]], { address });
  const session = (await pool.query('SELECT stripe_session_id AS id FROM orders WHERE id = $1', [res.body.orderId])).rows[0].id;
  await deliver(stripe.pay(session));
  const [email] = await waitForEmails(buyer, 1);
  assert.equal(email.html.includes('<img'), false);
});

test('when the email service has a problem, the order is fine and the email is sent later', async () => {
  mailer.problem = Object.assign(new Error('not reachable'), { canTryAgain: true });
  const { id, buyer } = await paidOrder();
  await sendWaitingEmails();
  assert.equal((await buyer.get(API + '/orders/' + id)).body.status, 'paid');
  assert.equal(emailsTo(buyer).length, 0);
  mailer.problem = null;
  await sendWaitingEmails();
  assert.equal((await waitForEmails(buyer, 1)).length, 1);

  // A wrong address stays wrong, so it is not tried again and again
  mailer.problem = new Error('wrong address');
  const other = await paidOrder();
  await new Promise((resolve) => setTimeout(resolve, 50));
  mailer.problem = null;
  await sendWaitingEmails();
  assert.equal(emailsTo(other.buyer).length, 0);
  setMailer(null);
});

test('Resend gets the right request, and the key is never in an error', async () => {
  const realFetch = globalThis.fetch;
  let call;
  globalThis.fetch = async (address, options) => {
    call = { address, options };
    return new Response('{}', { status: call.options.body.includes('bad@') ? 422 : 200 });
  };
  try {
    const resend = connectResend({ resendApiKey: 'secret-key', emailFrom: 'Shop <a@example.com>' });
    await resend.send({ to: 'b@example.com', subject: 'Hi', text: 'Hi', html: '<p>Hi</p>', key: 'k-1' });
    assert.equal(call.address, 'https://api.resend.com/emails');
    assert.equal(call.options.headers.Authorization, 'Bearer secret-key');
    assert.equal(call.options.headers['Idempotency-Key'], 'k-1');
    assert.deepEqual(JSON.parse(call.options.body).to, ['b@example.com']);
    await assert.rejects(resend.send({ to: 'bad@example.com', subject: '', text: '', html: '', key: 'k-2' }), (error) => {
      return !error.message.includes('secret-key') && !error.canTryAgain;
    });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('sales totals count paid orders, without refunds and canceled orders', async () => {
  const before = (await admin.get(API + '/admin/sales')).body;
  const one = await paidOrder(); // $18 + $4
  const two = await paidOrder();
  await clickPay(await signedIn(app), [[1, 1]]); // not paid
  await deliver(stripe.refund(two.session, 500));
  await pool.query(`UPDATE orders SET paid_at = NOW() - INTERVAL '3 days' WHERE id = $1`, [one.id]);
  const after = (await admin.get(API + '/admin/sales')).body;
  assert.deepEqual([after.day.orders - before.day.orders, after.day.cents - before.day.cents], [1, 1700]);
  assert.deepEqual([after.week.orders - before.week.orders, after.week.cents - before.week.cents], [2, 3900]);
  assert.deepEqual([after.all.orders - before.all.orders, after.all.cents - before.all.cents], [2, 3900]);
  assert.ok(before.all.orders > before.month.orders); // the old demo orders
});
