// Every server setting, read from server/.env in one place.
// Other files import "settings" and never read process.env themselves.

import dotenv from 'dotenv';

dotenv.config({ path: import.meta.dirname + '/.env', quiet: true });

// Reads the settings and stops with a clear message if one is wrong.
// env is a parameter so the tests can try different values.
export function readSettings(env) {
  return {
    databaseUrl: env.DATABASE_URL || '',
    port: Number(env.PORT) || 3001,
    siteUrl: readSiteUrl(env.SITE_URL || 'http://localhost:5174'),
    trustProxy: Number(env.TRUST_PROXY) || 0,
    ...readAuth(env),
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
