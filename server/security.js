// Protection for the whole API: safe headers, no requests from other websites, and limits.

import helmet from 'helmet';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import settings from './settings.js';
import { clean } from '../shared/validate.js';

const MINUTE = 60 * 1000;

// Headers that tell the browser to be strict. Scripts may only come from our own site.
// HSTS (always use https) is only for the shop's own address and not for its subdomains,
// because the shop shares its domain with ReRest.
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      imgSrc: ["'self'", 'data:', 'https:'], // https for Cloudinary
      styleSrc: ["'self'"],
      fontSrc: ["'self'"],
      // Only on https. On this computer (http) it would break the site in Safari.
      upgradeInsecureRequests: settings.siteUrl.startsWith('https://') ? [] : null,
    },
  },
  strictTransportSecurity: settings.siteUrl.startsWith('https://')
    ? { maxAge: 180 * 24 * 60 * 60, includeSubDomains: false }
    : false,
});

// Tells Google and other search engines to stay away until ALLOW_SEARCH_ENGINES=true.
export function searchEngines(req, res, next) {
  if (!settings.allowSearchEngines) {
    res.set('X-Robots-Tag', 'noindex, nofollow');
  }
  next();
}

// The answers are about one person or change often, so nobody should keep a copy.
export function neverCache(req, res, next) {
  res.set('Cache-Control', 'no-store');
  next();
}

// Every change (POST, PUT, PATCH, DELETE) must come from our own site.
// Browsers always say where such a request comes from, and a website cannot fake it.
// We also send no CORS headers at all, so other websites cannot read our answers.
export function onlyFromOurSite(req, res, next) {
  const onlyReads = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (!onlyReads && req.get('origin') !== settings.siteUrl) {
    return res.status(403).json({ message: 'This request did not come from the shop. Please open the shop and try again.' });
  }
  next();
}

// ---------- Limits ----------
// The counts are kept in memory, so they start again when the server restarts.

function makeLimit(options) {
  return rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many tries. Please wait a few minutes and try again.' },
    ...options,
  });
}

// 10 wrong passwords for one email from one address in 15 minutes. Right ones do not count.
export const signInLimit = makeLimit({
  windowMs: 15 * MINUTE,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => ipKeyGenerator(req.ip) + ' ' + clean((req.body || {}).email).toLowerCase(),
});

// 100 wrong tries from one address, whatever the email. It is high because
// many people can share one address, like on campus Wi-Fi.
export const signInAddressLimit = makeLimit({ windowMs: 15 * MINUTE, limit: 100, skipSuccessfulRequests: true });

export const signUpLimit = makeLimit({ windowMs: 60 * MINUTE, limit: 20 });

// Per person, because checkout needs a signed-in account.
export const checkoutLimit = makeLimit({
  windowMs: 10 * MINUTE,
  limit: 20,
  keyGenerator: (req) => 'user ' + req.shopUser.id,
});

// ---------- Discount codes ----------
// Wrong codes only: 404 is the answer to a code that does not exist (discounts.js). Everything else does not count.
const countWrongCodes = {
  windowMs: 15 * MINUTE,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode !== 404,
  skip: (req) => !(req.body || {}).discountCode, // a checkout without a code
};

// 10 wrong codes per person, and 40 per address for someone who makes many accounts.
export const codeLimit = makeLimit({ ...countWrongCodes, limit: 10, keyGenerator: (req) => 'user ' + req.shopUser.id });
export const codeAddressLimit = makeLimit({ ...countWrongCodes, limit: 40 });
