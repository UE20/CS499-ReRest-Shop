// Product photos: uploading, checking, order, removing, and the switch to Cloudinary.

import crypto from 'crypto';
import fs from 'fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { database, pool, visitor, signedIn } from './helpers.js';

const { default: settings } = await import('../settings.js');
const { createApp } = await import('../app.js');
const app = createApp(null);
await database.migrate();
await database.seedProducts();

const API = '/shop/api';
const guest = visitor(app);
const admin = await signedIn(app, 'admin');

// A picture of one color. type is 'jpeg', 'png' or 'webp'.
const picture = (color, type = 'jpeg', width = 1600) =>
  sharp({ create: { width, height: Math.round(width / 2), channels: 3, background: color } })[type]().toBuffer();
const upload = (id, bytes, type = 'image/jpeg') =>
  admin.post(API + '/admin/products/' + id + '/photos').set('Content-Type', type).send(bytes);
const photosOf = async (id) => (await guest.get(API + '/products/' + id)).body.photos;
const files = () => fs.readdirSync(settings.uploadsFolder);

test('every product starts with its one photo from the class version', async () => {
  const list = (await guest.get(API + '/products')).body;
  assert.deepEqual(list.map((product) => product.photos.length), [1, 1, 1, 1, 1, 1, 1, 1]);
  assert.equal(list[3].photos[0].small, 'images/products/travel-pouch.jpg');
});

test('an uploaded photo becomes the last one, in a small and a large size', async () => {
  for (const [type, mime] of [['jpeg', 'image/jpeg'], ['png', 'image/png'], ['webp', 'image/webp']]) {
    assert.equal((await upload(4, await picture('#263069', type), mime)).status, 201, type);
  }
  const photos = await photosOf(4);
  assert.equal(photos.length, 4);
  const answers = await Promise.all(['small', 'large'].map((size) => guest.get('/shop/' + photos[1][size]).buffer()));
  const widths = await Promise.all(answers.map(async (res) => (await sharp(res.body).metadata()).width));
  assert.deepEqual(widths, [480, 1200]);
  assert.equal(photos[1].width, 1200);
  assert.equal(answers[0].headers['content-type'], 'image/webp');
  assert.match(answers[0].headers['cache-control'], /immutable/);
  assert.ok(answers[0].body.length < 30000);
});

