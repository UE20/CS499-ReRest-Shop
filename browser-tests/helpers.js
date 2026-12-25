// Starts the whole shop for a browser test: the built site, the real server, a pretend Stripe
// and a throwaway database on this computer. It needs Google Chrome, but no keys and no internet.

import http from 'http';
import { after } from 'node:test';
import { chromium } from 'playwright-core';

// Take a free port first, because the server must know its own address when it starts.
const server = http.createServer();
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
export const address = 'http://127.0.0.1:' + server.address().port;
process.env.TEST_SITE_URL = address;

const { database, pool } = await import('../server/tests/helpers.js');
const { default: express } = await import('express');
const { createApp } = await import('../server/app.js');
const { makeFakeStripe } = await import('../server/fake-stripe/client.js');
const { fakeStripePage } = await import('../server/fake-stripe/page.js');

await database.migrate();
await database.seedProducts();
await database.addDemoData();

export const stripe = makeFakeStripe(address + '/fake-stripe/');
const app = express();
app.use('/fake-stripe', fakeStripePage(stripe, address));
app.use(createApp(stripe));
server.on('request', app);

const browser = await chromium.launch({ channel: 'chrome' });
after(async () => {
  await browser.close();
  server.closeAllConnections();
  server.close();
});

export { pool, database };

// Opens the shop like a new visitor. page.problems collects every error the page has.
export async function openShop(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.problems = [];
  page.on('pageerror', (error) => page.problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && page.problems.push(message.text()));
  return page;
}

export const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

// path is like "/bag"
export const open = (page, path) => page.goto(address + '/shop/#' + path);

export async function signIn(page, email = 'customer@example.com', password = 'shop12345') {
  await open(page, '/signin');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.locator('form button[type=submit]').click();
  await page.getByRole('button', { name: 'Account menu' }).waitFor();
}
