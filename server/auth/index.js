// The one place that knows who is signed in. The rest of the server only uses
// currentUser, requireUser and requireAdmin, and never cares how sign-in works.
//
// AUTH_MODE in server/.env picks how:
//   local    the shop's own accounts (now)
//   rerest   ReRest's sign-in (summer). See docs/CONNECT-TO-REREST.md

import settings from '../settings.js';
import { ShopError } from '../errors.js';
import * as local from './local.js';
import * as rerest from './rerest.js';

const mode = settings.authMode === 'rerest' ? rerest : local;

// The signed-in person { id, name, email, role }, or null for a guest.
// Asked once per request and then remembered on req.
export async function currentUser(req) {
  if (req.shopUser === undefined) {
    req.shopUser = await mode.currentUser(req);
  }
  return req.shopUser;
}

// Put this before a route that needs a signed-in person. The route can then use req.shopUser.
export async function requireUser(req, res, next) {
  const user = await currentUser(req);
  if (!user) {
    throw new ShopError(401, 'Please sign in first.');
  }
  next();
}

// Put this before a route that only an admin may use.
export async function requireAdmin(req, res, next) {
  const user = await currentUser(req);
  if (!user) {
    throw new ShopError(401, 'Please sign in first.');
  }
  if (user.role !== 'admin') {
    throw new ShopError(403, 'Only an admin can do this.');
  }
  next();
}
