// Product routes: list, get one, add, edit and delete.
// Every route runs a real SQL query on the products table.

import express from 'express';
import pool from '../db.js';
import { checkProduct, clean } from '../validate.js';

const router = express.Router();

// The values for INSERT and UPDATE, in the same order as $1 to $8.
// checkProduct has already run, and clean() trims the text.
function productValues(body) {
  return [
    clean(body.name),
    clean(body.category),
    Number(body.price),
    Number(body.stock),
    clean(body.image),
    clean(body.summary),
    clean(body.description),
    (body.includes || []).map((item) => item.trim()).filter((item) => item !== ''),
  ];
}

// GET /api/products
router.get('/', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM products ORDER BY id');
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// GET /api/products/:id
router.get('/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Product id must be a number.' });
  }

  try {
    const result = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// POST /api/products (admin adds a product)
router.post('/', async (req, res, next) => {
  const problem = checkProduct(req.body || {});
  if (problem) {
    return res.status(400).json({ message: problem });
  }

  try {
    const result = await pool.query(
      `INSERT INTO products (name, category, price, stock, image, summary, description, includes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      productValues(req.body),
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// PUT /api/products/:id (admin edits a product)
router.put('/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Product id must be a number.' });
  }
  const problem = checkProduct(req.body || {});
  if (problem) {
    return res.status(400).json({ message: problem });
  }

  try {
    const result = await pool.query(
      `UPDATE products
       SET name = $1, category = $2, price = $3, stock = $4, image = $5,
           summary = $6, description = $7, includes = $8
       WHERE id = $9
       RETURNING *`,
      [...productValues(req.body), id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/products/:id
// Old orders keep the item name and price because order_items saves them.
router.delete('/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Product id must be a number.' });
  }

  try {
    const result = await pool.query('DELETE FROM products WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    res.json({ message: 'Product deleted.' });
  } catch (error) {
    next(error);
  }
});

export default router;
