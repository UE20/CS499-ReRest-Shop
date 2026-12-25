// Every page on a phone, a tablet and a desktop: nothing too wide, big enough for fingers,
// and the automatic accessibility check (labels, contrast, headings and more) finds nothing.

import { readFileSync } from 'fs';
import { createRequire } from 'module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { address, openShop, open, signIn, pool } from './helpers.js';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const order = (await pool.query("SELECT id FROM orders WHERE status = 'paid' ORDER BY id LIMIT 1")).rows[0].id;

const guestPages = ['/', '/products', '/products?search=nothing-like-this', '/product/1', '/product/6', '/product/999', '/bag', '/signin', '/orders'];
const infoPages = ['/about', '/contact', '/faq', '/shipping', '/returns', '/terms', '/privacy', '/no-such-page', '/admin'];
const customerPages = ['/orders', '/orders/' + order, '/order-done/' + order, '/bag'];
const adminPages = ['/admin/products', '/admin/products/new', '/admin/products/1/edit', '/admin/orders', '/admin/orders/' + order, '/admin/discounts'];

// Buttons, links and boxes that are smaller than 44 px. Links inside a sentence are fine.
function smallTargets() {
  return [...document.querySelectorAll('a, button, input, select, textarea, summary')]
    .filter((element) => element.checkVisibility() && !element.closest('.visually-hidden, .skip-link, [aria-hidden="true"], .info-page p, .info-page li'))
    .filter((element) => element.tabIndex >= 0 && !element.disabled)
    .map((element) => ({ element: element.closest('.checkbox') || element }))
    .filter(({ element }) => element.getBoundingClientRect().height < 43.5)
    .map(({ element }) => element.tagName + ' "' + (element.textContent || element.id).trim().slice(0, 30) + '" ' + element.getBoundingClientRect().height);
}

async function checkPage(page, name) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(wide <= 0, name + ' is ' + wide + ' px too wide');
  assert.deepEqual(await page.evaluate(smallTargets), [], name);
  await page.evaluate(axe);
  const problems = await page.evaluate(async () => {
    const result = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] });
    return result.violations.map((rule) => rule.id + ': ' + rule.nodes.map((node) => node.target.join(' ') + ' ' + (node.any[0] || node.all[0] || {}).message).slice(0, 3).join(' | '));
  });
  assert.deepEqual(problems, [], name);
}

for (const width of [390, 834, 1440]) {
  const size = { viewport: { width, height: 900 }, reducedMotion: 'reduce' };

  async function checkAll(t, page, pages) {
    for (const path of pages) {
      await t.test(path + ' at ' + width, async () => {
        await open(page, path);
        await page.waitForLoadState('networkidle');
        await checkPage(page, path);
      });
    }
  }

  test('customer pages at ' + width + ' px', async (t) => {
    const page = await openShop(size);
    await checkAll(t, page, [...guestPages, ...infoPages]);
    await signIn(page);
    await open(page, '/product/1');
    await page.getByRole('button', { name: 'Add to bag' }).click();
    await page.getByText('View bag').waitFor();
    await checkPage(page, 'the note');
    await checkAll(t, page, customerPages);
    await page.getByRole('button', { name: 'Continue to secure payment' }).click();
    await page.getByRole('button', { name: 'Have a discount code?' }).click();
    await page.getByRole('button', { name: /^Pay \$/ }).click(); // shows the messages for empty boxes
    await checkPage(page, 'checkout');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Account menu' }).click();
    await checkPage(page, 'account menu');
  });

  test('admin pages at ' + width + ' px', async (t) => {
    const page = await openShop(size);
    await signIn(page, 'admin@example.com', 'admin12345');
    await checkAll(t, page, adminPages);
    await page.getByRole('button', { name: 'New code' }).click();
    await checkPage(page, 'new code');
  });
}

test('keyboard: pop-ups and the menu', async () => {
  const page = await openShop();
  await signIn(page);
  await open(page, '/product/1');
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await open(page, '/bag');
  const openButton = page.getByRole('button', { name: 'Continue to secure payment' });
  await openButton.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Secure checkout' });
  await dialog.waitFor();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    const isInside = await page.evaluate(() => document.activeElement === document.body || document.activeElement.closest('dialog') !== null);
    assert.ok(isInside, 'Tab ' + i + ' stays in the pop-up');
  }
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await openButton.evaluate((button) => button === document.activeElement), true);

  const menu = page.getByRole('button', { name: 'Account menu' });
  await menu.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Log out' }).waitFor();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Log out' }).waitFor({ state: 'hidden' });
  assert.equal(await menu.evaluate((button) => button === document.activeElement), true);
});

test('normal links: refresh, Back, old links and sign-in', async () => {
  const page = await openShop();
  await page.goto(address + '/shop/#/product/2'); // how links looked before
  await page.getByRole('heading', { name: 'Parent’s Everyday Kit' }).waitFor();
  assert.equal(page.url(), address + '/shop/product/2');
  await page.goto(address + '/shop/#/shop');
  await page.getByRole('heading', { name: 'The collection' }).waitFor();
  assert.equal(page.url(), address + '/shop/products');

  // Search and category stay after opening a product and going back
  await page.getByRole('button', { name: 'Wipes' }).click();
  await page.waitForURL('**/products?category=Wipes');
  await page.getByRole('link', { name: 'Pocket Wipes' }).click();
  await page.getByRole('heading', { name: 'Pocket Wipes', level: 1 }).waitFor();
  assert.equal(await page.title(), 'Pocket Wipes | ReRest Shop');
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'MAIN');
  await page.goBack();
  await page.getByText('1 product', { exact: true }).waitFor();
  await page.reload();
  await page.getByText('1 product', { exact: true }).waitFor();

  // Signing in goes back to the page before
  await open(page, '/orders');
  await page.locator('main').getByRole('link', { name: 'Sign in' }).click();
  await page.locator('input[type=email]').fill('customer@example.com');
  await page.locator('input[type=password]').fill('shop12345');
  await page.locator('form button[type=submit]').click();
  await page.getByRole('heading', { name: 'My orders' }).waitFor();
  assert.equal(page.url(), address + '/shop/orders');
  assert.deepEqual(page.problems.filter((text) => !text.includes('404')), []);
});

test('Google: product data is right, and the whole shop is hidden until launch', async () => {
  const page = await openShop();
  await open(page, '/product/1');
  const data = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  assert.deepEqual(
    [data['@type'], data.offers.price, data.offers.priceCurrency, data.offers.availability, data.offers.url],
    ['Product', '18.00', 'USD', 'https://schema.org/InStock', address + '/shop/product/1'],
  );
  assert.equal((await fetch(data.image[0])).status, 200);
  assert.equal('aggregateRating' in data, false); // no made-up reviews

  const robots = () => page.locator('meta[name=robots]').getAttribute('content');
  assert.equal(await robots(), 'all');
  await open(page, '/bag');
  await page.getByRole('heading', { name: 'Your bag' }).waitFor();
  assert.equal(await robots(), 'noindex');

  const answer = await fetch(address + '/shop/products');
  assert.equal(answer.status, 200);
  assert.equal(answer.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(answer.headers.get('cache-control'), 'no-cache');
  assert.equal((await fetch(address + '/shop/assets/missing.js')).status, 404);
});
