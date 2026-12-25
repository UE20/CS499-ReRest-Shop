// Accounts and security: sessions, who may see what, limits and forged requests.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { database, pool, visitor, signedIn, clickPay } from './helpers.js';
import { makeFakeStripe } from '../fake-stripe/client.js';

const { createApp } = await import('../app.js');
const app = createApp(makeFakeStripe());
const { default: adminRoutes } = await import('../routes/admin.js');
const { default: orderRoutes } = await import('../routes/orders.js');
await database.migrate();
await database.seedProducts();

const API = '/shop/api';
const guest = visitor(app);
const admin = await signedIn(app, 'admin');
const buyer = await signedIn(app);
const otherBuyer = await signedIn(app);

// Every route of a router, like { method: 'put', path: '/products/1' }
function listRoutes(router) {
  return router.stack
    .filter((layer) => layer.route)
    .flatMap((layer) => Object.keys(layer.route.methods).map((method) => ({ method, path: layer.route.path.replace(/:\w+/g, '1') })));
}

test('every admin route is closed for guests and customers', async () => {
  const routes = listRoutes(adminRoutes);
  assert.ok(routes.length >= 6);
  for (const { method, path } of routes) {
    assert.equal((await guest[method](API + '/admin' + path)).status, 401, 'guest ' + method + ' ' + path);
    assert.equal((await buyer[method](API + '/admin' + path)).status, 403, 'customer ' + method + ' ' + path);
  }
  assert.equal((await admin.get(API + '/admin/orders')).status, 200);
});

test('every order route needs a signed-in person', async () => {
  for (const { method, path } of listRoutes(orderRoutes)) {
    assert.equal((await guest[method](API + '/orders' + path)).status, 401, method + ' ' + path);
  }
  assert.equal((await clickPay(guest, [[7, 1]])).status, 401);
  assert.equal((await guest.post(API + '/checkout/1/cancel')).status, 401);
});

test('buyers see only their own orders', async () => {
  const made = await clickPay(buyer, [[7, 1]]);
  const path = API + '/orders/' + made.body.orderId;

  assert.equal((await buyer.get(path)).status, 200);
  assert.equal((await otherBuyer.get(path)).status, 404);
  assert.equal((await otherBuyer.post(API + '/checkout/' + made.body.orderId + '/cancel')).status, 404);
  assert.deepEqual((await otherBuyer.get(API + '/orders')).body, []);
  // The old ?email= trick shows nothing
  assert.deepEqual((await otherBuyer.get(API + '/orders').query({ email: buyer.user.email })).body, []);
  assert.equal((await admin.get(API + '/admin/orders/' + made.body.orderId)).body.customerEmail, buyer.user.email);
});

test('the cookie is safe and only its hash is saved', async () => {
  const agent = visitor(app);
  const res = await agent.post(API + '/auth/signup').send({ name: 'José García', email: 'Jose@Example.com ', password: 'travel123' });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.email, 'jose@example.com');
  assert.equal(JSON.stringify(res.body).includes('hash'), false);

  const cookie = res.headers['set-cookie'].at(-1);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Path=\/shop/);
  const token = cookie.match(/shop_session=([^;]+)/)[1];
  const saved = await pool.query('SELECT token_hash FROM sessions');
  assert.equal(saved.rows.some((row) => row.token_hash === token), false);
  const user = await pool.query(`SELECT password_hash FROM users WHERE email = 'jose@example.com'`);
  assert.match(user.rows[0].password_hash, /^\$2/);
});

test('signing out ends the session on the server too', async () => {
  const agent = await signedIn(app);
  assert.equal((await agent.get(API + '/auth/me')).body.user.id, agent.user.id);
  const login = await agent.post(API + '/auth/login').send({ email: agent.user.email, password: 'travel123' });
  const oldCookie = login.headers['set-cookie'].at(-1).split(';')[0];
  await agent.post(API + '/auth/logout');
  assert.equal((await agent.get(API + '/auth/me')).body.user, null);
  // A copy of the old cookie does not work any more
  assert.equal((await request(app).get(API + '/auth/me').set('Cookie', oldCookie)).body.user, null);
});

