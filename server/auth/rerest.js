// Sign-in with ReRest's own accounts (AUTH_MODE=rerest). Off until summer.
//
// The shop is on the same site as ReRest, so the browser sends ReRest's sign-in cookie to the shop too.
// The shop server passes that cookie to ReRest and asks "who is this?".
// It never trusts a name, an email or a role that comes from the browser.

import pool from '../db.js';
import settings from '../settings.js';
import { ShopError } from '../errors.js';

export async function currentUser(req) {
  const cookie = req.get('cookie');
  if (!cookie) {
    return null;
  }
  const person = await askReRest(cookie, req.ip);
  if (!person || person.banned) {
    return null;
  }
  const id = await findOrAddCustomer(person);
  // Only ReRest's admins are shop admins. Everyone else is a customer.
  return { id: id, name: person.name, email: person.email, role: person.role === 'admin' ? 'admin' : 'customer' };
}

async function askReRest(cookie, visitorAddress) {
  try {
    const response = await fetch(
      settings.rerestApiUrl + '/api/auth/get-session?disableCookieCache=true&disableRefresh=true',
      // The visitor's address goes along, because ReRest limits requests per address.
      { headers: { cookie: cookie, 'x-forwarded-for': visitorAddress }, signal: AbortSignal.timeout(5000) },
    );
    if (!response.ok) {
      throw new Error('ReRest answered ' + response.status);
    }
    const data = await response.json(); // null when nobody is signed in
    return data && data.user ? data.user : null;
  } catch (error) {
    console.error('Could not ask ReRest who is signed in: ' + error.message);
    throw new ShopError(503, 'Sign-in is not available right now. Please try again in a moment.');
  }
}

// Orders need a shop customer number, so each ReRest account gets one row here, with no password.
// It is found by the ReRest id only. Matching by email could give someone another person's orders.
async function findOrAddCustomer(person) {
  const email = person.email.toLowerCase();
  const found = await pool.query('SELECT id, name, email FROM users WHERE rerest_user_id = $1', [person.id]);
  const row = found.rows[0];
  if (row && row.name === person.name && row.email === email) {
    return row.id;
  }
  const saved = await pool.query(
    `INSERT INTO users (name, email, rerest_user_id) VALUES ($1, $2, $3)
     ON CONFLICT (rerest_user_id) DO UPDATE SET name = EXCLUDED.name, email = EXCLUDED.email
     RETURNING id`,
    [person.name, email, person.id],
  );
  return saved.rows[0].id;
}
