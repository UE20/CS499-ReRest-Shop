// Orders of the signed-in person. Nobody can see another person's order here, not even an admin.
// Admins use admin.js.

import express from 'express';
import { inTransaction } from '../db.js';
import { ShopError } from '../errors.js';
import { readId } from '../read-id.js';
import { requireUser } from '../auth/index.js';
import { checkoutLimit } from '../security.js';
import { loadOrders } from '../orders.js';
import { checkAddress, checkItems, cleanAddress } from '../../shared/validate.js';
import { calculateTotals } from '../../shared/money.js';

const router = express.Router();

router.use(requireUser);

// GET /orders (my orders)
router.get('/', async (req, res) => {
  res.json(await loadOrders('WHERE o.user_id = $1', [req.shopUser.id]));
});

// GET /orders/:id
// Someone else's order gets the same answer as an order that does not exist.
router.get('/:id', async (req, res) => {
  const id = readId(req.params.id, 'Order not found.');
  const orders = await loadOrders('WHERE o.id = $1 AND o.user_id = $2', [id, req.shopUser.id]);
  if (orders.length === 0) {
    throw new ShopError(404, 'Order not found.');
  }
  res.json(orders[0]);
});

// POST /orders  Body: { items: [{ productId, quantity }], address: { name, street, apt, city, state, zip } }
router.post('/', checkoutLimit, async (req, res) => {
  const { items, address } = req.body || {};
  const problem = checkItems(items) || checkAddress(address);
  if (problem) {
    throw new ShopError(400, problem);
  }
  const orderId = await inTransaction((client) => saveOrder(client, req.shopUser.id, items, cleanAddress(address)));
  const orders = await loadOrders('WHERE o.id = $1', [orderId]);
  res.status(201).json(orders[0]);
});

// Saves the order and its items and takes them out of stock. Runs inside one transaction.
async function saveOrder(client, userId, items, ship) {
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
      throw new ShopError(404, 'A product in your bag is no longer available.');
    }
    if (product.stock < item.quantity) {
      throw new ShopError(400, 'Only ' + product.stock + ' left of ' + product.name + '.');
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

export default router;