test('an old session and a made-up cookie do not work', async () => {
  const agent = await signedIn(app);
  await pool.query(`UPDATE sessions SET expires_at = NOW() - INTERVAL '1 minute' WHERE user_id = $1`, [agent.user.id]);
  assert.equal((await agent.get(API + '/orders')).status, 401);
  assert.equal((await request(app).get(API + '/orders').set('Cookie', 'shop_session=made-up')).status, 401);
});

test('a removed admin loses access at once', async () => {
  const agent = await signedIn(app, 'admin');
  assert.equal((await agent.get(API + '/admin/orders')).status, 200);
  await pool.query(`UPDATE users SET role = 'customer' WHERE id = $1`, [agent.user.id]);
  assert.equal((await agent.get(API + '/admin/orders')).status, 403);
});

test('sign-up rules', async () => {
  const good = { name: "Anne O'Neil-Smith", email: 'anne@example.com', password: 'travel123' };
  const wrong = [{ email: 'not-an-email' }, { password: 'short1' }, { password: 'onlyletters' }, { password: 'a1' + 'é'.repeat(40) }, { name: 'A' }, { name: '<b>Bob</b>' }];
  for (const change of wrong) {
    assert.equal((await guest.post(API + '/auth/signup').send({ ...good, ...change })).status, 400, JSON.stringify(change));
  }
  // The same sign-up twice at the same moment makes one account and one clear message.
  const twice = await Promise.all([visitor(app), visitor(app)].map((v) => v.post(API + '/auth/signup').send({ ...good, role: 'admin' })));
  assert.deepEqual(twice.map((res) => res.status).sort(), [201, 400]);
  const saved = await pool.query(`SELECT role FROM users WHERE email = 'anne@example.com'`);
  assert.deepEqual(saved.rows, [{ role: 'customer' }]); // asking for the admin role does nothing
});

test('requests from other websites are refused', async () => {
  const body = { name: 'Test Kit', category: 'Other', priceCents: 100, stock: 1 };
  for (const origin of ['https://evil.example', 'http://shop.test.evil.example', 'null', '']) {
    const res = await admin.post(API + '/admin/products').set('Origin', origin).send(body);
    assert.equal(res.status, 403, 'origin ' + origin);
  }
  assert.equal((await request(app).post(API + '/auth/login').send({})).status, 403); // no origin at all

  const read = await guest.get(API + '/products').set('Origin', 'https://evil.example');
  assert.equal(read.headers['access-control-allow-origin'], undefined);
});

test('answers have security headers and are never stored', async () => {
  const res = await buyer.get(API + '/orders');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.ok(res.headers['content-security-policy']);
  assert.equal(res.headers['x-powered-by'], undefined);
  assert.equal(res.headers['cache-control'], 'no-store');
});

test('too many wrong passwords are stopped, right ones are not', async () => {
  const known = await signedIn(app);
  const tryLogin = (email, password) => visitor(app).post(API + '/auth/login').send({ email, password });

  for (let i = 0; i < 12; i++) {
    assert.equal((await tryLogin(known.user.email, 'travel123')).status, 200);
  }
  for (let i = 0; i < 10; i++) {
    assert.equal((await tryLogin(known.user.email, 'wrong1234')).status, 401);
  }
  const blocked = await tryLogin(known.user.email, 'travel123');
  assert.equal(blocked.status, 429);
  assert.match(blocked.body.message, /wait/);
  assert.equal((await tryLogin(buyer.user.email, 'travel123')).status, 200); // other people are not blocked
});

test('an unknown email takes as long as a wrong password', async () => {
  const time = async (email) => {
    const start = performance.now();
    const res = await guest.post(API + '/auth/login').send({ email, password: 'wrong1234' });
    assert.equal(res.body.message, 'Email or password is not correct.');
    return performance.now() - start;
  };
  const known = Math.min(await time(otherBuyer.user.email), await time(otherBuyer.user.email));
  const unknown = Math.min(await time('nobody@example.com'), await time('nobody@example.com'));
  assert.ok(unknown > known / 3, 'known ' + known + ' ms, unknown ' + unknown + ' ms');
});
