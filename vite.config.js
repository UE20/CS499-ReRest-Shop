// Settings for Vite, the tool that runs and builds the React app.

import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { BASE_PATH } from './shared/shop-config.js';

export default defineConfig(({ mode }) => {
  // Only PORT and SITE_URL are read from server/.env here. Secret keys never reach the browser.
  const env = loadEnv(mode, 'server', ['PORT', 'SITE_URL']);
  const siteUrl = new URL(env.SITE_URL || 'http://localhost:5174');

  // The API answers under the same address as the site, so the sign-in cookie works
  // and no other website needs permission to call it.
  const apiProxy = { [BASE_PATH + '/api']: 'http://localhost:' + (env.PORT || 3001) };

  // On this computer, use the port from SITE_URL. If it is taken, stop instead of picking another one.
  const port = Number(siteUrl.port) || 5174;

  return {
    plugins: [react()],
    base: BASE_PATH + '/',
    server: { port: port, strictPort: true, proxy: apiProxy },
    preview: { port: port, strictPort: true, proxy: apiProxy },
  };
});
