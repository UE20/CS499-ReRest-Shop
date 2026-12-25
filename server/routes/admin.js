// Everything only an admin can do. All paths here start with /admin.

import express from 'express';
import pool from '../db.js';
import { ShopError } from '../errors.js';
import { readId } from '../read-id.js';
import { requireAdmin } from '../auth/index.js';
import { productFromRow } from '../products.js';
import { loadOrders } from '../orders.js';
import { checkProduct, clean } from '../../shared/validate.js';

const router = express.Router();

// This runs before every route in this file, so a new route can never be left open by mistake.
router.use(requireAdmin);

// ---------- Products ----------

// Checks the product and returns the values for INSERT and UPDATE, in the same order as $1 to $8.
function readProduct(body) {
  const product = body || {}; // body is undefined when no JSON was sent
  const problem = checkProduct(product);
  if (problem) {
    throw new ShopError(400, problem);
  }
  return [
    clean(product.name),
    clean(product.category),
    product.priceCents,
    product.stock,
    clean(product.image),
    clean(product.summary),
    clean(product.description),
    (product.includes || []).map((item) => clean(item)).filter((item) => item !== ''),
  ];
}

// POST /admin/products
router.post('/products', async (req, res) => {
  const result = await pool.query(
    `INSERT INTO products (name, category, price_cents, stock, image, summary, description, includes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    readProduct(req.body),
  );
  res.status(201).json(productFromRow(result.rows[0]));
});

// PUT /admin/products/:id
router.put('/products/:id', async (req, res) => {
  const id = readId(req.params.id, 'Product not found.');
  const result = await pool.query(
    `UPDATE products
     SET name = $1, category = $2, price_cents = $3, stock = $4, image = $5,
         summary = $6, description = $7, includes = $8
     WHERE id = $9
     RETURNING *`,
    [...readProduct(req.body), id],
  );
  if (result.rows.length === 0) {
    throw new ShopError(404, 'Product not found.');
  }
  res.json(productFromRow(result.rows[0]));
});

// DELETE /admin/products/:id
// Old orders keep the item name and price because order_items saves them.
router.delete('/products/:id', async (req, res) => {
  const id = readId(req.params.id, 'Product not found.');
  const result = await pool.query('DELETE FROM products WHERE id = $1 RETURNING id', [id]);
  if (result.rows.length === 0) {
    throw new ShopError(404, 'Product not found.');
  }
  res.json({ message: 'Product deleted.' });
});

// ---------- Orders ----------

// GET /admin/orders
router.get('/orders', async (req, res) => {
  res.json(await loadOrders('', []));
});

// GET /admin/orders/:id
router.get('/orders/:id', async (req, res) => {
  const id = readId(req.params.id, 'Order not found.');
  const orders = await loadOrders('WHERE o.id = $1', [id]);
  if (orders.length === 0) {
    throw new ShopError(404, 'Order not found.');
  }
  res.json(orders[0]);
});

// PATCH /admin/orders/:id  Body: { status: 'paid' or 'shipped' }
// Only an order that is already paid can change here. Stripe's messages decide the rest.
router.patch('/orders/:id', async (req, res) => {
  const id = readId(req.params.id, 'Order not found.');
  const status = (req.body || {}).status;
  if (status !== 'paid' && status !== 'shipped') {
    throw new ShopError(400, 'Status must be paid or shipped.');
  }
  const result = await pool.query(
    `UPDATE orders SET status = $1 WHERE id = $2 AND status IN ('paid', 'shipped') RETURNING id`,
    [status, id],
  );
  const orders = await loadOrders('WHERE o.id = $1', [id]);
  if (orders.length === 0) {
    throw new ShopError(404, 'Order not found.');
  }
  if (result.rows.length === 0) {
    throw new ShopError(400, 'Only a paid order can be marked as shipped.');
  }
  res.json(orders[0]);
});

export default router;
