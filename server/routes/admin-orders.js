// Admin: every order, its status and tracking number, and the sales totals.

import pool from '../db.js';
import { ShopError } from '../errors.js';
import { readId } from '../read-id.js';
import { loadOrders } from '../orders.js';
import { sendWaitingEmails } from '../emails/index.js';
import { checkShipping, clean } from '../../shared/validate.js';

export function addOrderRoutes(router) {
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

  // PATCH /admin/orders/:id  Body: { status, carrier, trackingNumber }
  // status is paid, packed, shipped or delivered. An order that is not paid, canceled or refunded
  // cannot change here. Stripe's messages decide those.
  router.patch('/orders/:id', async (req, res) => {
    const id = readId(req.params.id, 'Order not found.');
    const values = req.body || {};
    const problem = checkShipping(values);
    if (problem) {
      throw new ShopError(400, problem);
    }
    const trackingNumber = clean(values.trackingNumber);
    const result = await pool.query(
      `UPDATE orders
       SET status = $1,
           carrier = $2,
           tracking_number = $3,
           packed_at = CASE WHEN $1 IN ('packed', 'shipped', 'delivered') THEN COALESCE(packed_at, NOW()) END,
           shipped_at = CASE WHEN $1 IN ('shipped', 'delivered') THEN COALESCE(shipped_at, NOW()) END,
           delivered_at = CASE WHEN $1 = 'delivered' THEN COALESCE(delivered_at, NOW()) END
       WHERE id = $4 AND status IN ('paid', 'packed', 'shipped', 'delivered')
       RETURNING id`,
      [values.status, trackingNumber ? values.carrier : null, trackingNumber || null, id],
    );
    const orders = await loadOrders('WHERE o.id = $1', [id]);
    if (orders.length === 0) {
      throw new ShopError(404, 'Order not found.');
    }
    if (result.rows.length === 0) {
      throw new ShopError(400, 'Only a paid order can be packed or shipped.');
    }
    sendWaitingEmails(); // "Your order is on its way". The admin does not have to wait for it.
    res.json(orders[0]);
  });

  // GET /admin/sales -> { day, week, month, all }, each { orders, cents }
  // Money that was given back is already taken off.
  router.get('/sales', async (req, res) => {
    const result = await pool.query(
      `SELECT COALESCE(paid_at, created_at) AS sold_at, total_cents - refunded_cents AS cents
       FROM orders WHERE status NOT IN ('pending', 'canceled') AND total_cents IS NOT NULL`,
    );
    const since = (days) => {
      const start = Date.now() - days * 24 * 60 * 60 * 1000;
      const sales = result.rows.filter((row) => row.sold_at.getTime() >= start);
      return { orders: sales.length, cents: sales.reduce((sum, row) => sum + row.cents, 0) };
    };
    res.json({ day: since(1), week: since(7), month: since(30), all: since(Infinity) });
  });
}
