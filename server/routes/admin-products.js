// Admin: adding, editing and deleting products.

import pool from '../db.js';
import { ShopError } from '../errors.js';
import { readId } from '../read-id.js';
import { loadProducts } from '../products.js';
import { checkProduct, clean } from '../../shared/validate.js';

async function loadOne(id) {
  return (await loadProducts('WHERE products.id = $1', [id]))[0];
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
    product.stock,
    clean(product.summary),
    clean(product.description),
    (product.includes || []).map((item) => clean(item)).filter((item) => item !== ''),
  ];
}

export function addProductRoutes(router) {
  // POST /admin/products
  router.post('/products', async (req, res) => {
    const result = await pool.query(
      `INSERT INTO products (name, category, price_cents, stock, summary, description, includes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      readProduct(req.body),
    );
    res.status(201).json(await loadOne(result.rows[0].id));
  });

  // PUT /admin/products/:id
  router.put('/products/:id', async (req, res) => {
    const id = readId(req.params.id, 'Product not found.');
    const result = await pool.query(
      `UPDATE products
       SET name = $1, category = $2, price_cents = $3, stock = $4,
           summary = $5, description = $6, includes = $7
       WHERE id = $8
       RETURNING id`,
      [...readProduct(req.body), id],
    );
    if (result.rows.length === 0) {
      throw new ShopError(404, 'Product not found.');
    }
    res.json(await loadOne(id));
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
}
