// Order routes: list orders, get one, place an order and change its status.
// Placing an order saves the order, its items and the new stock in one transaction.

import express from 'express';
import pool from '../db.js';

const router = express.Router();

// Same numbers as src/utils/price.js
const FREE_SHIPPING_MIN = 75;
const SHIPPING_COST = 4;
const TAX_RATE = 0.07;

const STATUSES = ['pending', 'paid', 'shipped'];

// Makes an error that also has an HTTP status, like 404.
function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Loads orders with their customer and items, in the shape React uses.
// whereText is extra SQL like "WHERE o.id = $1".
async function loadOrders(whereText, values) {
  const orderResult = await pool.query(
    `SELECT o.*, u.name AS customer_name, u.email AS customer_email
     FROM orders o
     JOIN users u ON u.id = o.user_id
     ${whereText}
     ORDER BY o.created_at DESC, o.id DESC`,
    values,
  );
  const orderIds = orderResult.rows.map((row) => row.id);

  // Get the items for all of these orders with one query.
  const itemResult = await pool.query(
    'SELECT * FROM order_items WHERE order_id = ANY($1) ORDER BY id',
    [orderIds],
  );

  return orderResult.rows.map((row) => ({
    id: row.id,
    number: 'RR-' + row.id,
    date: row.created_at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    status: row.status,
    shipping: row.shipping,
    tax: row.tax,
    address: row.address,
    items: itemResult.rows
      .filter((item) => item.order_id === row.id)
      .map((item) => ({
        productId: item.product_id,
        name: item.name,
        price: item.price_at_purchase,
        quantity: item.quantity,
      })),
  }));
}

// GET /api/orders (all orders for the admin) or /api/orders?email=... (my orders)
router.get('/', async (req, res, next) => {
  try {
    let orders;
    if (req.query.email) {
      orders = await loadOrders('WHERE u.email = $1', [req.query.email.trim().toLowerCase()]);
    } else {
      orders = await loadOrders('', []);
    }
    res.json(orders);
  } catch (error) {
    next(error);
  }
});

// GET /api/orders/:id
router.get('/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Order id must be a number.' });
  }

  try {
    const orders = await loadOrders('WHERE o.id = $1', [id]);
    if (orders.length === 0) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    res.json(orders[0]);
  } catch (error) {
    next(error);
  }
});

// POST /api/orders
// Body: { userId, items: [{ productId, quantity }], address: ['Name', 'Street', ...] }
router.post('/', async (req, res, next) => {
  const { userId, items, address } = req.body;

  // Check the request before we touch the database.
  if (!Number.isInteger(userId)) {
    return res.status(400).json({ message: 'Please sign in to place an order.' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Your bag is empty.' });
  }
  for (const item of items) {
    if (!Number.isInteger(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1) {
      return res.status(400).json({ message: 'Each item needs a product id and a quantity of 1 or more.' });
    }
  }
  if (!Array.isArray(address) || address.length === 0 || address.some((line) => !line || line.trim() === '')) {
    return res.status(400).json({ message: 'Please fill in the delivery address.' });
  }

  // One client for the whole transaction, so all queries run together.
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userResult = await client.query('SELECT id FROM users WHERE id = $1', [userId]);
    if (userResult.rows.length === 0) {
      throw httpError(404, 'Account not found. Please sign in again.');
    }

    // Look up each product. FOR UPDATE locks the row so two orders
    // cannot buy the last item at the same time.
    let subtotal = 0;
    const lines = [];
    for (const item of items) {
      const productResult = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [
        item.productId,
      ]);
      const product = productResult.rows[0];
      if (!product) {
        throw httpError(404, 'A product in your bag is no longer available.');
      }
      if (product.stock < item.quantity) {
        throw httpError(400, 'Only ' + product.stock + ' left of ' + product.name + '.');
      }
      // Use the price from the database, not from the browser.
      subtotal += product.price * item.quantity;
      lines.push({ product: product, quantity: item.quantity });
    }

    const shipping = subtotal >= FREE_SHIPPING_MIN ? 0 : SHIPPING_COST;
    const tax = Math.round(subtotal * TAX_RATE * 100) / 100;

    // The demo payment always goes through, so the order starts as paid.
    const orderResult = await client.query(
      `INSERT INTO orders (user_id, status, shipping, tax, address)
       VALUES ($1, 'paid', $2, $3, $4)
       RETURNING id`,
      [userId, shipping, tax, address.map((line) => line.trim())],
    );
    const orderId = orderResult.rows[0].id;

    // Save each item and take it out of stock.
    for (const line of lines) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, name, quantity, price_at_purchase)
         VALUES ($1, $2, $3, $4, $5)`,
        [orderId, line.product.id, line.product.name, line.quantity, line.product.price],
      );
      await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [
        line.quantity,
        line.product.id,
      ]);
    }

    await client.query('COMMIT');

    const orders = await loadOrders('WHERE o.id = $1', [orderId]);
    res.status(201).json(orders[0]);
  } catch (error) {
    // Something failed, so undo everything from this order.
    await client.query('ROLLBACK');
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    next(error);
  } finally {
    client.release();
  }
});

// PATCH /api/orders/:id  Body: { status: 'shipped' }
router.patch('/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Order id must be a number.' });
  }
  if (!STATUSES.includes(req.body.status)) {
    return res.status(400).json({ message: 'Status must be pending, paid or shipped.' });
  }

  try {
    const result = await pool.query('UPDATE orders SET status = $1 WHERE id = $2 RETURNING id', [
      req.body.status,
      id,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    const orders = await loadOrders('WHERE o.id = $1', [id]);
    res.json(orders[0]);
  } catch (error) {
    next(error);
  }
});

export default router;
