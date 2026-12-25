// Orders of the signed-in person. Nobody can see another person's order here, not even an admin.
// Admins use admin.js. New orders are made in checkout.js.

import express from 'express';
import { ShopError } from '../errors.js';
import { readId } from '../read-id.js';
import { requireUser } from '../auth/index.js';
import { loadOrders, forCustomer } from '../orders.js';

const router = express.Router();

router.use(requireUser);

// GET /orders (my orders)
router.get('/', async (req, res) => {
  const orders = await loadOrders('WHERE o.user_id = $1', [req.shopUser.id]);
  res.json(orders.map(forCustomer));
});

// GET /orders/:id
// Someone else's order gets the same answer as an order that does not exist.
router.get('/:id', async (req, res) => {
  const id = readId(req.params.id, 'Order not found.');
  const orders = await loadOrders('WHERE o.id = $1 AND o.user_id = $2', [id, req.shopUser.id]);
  if (orders.length === 0) {
    throw new ShopError(404, 'Order not found.');
  }
  res.json(forCustomer(orders[0]));
});

export default router;
