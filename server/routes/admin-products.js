// Admin: adding and editing products. A product is hidden and never deleted, so nothing is lost.

import pool from '../db.js';
import { ShopError } from '../errors.js';
import { readId } from '../read-id.js';
import { loadProducts } from '../products.js';
import { checkProduct, clean } from '../../shared/validate.js';

// Answers with one product, also when it is hidden.
async function sendProduct(res, id, status = 200) {
  const products = await loadProducts('WHERE products.id = $1', [id]);
  if (products.length === 0) {
    throw new ShopError(404, 'Product not found.');
  }
  res.status(status).json(products[0]);
}

// Checks the product and returns the values for INSERT and UPDATE, in the same order as $1 to $7.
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
    clean(product.summary),
    clean(product.description),
    (product.includes || []).map((item) => clean(item)).filter((item) => item !== ''),
    product.isHidden,
  ];
}

export function addProductRoutes(router) {
  // GET /admin/products, with the hidden ones
  router.get('/products', async (req, res) => {
    res.json(await loadProducts());
  });

  // GET /admin/products/:id
  router.get('/products/:id', async (req, res) => {
    await sendProduct(res, readId(req.params.id, 'Product not found.'));
  });

  // POST /admin/products  Body: the product, with its first stock
  router.post('/products', async (req, res) => {
    const values = readProduct(req.body);
    if (req.body.stockChange < 0) {
      throw new ShopError(400, 'Stock must be a whole number from 0 to 10000.');
    }
    const result = await pool.query(
      `INSERT INTO products (name, category, price_cents, summary, description, includes, is_hidden, stock)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [...values, req.body.stockChange],
    );
    await sendProduct(res, result.rows[0].id, 201);
  });

  // PUT /admin/products/:id  Body: the product
  // stockChange is how many came in (+5) or went out (-2), and not the new number. While the admin
  // was typing, a customer may have bought one. A new number would bring that item back by mistake.
  router.put('/products/:id', async (req, res) => {
    const id = readId(req.params.id, 'Product not found.');
    const result = await pool.query(
      `UPDATE products
       SET name = $1, category = $2, price_cents = $3, summary = $4, description = $5, includes = $6, is_hidden = $7,
           stock = stock + $8
       WHERE id = $9 AND stock + $8 BETWEEN 0 AND 10000
       RETURNING id`,
      [...readProduct(req.body), req.body.stockChange, id],
    );
    if (result.rows.length === 0) {
      const exists = await pool.query('SELECT stock FROM products WHERE id = $1', [id]);
      throw exists.rows.length === 0
        ? new ShopError(404, 'Product not found.')
        : new ShopError(409, 'Someone just bought this product. There are ' + exists.rows[0].stock + ' left. Please check the stock again.');
    }
    await sendProduct(res, id);
  });

  // PATCH /admin/products/:id  Body: { isHidden: true or false }
  router.patch('/products/:id', async (req, res) => {
    const id = readId(req.params.id, 'Product not found.');
    const isHidden = (req.body || {}).isHidden;
    if (typeof isHidden !== 'boolean') {
      throw new ShopError(400, 'Please choose to show or hide the product.');
    }
    await pool.query('UPDATE products SET is_hidden = $1 WHERE id = $2', [isHidden, id]);
    await sendProduct(res, id);
  });
}
