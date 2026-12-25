// Order routes: list orders, get one, place an order and change its status.
// Placing an order saves the order, its items and the new stock in one transaction.

import express from 'express';
import pool, { inTransaction } from '../db.js';
import { checkAddress, checkItems, cleanAddress } from '../../shared/validate.js';
import { calculateTotals } from '../../shared/money.js';

const router = express.Router();

const STATUSES = ['pending', 'paid', 'shipped'];

// Makes an error that also has an HTTP status, like 404.
function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Puts the ship_ columns back together as one address object for React.
// Pending orders have no address yet, so they get null.
function addressFromRow(row) {
  if (row.ship_name === null) {
    return null;
  }
  return {
    name: row.ship_name,
    street: row.ship_street,
    apt: row.ship_apt || '',
    city: row.ship_city,
    state: row.ship_state,
    zip: row.ship_zip,
    country: row.ship_country,
  };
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
    shippingCents: row.shipping_cents,
    taxCents: row.tax_cents,
    address: addressFromRow(row),
    items: itemResult.rows
      .filter((item) => item.order_id === row.id)
      .map((item) => ({
        productId: item.product_id,
        name: item.name,
        priceCents: item.price_cents,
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
// Body: { userId, items: [{ productId, quantity }],
//         address: { name, street, apt, city, state, zip, country } }
router.post('/', async (req, res, next) => {
  const { userId, items, address } = req.body || {};

  // Check the request before we touch the database.
  if (!Number.isInteger(userId)) {
    return res.status(400).json({ message: 'Please sign in to place an order.' });
  }
  const itemsProblem = checkItems(items);
  if (itemsProblem) {
    return res.status(400).json({ message: itemsProblem });
  }
  const addressProblem = checkAddress(address);
  if (addressProblem) {
    return res.status(400).json({ message: addressProblem });
  }

  try {
    const orderId = await inTransaction((client) => saveOrder(client, userId, items, cleanAddress(address)));
    const orders = await loadOrders('WHERE o.id = $1', [orderId]);
    res.status(201).json(orders[0]);
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    next(error);
  }
});

// Saves the order and its items and takes them out of stock. Runs inside one transaction.
async function saveOrder(client, userId, items, ship) {
  const userResult = await client.query('SELECT id FROM users WHERE id = $1', [userId]);
  if (userResult.rows.length === 0) {
    throw httpError(404, 'Account not found. Please sign in again.');
  }

  // FOR UPDATE locks each product, so two orders cannot buy the last item at the same time.
  // Always in the same order (lowest id first): if two orders locked the same products
  // in a different order, each would wait for the other forever.
  const productIds = items.map((item) => item.productId);
  const productResult = await client.query(
    'SELECT id, name, price_cents, stock FROM products WHERE id = ANY($1) ORDER BY id FOR UPDATE',
    [productIds],
  );

  // Use the names and prices from the database, never from the browser.
  const lines = items.map((item) => {
    const product = productResult.rows.find((row) => row.id === item.productId);
    if (!product) {
      throw httpError(404, 'A product in your bag is no longer available.');
    }
    if (product.stock < item.quantity) {
      throw httpError(400, 'Only ' + product.stock + ' left of ' + product.name + '.');
    }
    return { productId: product.id, name: product.name, priceCents: product.price_cents, quantity: item.quantity };
  });
  const totals = calculateTotals(lines, ship.state);

  // The demo payment always goes through, so the order starts as paid.
  const orderResult = await client.query(
    `INSERT INTO orders (user_id, status, shipping_cents, tax_cents,
                         ship_name, ship_street, ship_apt, ship_city, ship_state, ship_zip, ship_country)
     VALUES ($1, 'paid', $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id`,
    [userId, totals.shippingCents, totals.taxCents, ship.name, ship.street, ship.apt || null, ship.city, ship.state, ship.zip, ship.country],
  );
  const orderId = orderResult.rows[0].id;

  // Save each item and take it out of stock.
  for (const line of lines) {
    await client.query(
      `INSERT INTO order_items (order_id, product_id, name, quantity, price_cents)
       VALUES ($1, $2, $3, $4, $5)`,
      [orderId, line.productId, line.name, line.quantity, line.priceCents],
    );
    await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [line.quantity, line.productId]);
  }
  return orderId;
}

// PATCH /api/orders/:id  Body: { status: 'shipped' }
router.patch('/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ message: 'Order id must be a number.' });
  }
  const status = (req.body || {}).status; // req.body is undefined when no JSON was sent
  if (!STATUSES.includes(status)) {
    return res.status(400).json({ message: 'Status must be pending, paid or shipped.' });
  }

  try {
    const result = await pool.query('UPDATE orders SET status = $1 WHERE id = $2 RETURNING id', [
      status,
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
