// The products everyone can see. Changing them is in admin.js.

import express from 'express';
import pool from '../db.js';
import { ShopError } from '../errors.js';
import { readId } from '../read-id.js';
import { productFromRow } from '../products.js';

const router = express.Router();

// GET /products
router.get('/', async (req, res) => {
  const result = await pool.query('SELECT * FROM products ORDER BY id');
  res.json(result.rows.map(productFromRow));
});

// GET /products/:id
router.get('/:id', async (req, res) => {
  const id = readId(req.params.id, 'Product not found.');
  const result = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
  if (result.rows.length === 0) {
    throw new ShopError(404, 'Product not found.');
  }
  res.json(productFromRow(result.rows[0]));
});

export default router;
