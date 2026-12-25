// The products everyone can see. Hidden ones are only in the admin. Changing them is in admin-products.js.

import express from 'express';
import { ShopError } from '../errors.js';
import { readId } from '../read-id.js';
import { loadProducts } from '../products.js';

const router = express.Router();

// GET /products
router.get('/', async (req, res) => {
  res.json(await loadProducts('WHERE NOT products.is_hidden'));
});

// GET /products/:id
router.get('/:id', async (req, res) => {
  const id = readId(req.params.id, 'Product not found.');
  const products = await loadProducts('WHERE products.id = $1 AND NOT products.is_hidden', [id]);
  if (products.length === 0) {
    throw new ShopError(404, 'Product not found.');
  }
  res.json(products[0]);
});

export default router;