test('hidden details like the place are removed, and a sideways phone photo is turned', async () => {
  const sideways = await sharp(await picture('red', 'jpeg', 800))
    .withExif({ IFD0: { Copyright: 'secret place' } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
  await upload(5, sideways);
  const photo = (await photosOf(5))[1];
  const saved = await sharp((await guest.get('/shop/' + photo.large).buffer()).body).metadata();
  assert.deepEqual([saved.width, saved.height, saved.exif], [400, 800, undefined]);
});

test('other files are refused, whatever they say they are', async () => {
  const before = files().length;
  const wrong = [
    [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'image/jpeg'],
    [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/svg+xml'],
    [Buffer.from('<?php echo 1;'), 'image/png'],
    [await sharp(await picture('red', 'png', 50)).gif().toBuffer(), 'image/gif'],
    [await sharp(await picture('red', 'png', 50)).gif().toBuffer(), 'image/jpeg'],
    [Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(500)]), 'image/jpeg'], // starts like a JPG, but is not
    [Buffer.alloc(0), 'image/jpeg'],
  ];
  for (const [bytes, type] of wrong) {
    const res = await upload(4, bytes, type);
    assert.equal(res.status, 400, type + ' ' + bytes.toString('latin1', 0, 12));
    assert.match(res.body.message, /photo/);
  }
  const tooBig = await upload(4, Buffer.alloc(10 * 1024 * 1024 + 1, 1));
  assert.equal(tooBig.status, 413);
  assert.equal(tooBig.body.message, 'A photo can be at most 10 MB.');
  assert.equal(files().length, before);
});

test('only an admin can upload', async () => {
  const bytes = await picture('red', 'jpeg', 50);
  const path = API + '/admin/products/4/photos';
  assert.equal((await guest.post(path).set('Content-Type', 'image/jpeg').send(bytes)).status, 401);
  assert.equal((await (await signedIn(app)).post(path).set('Content-Type', 'image/jpeg').send(bytes)).status, 403);
  assert.equal((await upload(99999, bytes)).status, 404);
});

test('photos can be put in another order', async () => {
  const ids = (await photosOf(4)).map((photo) => photo.id);
  const newOrder = [ids[2], ids[0], ids[3], ids[1]];
  const path = API + '/admin/products/4/photos';
  assert.deepEqual((await admin.put(path).send({ photoIds: newOrder })).body.photos.map((photo) => photo.id), newOrder);

  const otherProduct = (await photosOf(1))[0].id;
  for (const photoIds of [ids.slice(1), [...ids, otherProduct], [ids[0], ids[0], ids[1], ids[2]], 'x', undefined]) {
    assert.equal((await admin.put(path).send({ photoIds })).status, 409, JSON.stringify(photoIds));
  }
  assert.deepEqual((await photosOf(4)).map((photo) => photo.id), newOrder);
});

test('a removed photo is gone, also the files, and the others move up', async () => {
  const before = await photosOf(4);
  const count = files().length;
  const path = API + '/admin/products/4/photos/';
  assert.equal((await admin.delete(path + (await photosOf(1))[0].id)).status, 404); // a photo of another product
  assert.equal((await admin.delete(path + before[0].id)).status, 200);
  assert.deepEqual(await photosOf(4), before.slice(1));
  assert.equal(files().length, count - 2);
  assert.equal((await guest.get('/shop/' + before[0].small)).status, 404);
  const positions = await pool.query('SELECT position FROM product_photos WHERE product_id = 4 ORDER BY position');
  assert.deepEqual(positions.rows.map((row) => row.position), [1, 2, 3]);
});

test('uploads at the same moment never go over the most photos possible', async () => {
  const bytes = await picture('green', 'jpeg', 60);
  const answers = await Promise.all(Array.from({ length: 10 }, () => upload(8, bytes)));
  assert.equal(answers.filter((res) => res.status === 201).length, 7);
  const positions = await pool.query('SELECT position FROM product_photos WHERE product_id = 8 ORDER BY position');
  assert.deepEqual(positions.rows.map((row) => row.position), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('with the three keys, new photos go to Cloudinary and old ones keep working', async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (address, options) => {
    calls.push({ address, form: Object.fromEntries(options.body) });
    return new Response('{}', { status: calls.length === 3 ? 500 : 200 });
  };
  settings.cloudinary = { cloudName: 'mycloud', apiKey: 'key1', apiSecret: 'very-secret' };
  try {
    const res = await upload(7, await picture('blue', 'png', 100), 'image/png');
    assert.equal(res.status, 201);
    const { form, address } = calls[0];
    assert.equal(address, 'https://api.cloudinary.com/v1_1/mycloud/image/upload');
    const text = 'public_id=' + form.public_id + '&timestamp=' + form.timestamp + 'very-secret';
    assert.equal(form.signature, crypto.createHash('sha1').update(text).digest('hex'));
    assert.equal(JSON.stringify([form, res.body]).includes('very-secret'), false);
    const photo = res.body.photos[1];
    assert.equal(photo.small, 'https://res.cloudinary.com/mycloud/image/upload/c_limit,w_480,f_auto,q_auto/' + form.public_id);

    await admin.delete(API + '/admin/products/7/photos/' + photo.id);
    assert.equal(calls[1].address, 'https://api.cloudinary.com/v1_1/mycloud/image/destroy');
    assert.equal(calls[1].form.public_id, form.public_id);

    // Cloudinary has a problem: a clear message, and no broken photo in the shop
    assert.equal((await upload(7, await picture('blue', 'png', 100), 'image/png')).status, 502);
    assert.equal((await photosOf(7)).length, 1);
  } finally {
    globalThis.fetch = realFetch;
    settings.cloudinary = null;
  }
  assert.equal((await guest.get('/shop/' + (await photosOf(4))[1].small)).status, 200);
});
