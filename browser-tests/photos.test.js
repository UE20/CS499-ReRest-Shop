// One photo: nothing happens on hover. Two photos: a soft fade, that starts by itself after an upload in the admin.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { openShop, open, phone, signIn } from './helpers.js';

const card = (page, name) => page.locator('.product-card').filter({ has: page.getByRole('heading', { name, exact: true }) });
const secondOpacity = (photo) => photo.locator('.second-photo').evaluate((img) => Number(getComputedStyle(img).opacity));
const file = async (color) => ({
  name: color + '.png',
  mimeType: 'image/png',
  buffer: await sharp({ create: { width: 900, height: 700, channels: 3, background: color } }).png().toBuffer(),
});

const pixels = async (photo) => sharp(await photo.screenshot()).removeAlpha().raw().toBuffer();

// What a person really sees: the color in the middle of the photo.
async function middleColor(page, photo) {
  const box = await photo.boundingBox();
  const shot = await page.screenshot({ clip: { x: box.x + box.width / 2, y: box.y + box.height / 2, width: 4, height: 4 } });
  const { data } = await sharp(shot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return [data[0], data[1], data[2]];
}

test('with one photo, hovering changes nothing at all', async () => {
  const page = await openShop();
  await open(page, '/products');
  const photo = card(page, 'Travel Pouch').locator('.product-card-photo');
  await photo.scrollIntoViewIfNeeded();
  await photo.locator('img').first().evaluate((img) => img.decode());
  assert.equal(await photo.locator('img').count(), 1);
  await page.mouse.move(2, 400);
  const before = await pixels(photo);
  await photo.hover();
  for (const wait of [50, 150, 300]) {
    await page.waitForTimeout(wait);
    const now = await pixels(photo);
    // Chrome itself draws the same thing with differences of 1. A zoom or a blink is much more than 3.
    const biggest = now.reduce((max, value, i) => Math.max(max, Math.abs(value - before[i])), 0);
    assert.ok(biggest <= 3, 'the photo stays the same: ' + biggest);
  }
  assert.deepEqual(page.problems, []);
});

test('the admin uploads, reorders and removes photos, and the fade starts by itself', async () => {
  const admin = await openShop();
  await signIn(admin, 'admin@example.com', 'admin12345');
  await open(admin, '/admin/products/4/edit');
  const items = admin.locator('.photo-item');
  await admin.locator('#photo-files').setInputFiles({ name: 'a.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') });
  await admin.getByText('please choose a JPG, PNG or WebP photo').waitFor();
  await admin.locator('#photo-files').setInputFiles([await file('red'), await file('blue')]);
  await items.nth(2).waitFor();
  await admin.getByText('Photo added.').waitFor();
  await admin.getByRole('button', { name: 'Move photo 3 up' }).click(); // blue is photo 2 now
  await admin.getByText('New order saved.').waitFor();

  const shopper = await openShop();
  await open(shopper, '/products');
  const photo = card(shopper, 'Travel Pouch').locator('.product-card-photo');
  await photo.scrollIntoViewIfNeeded();
  await photo.locator('.card-photos-fade').waitFor(); // photo 2 loaded before anybody hovered
  await shopper.mouse.move(2, 400);
  assert.equal(await secondOpacity(photo), 0);
  const [firstBox, secondBox] = await Promise.all([0, 1].map((i) => photo.locator('img').nth(i).boundingBox()));
  assert.deepEqual(firstBox, secondBox); // same size, same place

  // Write down the opacity on every frame for one second, so a slow computer cannot change the result.
  const frames = photo.locator('.second-photo').evaluate(
    (image) =>
      new Promise((resolve) => {
        const seen = [];
        const start = performance.now();
        const look = () => {
          seen.push(Number(getComputedStyle(image).opacity));
          if (performance.now() - start < 1000) {
            requestAnimationFrame(look);
          } else {
            resolve(seen);
          }
        };
        look();
      }),
  );
  await photo.hover();
  const halfway = (await frames).find((opacity) => opacity > 0 && opacity < 1);
  assert.ok(halfway !== undefined, 'it fades and does not jump');
  await shopper.waitForTimeout(400);
  const [red, green, blue] = await middleColor(shopper, photo);
  assert.ok(blue > 230 && red < 25 && green < 25, 'photo 2 is on the screen: ' + [red, green, blue]);
  await shopper.mouse.move(2, 400);
  await shopper.waitForTimeout(450);
  assert.equal(await secondOpacity(photo), 0);

  // "Reduce motion": photo 2 shows at once, without a fade
  await shopper.emulateMedia({ reducedMotion: 'reduce' });
  await photo.hover();
  assert.equal(await secondOpacity(photo), 1);

  await admin.getByRole('button', { name: 'Remove photo 2' }).click();
  await admin.getByRole('button', { name: 'Remove photo', exact: true }).click();
  await admin.getByText('Photo removed.').waitFor();
  assert.equal(await items.count(), 2);
  assert.deepEqual([...admin.problems, ...shopper.problems], []);
});

test('phone: photo 1 on the card, and all photos by swiping on the product page', async () => {
  const page = await openShop(phone);
  await open(page, '/products');
  await card(page, 'Travel Pouch').locator('img').first().waitFor();
  assert.equal(await card(page, 'Travel Pouch').locator('img').count(), 1);

  await open(page, '/product/4');
  const row = page.locator('.gallery-row');
  await page.getByText('1 / 2').waitFor();
  assert.equal(await row.locator('img').count(), 2);
  const box = await row.boundingBox();
  const finger = await page.context().newCDPSession(page);
  await finger.send('Input.synthesizeScrollGesture', { x: box.x + box.width / 2, y: box.y + 100, xDistance: -260, yDistance: 0, speed: 1200 });
  await page.getByText('2 / 2').waitFor();
  await page.waitForTimeout(400);
  assert.equal(await row.evaluate((el) => el.scrollLeft % el.clientWidth), 0); // stops on a whole photo
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.equal(sideways, 0);
  await page.getByRole('button', { name: 'Show photo 1 of 2' }).click();
  await page.getByText('1 / 2').waitFor();
  assert.deepEqual(page.problems, []);
});
