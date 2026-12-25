// Every server setting, read from server/.env in one place.
// Other files import "settings" and never read process.env themselves.

import path from 'path';
import dotenv from 'dotenv';
import { TAX_DECIDED } from '../shared/shop-config.js';

dotenv.config({ path: import.meta.dirname + '/.env', quiet: true });

// Reads the settings and stops with a clear message if one is wrong.
// env is a parameter so the tests can try different values.
// taxDecided is one too, and normally comes from shared/shop-config.js.
export function readSettings(env, taxDecided = TAX_DECIDED) {
  return {
    databaseUrl: env.DATABASE_URL || '',
    port: Number(env.PORT) || 3001,
    siteUrl: readSiteUrl(env.SITE_URL || 'http://localhost:5174'),
    trustProxy: Number(env.TRUST_PROXY) || 0,
    allowSearchEngines: env.ALLOW_SEARCH_ENGINES === 'true',
    ...readAuth(env),
    ...readStripe(env, taxDecided),
    cloudinary: readCloudinary(env),
    ...readEmail(env),
    uploadsFolder: path.resolve(import.meta.dirname, env.UPLOADS_FOLDER || 'uploads'),
  };
}

// AUTH_MODE is "local" now and "rerest" in summer.
function readAuth(env) {
  const authMode = env.AUTH_MODE || 'local';
  if (authMode !== 'local' && authMode !== 'rerest') {
    throw new Error('AUTH_MODE must be local or rerest');
  }
  if (authMode === 'rerest' && !env.REREST_API_URL) {
    throw new Error('AUTH_MODE=rerest also needs REREST_API_URL, the address of the ReRest server');
  }
  return { authMode: authMode, rerestApiUrl: (env.REREST_API_URL || '').replace(/\/+$/, '') };
}

// Stripe's keys. Empty is fine: the shop runs and payments are off.
// The messages never show the key itself.
function readStripe(env, taxDecided) {
  const secretKey = (env.STRIPE_SECRET_KEY || '').trim();
  const webhookSecret = (env.STRIPE_WEBHOOK_SECRET || '').trim();
  const isLive = /^(sk|rk)_live_/.test(secretKey);

  if (secretKey && !isLive && !/^(sk|rk)_test_/.test(secretKey)) {
    throw new Error('STRIPE_SECRET_KEY must be a secret key. It starts with sk_test_');
  }
  if (webhookSecret && !webhookSecret.startsWith('whsec_')) {
    throw new Error('STRIPE_WEBHOOK_SECRET must start with whsec_');
  }
  // Real money needs three things on purpose, so it can never start by accident.
  if (isLive && env.ALLOW_LIVE_PAYMENTS !== 'true') {
    throw new Error('This is a LIVE Stripe key (real money). Use a test key, or set ALLOW_LIVE_PAYMENTS=true when the shop opens');
  }
  if (isLive && !taxDecided) {
    throw new Error('Live payments are blocked until sales tax is decided. See shared/shop-config.js');
  }
  if (isLive && !(env.SITE_URL || '').startsWith('https://')) {
    throw new Error('Live payments need SITE_URL to start with https://');
  }
  return { stripeSecretKey: secretKey, stripeWebhookSecret: webhookSecret, stripeIsLive: isLive };
}

// Cloudinary keeps the product photos. null = no keys, so photos are saved in uploadsFolder.
function readCloudinary(env) {
  const keys = { cloudName: env.CLOUDINARY_CLOUD_NAME, apiKey: env.CLOUDINARY_API_KEY, apiSecret: env.CLOUDINARY_API_SECRET };
  const filled = Object.values(keys).filter((value) => value);
  if (filled.length === 0) {
    return null;
  }
  if (filled.length < 3) {
    throw new Error('Cloudinary needs all three: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET');
  }
  return keys;
}

// Resend sends the emails. Empty = no emails.
function readEmail(env) {
  if (env.RESEND_API_KEY && !env.EMAIL_FROM) {
    throw new Error('RESEND_API_KEY also needs EMAIL_FROM, like "ReRest Shop <orders@your-domain>"');
  }
  return { resendApiKey: env.RESEND_API_KEY || '', emailFrom: env.EMAIL_FROM || '' };
}

// SITE_URL is the only place with the site address, like https://example.com (without /shop).
function readSiteUrl(text) {
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new Error('SITE_URL must be a web address like https://example.com');
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('SITE_URL must be only the address, like https://example.com (without /shop at the end)');
  }
  return url.origin; // no "/" at the end
}

const settings = readSettings(process.env);

export default settings;
