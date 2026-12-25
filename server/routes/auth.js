// Sign up, sign in, sign out and "who am I".
// Express 5 sends an error from an async route to the error handler in app.js by itself.

import express from 'express';
import settings from '../settings.js';
import { ShopError } from '../errors.js';
import { currentUser } from '../auth/index.js';
import { signUp, checkPassword, startSession, endSession } from '../auth/local.js';
import { signInLimit, signInAddressLimit, signUpLimit } from '../security.js';
import { checkLogIn, checkSignUp, clean } from '../../shared/validate.js';

const router = express.Router();

// GET /auth/me -> { user: {...} } or { user: null } for a guest
router.get('/me', async (req, res) => {
  res.json({ user: await currentUser(req) });
});

// The routes below are only for the shop's own accounts.
// In rerest mode people sign in on ReRest, so these are closed.
router.use((req, res, next) => {
  if (settings.authMode !== 'local') {
    throw new ShopError(404, 'Please sign in on ReRest.');
  }
  next();
});

// POST /auth/login  Body: { email, password }
router.post('/login', signInAddressLimit, signInLimit, async (req, res) => {
  const body = req.body || {}; // req.body is undefined when no JSON was sent
  const problem = checkLogIn(body.email, body.password);
  if (problem) {
    throw new ShopError(400, problem);
  }
  const user = await checkPassword(clean(body.email).toLowerCase(), body.password);
  await startSession(req, res, user.id);
  res.json({ user: user });
});

// POST /auth/signup  Body: { name, email, password }. New accounts are always customers.
router.post('/signup', signUpLimit, async (req, res) => {
  const body = req.body || {};
  const problem = checkSignUp(body.name, body.email, body.password);
  if (problem) {
    throw new ShopError(400, problem);
  }
  const user = await signUp(clean(body.name), clean(body.email).toLowerCase(), body.password);
  await startSession(req, res, user.id);
  res.status(201).json({ user: user });
});

// POST /auth/logout
router.post('/logout', async (req, res) => {
  await endSession(req, res);
  res.json({ user: null });
});

export default router;
