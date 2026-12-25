// Admin: the photos of a product. Every route answers with the whole product.

import express from 'express';
import { inTransaction } from '../db.js';
import { ShopError } from '../errors.js';
import { readId } from '../read-id.js';
import { loadProducts } from '../products.js';
import { savePhoto, removePhotoFile } from '../photos/index.js';
import { MAX_PHOTO_MB, MAX_PHOTOS, PHOTO_TYPES } from '../../shared/photos.js';

const readBytes = express.raw({ type: PHOTO_TYPES, limit: MAX_PHOTO_MB * 1024 * 1024 });

// Reads the file into req.body. A file that is too big stops here.
function readPhoto(req, res, next) {
  readBytes(req, res, (error) => {
    if (error && error.status === 413) {
      return next(new ShopError(413, 'A photo can be at most ' + MAX_PHOTO_MB + ' MB.'));
    }
    next(error);
  });
}

// Locks the product, so two changes at once cannot mix up the order. Returns its photos in order.
async function lockPhotos(client, productId) {
  const product = await client.query('SELECT id FROM products WHERE id = $1 FOR UPDATE', [productId]);
  if (product.rows.length === 0) {
    throw new ShopError(404, 'Product not found.');
  }
  const photos = await client.query('SELECT * FROM product_photos WHERE product_id = $1 ORDER BY position, id', [productId]);
  return photos.rows;
}

// Numbers the photos 1, 2, 3...
async function saveOrder(client, photoIds) {
  for (const [index, id] of photoIds.entries()) {
    await client.query('UPDATE product_photos SET position = $1 WHERE id = $2', [index + 1, id]);
  }
}

async function sendProduct(res, id, status = 200) {
  res.status(status).json((await loadProducts('WHERE products.id = $1', [id]))[0]);
}

export function addPhotoRoutes(router) {
  // POST /admin/products/:id/photos  The body is the photo itself. It becomes the last photo.
  router.post('/products/:id/photos', readPhoto, async (req, res) => {
    const id = readId(req.params.id, 'Product not found.');
    await inTransaction((client) => lockPhotos(client, id)); // no product, no upload
    const saved = await savePhoto(req.body);
    try {
      await inTransaction(async (client) => {
        const photos = await lockPhotos(client, id);
        if (photos.length >= MAX_PHOTOS) {
          throw new ShopError(400, 'A product can have at most ' + MAX_PHOTOS + ' photos.');
        }
        await client.query(
          'INSERT INTO product_photos (product_id, position, storage, file, width) VALUES ($1, $2, $3, $4, $5)',
          [id, photos.length + 1, saved.storage, saved.file, saved.width],
        );
      });
    } catch (error) {
      await removePhotoFile(saved); // do not keep a file nobody uses
      throw error;
    }
    await sendProduct(res, id, 201);
  });

  // PUT /admin/products/:id/photos  Body: { photoIds: [3, 1, 2] }, all photos in the new order
  router.put('/products/:id/photos', async (req, res) => {
    const id = readId(req.params.id, 'Product not found.');
    const photoIds = (req.body || {}).photoIds;
    await inTransaction(async (client) => {
      const now = (await lockPhotos(client, id)).map((photo) => photo.id);
      const isSameSet =
        Array.isArray(photoIds) && photoIds.length === now.length && now.every((photoId) => photoIds.includes(photoId));
      if (!isSameSet) {
        throw new ShopError(409, 'The photos changed in the meantime. Please refresh the page.');
      }
      await saveOrder(client, photoIds);
    });
    await sendProduct(res, id);
  });

  // DELETE /admin/products/:id/photos/:photoId
  router.delete('/products/:id/photos/:photoId', async (req, res) => {
    const id = readId(req.params.id, 'Product not found.');
    const photoId = readId(req.params.photoId, 'Photo not found.');
    const removed = await inTransaction(async (client) => {
      const photos = await lockPhotos(client, id);
      const photo = photos.find((row) => row.id === photoId);
      if (!photo) {
        throw new ShopError(404, 'Photo not found.');
      }
      await client.query('DELETE FROM product_photos WHERE id = $1', [photoId]);
      await saveOrder(client, photos.filter((row) => row.id !== photoId).map((row) => row.id));
      return photo;
    });
    await removePhotoFile(removed);
    await sendProduct(res, id);
  });
}
