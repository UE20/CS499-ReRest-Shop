// A whole purchase in the browser, with a discount code and a pretend Stripe.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openShop, open, phone, signIn } from './helpers.js';

const money = (text) => Math.round(Number(text.match(/\$([\d.]+)/)[1]) * 100);

async function fillAddress(page) {
  await page.locator('#ship-street').fill('1800 Lincoln Ave');
  await page.locator('#ship-city').fill('Evansville');
  await page.locator('#ship-state').fill('Indiana');
  await page.locator('#ship-zip').fill('47722');
}

async function goToCheckout(page) {
  await open(page, '/product/5');
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await page.getByText('View bag').click();
  await page.getByRole('button', { name: 'Continue to secure payment' }).click();
}

for (const [device, options] of [['desktop', {}], ['phone', phone]]) {
  test('buying with a code on a ' + device, async () => {
    const page = await openShop(options);
    await signIn(page);
    await goToCheckout(page);
    await fillAddress(page);
    const total = page.locator('.summary-total').last();
    const pay = page.getByRole('button', { name: /^Pay \$/ });
    const before = money(await total.textContent());

    // A wrong code, then the right one with Enter. Enter must not press Pay.
    await page.getByRole('button', { name: 'Have a discount code?' }).click();
    const field = page.getByLabel('Discount code');
    await field.fill('WRONG');
    await page.getByRole('button', { name: 'Apply' }).click();
    await page.getByText("This code isn't valid.").waitFor();
    assert.equal(money(await total.textContent()), before);
    await field.fill('test10');
    await field.press('Enter');
    await page.getByText('You save $0.60').waitFor();
    assert.equal(money(await total.textContent()), before - 60);

    // Remove and apply again
    await page.getByRole('button', { name: 'Remove code TEST10' }).click();
    assert.equal(money(await total.textContent()), before);
    await page.getByRole('button', { name: 'Have a discount code?' }).click();
    await field.fill('TEST10');
    await page.getByRole('button', { name: 'Apply' }).click();
    await page.getByText('You save $0.60').waitFor();
    const shown = money(await pay.textContent());

    // The same total on Stripe, on the confirmation page and in the order
    await pay.click();
    await page.getByRole('heading', { name: 'Pretend Stripe' }).waitFor();
    assert.equal(money(await page.getByText(/^Total/).textContent()), shown);
    await page.getByRole('button', { name: /^Pay \$/ }).click();
    await page.getByRole('heading', { name: /ready for your next trip/ }).waitFor();
    assert.equal(money(await total.textContent()), shown);
    await page.getByText('Code TEST10').waitFor();
    await page.getByText('View order').click();
    await page.getByText('Payment confirmed').waitFor();
    assert.equal(money(await total.textContent()), shown);
    await page.getByText('Code TEST10').waitFor();
    assert.equal(await page.locator('.bag-count').textContent(), '(0)');

    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.equal(sideways, 0);
    assert.deepEqual(page.problems.filter((text) => !text.includes('404')), []); // the wrong code is a 404
  });
}

test('the admin makes a code, and a customer uses it', async () => {
  const admin = await openShop();
  await signIn(admin, 'admin@example.com', 'admin12345');
  await open(admin, '/admin/discounts');
  await admin.getByRole('button', { name: 'New code' }).click();
  await admin.getByLabel('Code', { exact: true }).fill('three-off');
  await admin.getByLabel('Type').selectOption('amount');
  await admin.getByLabel('Dollars off').fill('3');
  await admin.getByLabel(/Maximum uses/).fill('1');
  await admin.getByLabel(/End date/).fill('2099-12-31');
  await admin.getByRole('button', { name: 'Create code' }).click();
  const row = admin.locator('tr', { hasText: 'THREE-OFF' });
  await row.waitFor();
  assert.match(await row.textContent(), /\$3\.00.*Once per customer · Until Dec 31, 2099.*0 of 1.*On/);

  const page = await openShop();
  await signIn(page);
  await goToCheckout(page);
  await fillAddress(page);
  await page.getByRole('button', { name: 'Have a discount code?' }).click();
  await page.getByLabel('Discount code').fill('THREE-OFF');
  await page.getByRole('button', { name: 'Apply' }).click();
  await page.getByText('You save $3.00').waitFor();
  await page.getByRole('button', { name: /^Pay \$/ }).click();
  await page.getByRole('heading', { name: 'Pretend Stripe' }).waitFor();
  await page.getByRole('button', { name: /^Pay \$/ }).click();
  await page.getByRole('heading', { name: /ready for your next trip/ }).waitFor();

  await admin.reload();
  await row.waitFor();
  assert.match(await row.textContent(), /1 of 1.*Used up/);
  await open(admin, '/admin/orders');
  await admin.getByRole('button', { name: /^View order/ }).first().click();
  await admin.getByText('Code THREE-OFF').waitFor();
  assert.deepEqual([...admin.problems, ...page.problems], []);
});
