// The summer mode (AUTH_MODE=rerest), tried against a small fake ReRest. The real one is not connected.

import http from 'http';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { database, pool, visitor } from './helpers.js';

// The fake ReRest knows these cookies.
const people = {
  'rerest.session_token=ann': { id: 'abc123', name: 'Ann', email: 'Ann@example.com', role: 'user' },
  'rerest.session_token=boss': { id: 'boss1', name: 'Boss', email: 'boss@example.com', role: 'admin' },
  'rerest.session_token=staff': { id: 'staff1', name: 'Staff', email: 'staff@example.com', role: 'facilities' },
  'rerest.session_token=banned': { id: 'ban1', name: 'Ban', email: 'ban@example.com', role: 'admin', banned: true },
};
let isDown = false;
const fakeReRest = http.createServer((req, res) => {
  const user = req.url.startsWith('/api/auth/get-session') ? people[req.headers.cookie] : undefined;
  res.statusCode = isDown ? 500 : 200;
  res.end(JSON.stringify(user ? { session: { id: 's' }, user } : null));
});
await new Promise((resolve) => fakeReRest.listen(0, '127.0.0.1', resolve));
after(() => fakeReRest.close());

process.env.AUTH_MODE = 'rerest';
process.env.REREST_API_URL = 'http://127.0.0.1:' + fakeReRest.address().port;
// settings.js was already read by the helper, so change it there too.
const { default: settings } = await import('../settings.js');
settings.authMode = 'rerest';
settings.rerestApiUrl = process.env.REREST_API_URL;
const { createApp } = await import('../app.js');
const app = createApp(null);
await database.migrate();

const API = '/shop/api';
const as = (name) => visitor(app).set('Cookie', 'rerest.session_token=' + name);

test('ReRest says who is signed in, and the shop keeps one customer row', async () => {
  const first = await as('ann').get(API + '/auth/me');
  const second = await as('ann').get(API + '/auth/me');
  assert.equal(first.body.user.name, 'Ann');
  assert.equal(first.body.user.role, 'customer');
  assert.equal(first.body.user.id, second.body.user.id);
  const saved = await pool.query('SELECT rerest_user_id, email, password_hash FROM users');
  assert.deepEqual(saved.rows, [{ rerest_user_id: 'abc123', email: 'ann@example.com', password_hash: null }]);
});

test('only a ReRest admin is a shop admin', async () => {
  assert.equal((await as('boss').get(API + '/admin/orders')).status, 200);
  assert.equal((await as('staff').get(API + '/admin/orders')).status, 403);
  assert.equal((await as('ann').get(API + '/admin/orders')).status, 403);
  assert.equal((await as('banned').get(API + '/admin/orders')).status, 401);
  assert.equal((await as('unknown').get(API + '/admin/orders')).status, 401);
});

test('a shop account with the same email is not mixed up with a ReRest account', async () => {
  const local = await pool.query(
    `INSERT INTO users (name, email, password_hash) VALUES ('Old', 'boss@example.com', 'x') RETURNING id`,
  );
  const boss = await as('boss').get(API + '/auth/me');
  assert.notEqual(boss.body.user.id, local.rows[0].id);
});

test('the shop has no own sign-up or sign-in in this mode', async () => {
  for (const path of ['/auth/login', '/auth/signup', '/auth/logout']) {
    assert.equal((await visitor(app).post(API + path).send({})).status, 404);
  }
});

test('when ReRest does not answer, nobody is let in', async () => {
  isDown = true;
  const res = await as('boss').get(API + '/admin/orders');
  isDown = false;
  assert.equal(res.status, 503);
  assert.match(res.body.message, /not available/);
});
