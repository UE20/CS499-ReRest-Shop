// Adding to the bag, without a pop-up.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openShop, open, phone, pool } from './helpers.js';

const card = (page, name) => page.locator('.product-card').filter({ has: page.getByRole('heading', { name, exact: true }) });

for (const [device, options] of [['desktop', {}], ['phone', phone]]) {
  test('add to bag on a ' + device, async () => {
    const page = await openShop(options);
    await open(page, '/products');
    const button = card(page, 'Pocket Wipes').getByRole('button', { name: /Add to bag|Added/ });
    const note = page.locator('.bag-note');

    await button.click();
    await note.waitFor();
    assert.equal(await button.textContent(), 'Added ✓');
    assert.equal(await page.locator('dialog, [role=dialog]').count(), 0); // no pop-up
    assert.equal(await page.locator('.bag-count').textContent(), '(1)');
    assert.match(await page.locator('.bag-note-area').textContent(), /Added to your bag/); // screen readers hear this

    // Where it is: under the bag icon on desktop, at the bottom on a phone, always inside the screen
    const box = await note.boundingBox();
    const screen = page.viewportSize();
    assert.ok(box.x >= 0 && box.x + box.width <= screen.width);
    assert.ok(device === 'phone' ? box.y > screen.height * 0.8 : box.y < 200, 'note at ' + box.y);

    // The page still works under it, and a second add does not make a second note
    await card(page, 'Travel Pouch').getByRole('button', { name: 'Add to bag' }).click();
    assert.equal(await note.count(), 1);
    assert.equal(await page.locator('.bag-count').textContent(), '(2)');

    await page.waitForTimeout(1700);
    assert.equal(await button.textContent(), 'Add to bag');
    await page.mouse.move(5, 500);
    await note.waitFor({ state: 'detached', timeout: 3000 }); // closes by itself

    await button.click();
    await note.getByText('View bag').click();
    await page.getByRole('heading', { name: 'Your bag' }).waitFor();
    assert.equal(await note.count(), 0);
    assert.deepEqual(page.problems, []);
  });
}

test('"Only 2 left" shows next to the button, not in a pop-up', async () => {
  await pool.query('UPDATE products SET stock = 2 WHERE id = 7');
  const page = await openShop();
  await open(page, '/products');
  const seatCovers = card(page, 'Seat Covers');
  const button = seatCovers.getByRole('button', { name: /Add to bag|Added/ });
  await button.click();
  await button.click();
  await button.click();
  assert.equal(await seatCovers.getByRole('alert').textContent(), 'Only 2 left, and you have 2 in your bag.');
  assert.equal(await button.textContent(), 'Add to bag');
  assert.equal(await page.locator('.bag-count').textContent(), '(2)');

  await open(page, '/product/7');
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await page.getByRole('alert').waitFor();
  assert.deepEqual(page.problems, []);
});
