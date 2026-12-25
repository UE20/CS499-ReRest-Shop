// Admin: every order, and its status.

import pool from '../db.js';
import { ShopError } from '../errors.js';
import { readId } from '../read-id.js';
import { loadOrders } from '../orders.js';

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
}
