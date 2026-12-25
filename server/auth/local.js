// Sign-in with the shop's own accounts (AUTH_MODE=local).
// The browser gets a random secret code in a cookie. The sessions table says who it belongs to.

import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import pool from '../db.js';
import settings from '../settings.js';
import { ShopError } from '../errors.js';
import { BASE_PATH } from '../../shared/shop-config.js';

const COOKIE_NAME = 'shop_session';
const SESSION_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

// Compared when the email is unknown, so a wrong email takes as long as a wrong password
// and nobody can find out who has an account.
const FAKE_HASH = bcrypt.hashSync('nobody has this password', 10);

const cookieOptions = {
  httpOnly: true, // JavaScript in the page cannot read it
  secure: settings.siteUrl.startsWith('https://'), // only sent over https on the real site
  sameSite: 'lax', // other websites cannot use it to change anything
  path: BASE_PATH,
};

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// Finds our cookie in the Cookie header, like "a=1; shop_session=abc".
function readToken(req) {
  const parts = (req.get('cookie') || '').split(';').map((part) => part.trim());
  const ours = parts.find((part) => part.startsWith(COOKIE_NAME + '='));
  return ours ? ours.slice(COOKIE_NAME.length + 1) : '';
}

function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}

// The role is read from the database every time, so a removed admin loses access at once.
export async function currentUser(req) {
  const token = readToken(req);
  if (!token) {
    return null;
  }
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, u.role
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
    [hashToken(token)],
  );
  return result.rows.length > 0 ? publicUser(result.rows[0]) : null;
}

export async function signUp(name, email, password) {
  const passwordHash = await bcrypt.hash(password, 10);
  // ON CONFLICT: if the email is taken (even by a request at the same moment), nothing is added.
  const result = await pool.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'customer')
     ON CONFLICT (email) WHERE rerest_user_id IS NULL DO NOTHING
     RETURNING *`,
    [name, email, passwordHash],
  );
  if (result.rows.length === 0) {
    throw new ShopError(400, 'An account with this email already exists. Please sign in.');
  }
  return publicUser(result.rows[0]);
}

export async function checkPassword(email, password) {
  const result = await pool.query('SELECT * FROM users WHERE email = $1 AND rerest_user_id IS NULL', [email]);
  const user = result.rows[0];
  const passwordIsRight = await bcrypt.compare(password, user ? user.password_hash : FAKE_HASH);
  if (!user || !passwordIsRight) {
    throw new ShopError(401, 'Email or password is not correct.');
  }
  return publicUser(user);
}

// Makes a new session and puts its secret code in the cookie.
export async function startSession(req, res, userId) {
  await endSession(req, res); // an old session on this browser ends first
  await pool.query('DELETE FROM sessions WHERE expires_at < NOW()'); // clean up sessions that ran out

  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);
  await pool.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [
    hashToken(token),
    userId,
    expiresAt,
  ]);
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, expires: expiresAt });
}

export async function endSession(req, res) {
  const token = readToken(req);
  if (token) {
    await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
  }
  res.clearCookie(COOKIE_NAME, cookieOptions);
}
