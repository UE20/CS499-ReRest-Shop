// Things around buying: a bag that says what changed, hiding a product, and sending an order.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openShop, open, signIn, pool } from './helpers.js';

const setProduct = (id, changes) =>
  pool.query('UPDATE products SET price_cents = $2, stock = $3, is_hidden = $4 WHERE id = $1', [id, ...changes]);

test('the bag is saved, and says when the price, the stock or the product changed', async () => {
  const before = (await pool.query('SELECT price_cents, stock, is_hidden FROM products WHERE id = 5')).rows[0];
  const page = await openShop();
  await signIn(page);
  await open(page, '/product/5');
  await page.getByRole('button', { name: 'Increase quantity' }).click();
  await page.getByRole('button', { name: 'Increase quantity' }).click();
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await page.locator('.bag-count', { hasText: '(3)' }).waitFor();
  const checkout = page.getByRole('button', { name: 'Continue to secure payment' });

  try {
    await setProduct(5, [before.price_cents + 100, 2, false]);
    await open(page, '/bag');
    await page.reload();
    await page.getByText(/The price changed from \$/).waitFor();
    await page.getByText('Only 2 left.').waitFor();
    assert.equal(await checkout.isDisabled(), true);
    await page.getByRole('button', { name: 'Change to 2' }).click();
    assert.equal(await checkout.isDisabled(), false);

    await setProduct(5, [before.price_cents, 0, false]);
    await page.reload();
    await page.getByText(/Out of stock now/).waitFor();
    assert.equal(await checkout.isDisabled(), true);

    await setProduct(5, [before.price_cents, 5, true]);
    await page.reload();
    await page.getByText(/One item in your bag is not sold any more/).waitFor();
    await page.getByText(/Your bag is empty/).waitFor();
  } finally {
    await setProduct(5, [before.price_cents, before.stock, before.is_hidden]);
  }
  assert.deepEqual(page.problems, []);
});

test('back from Stripe without paying: the last item is still yours to buy', async () => {
  const before = (await pool.query('SELECT price_cents, stock, is_hidden FROM products WHERE id = 7')).rows[0];
  await setProduct(7, [before.price_cents, 1, false]);
  const page = await openShop();
  await signIn(page);
  await open(page, '/product/7');
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await page.locator('.bag-count', { hasText: '(1)' }).waitFor();
  await open(page, '/bag');
  await page.getByRole('button', { name: 'Continue to secure payment' }).click();
  await page.locator('#ship-street').fill('1 Main St');
  await page.locator('#ship-city').fill('Evansville');
  await page.locator('#ship-state').fill('IN');
  await page.locator('#ship-zip').fill('47722');
  await page.getByRole('button', { name: /^Pay \$/ }).click();
  await page.getByRole('heading', { name: 'Pretend Stripe' }).waitFor();
  assert.equal((await pool.query('SELECT stock FROM products WHERE id = 7')).rows[0].stock, 0); // held

  await open(page, '/bag'); // not with Stripe's own "Back" link, so the shop still holds the item
  const checkout = page.getByRole('button', { name: 'Continue to secure payment' });
  await page.waitForFunction(() => !document.body.textContent.includes('Out of stock now'));
  assert.equal(await checkout.isDisabled(), false);
  await pool.query('UPDATE products SET stock = $1 WHERE id = 7', [before.stock]);
});

test('the admin hides a product, and packs and ships an order the customer can follow', async () => {
  const admin = await openShop();
  await signIn(admin, 'admin@example.com', 'admin12345');
  await open(admin, '/admin/products');
  const name = (await pool.query('SELECT name FROM products WHERE id = 8')).rows[0].name;
  await admin.getByRole('button', { name: 'Hide ' + name }).click();
  await admin.getByText('is hidden from the shop now').waitFor();
  const guest = await openShop();
  await open(guest, '/product/8');
  await guest.getByText('This product is not available').waitFor();
  await admin.getByRole('button', { name: 'Show ' + name }).click();
  await admin.getByText('is in the shop again').waitFor();

  // A paid demo order of the demo customer
  const order = (await pool.query("SELECT id FROM orders WHERE status = 'paid' ORDER BY id LIMIT 1")).rows[0];
  await open(admin, '/admin/orders/' + order.id);
  await admin.getByLabel('Order status').selectOption('shipped');
  await admin.getByLabel('Tracking number (optional)').fill('1Z999AA10123456784');
  await admin.getByLabel('Carrier').selectOption('UPS');
  await admin.getByRole('button', { name: 'Update order' }).click();
  await admin.getByText('Order updated.').waitFor();
  await admin.getByText('Payment confirmed · Shipped').waitFor();

  const customer = await openShop();
  await signIn(customer);
  await open(customer, '/orders/' + order.id);
  await customer.getByText('UPS · 1Z999AA10123456784').waitFor();
  const link = customer.getByRole('link', { name: /Track your package/ });
  assert.equal(await link.getAttribute('href'), 'https://www.ups.com/track?tracknum=1Z999AA10123456784');
  assert.deepEqual([...admin.problems, ...customer.problems], []);
});
