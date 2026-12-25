// Starting and canceling a payment.

import express from 'express';
import pool from '../db.js';
import { ShopError } from '../errors.js';
import { readId } from '../read-id.js';
import { requireUser } from '../auth/index.js';
import { checkoutLimit, codeLimit, codeAddressLimit } from '../security.js';
import { applyDiscount, startCheckout, stopCheckout } from '../payments/checkout.js';
import { checkAddress, checkItems, cleanAddress } from '../../shared/validate.js';

// stripe is null when there are no keys in server/.env.
export default function checkoutRoutes(stripe) {
  const router = express.Router();

  // GET /checkout -> { payments: 'off', 'test' or 'live' }
  router.get('/', (req, res) => {
    let payments = 'off';
    if (stripe) {
      payments = stripe.isLive ? 'live' : 'test';
    }
    res.json({ payments: payments });
  });

  // POST /checkout/discount -> { code, kind, value }  Body: { discountCode, items }
  router.post('/discount', requireUser, codeAddressLimit, codeLimit, async (req, res) => {
    const { discountCode, items } = req.body || {};
    const problem = checkItems(items) || (discountCode ? '' : 'Please enter a code.');
    if (problem) {
      throw new ShopError(400, problem);
    }
    res.json(await applyDiscount(req.shopUser, discountCode, items));
  });

  // POST /checkout -> { orderId, url }. The browser then goes to url, which is Stripe's page.
  // Body: { items: [{ productId, quantity }], address: { name, street, apt, city, state, zip }, checkoutKey,
  //         discountCode (optional), shownTotalCents (the total on the customer's page) }
  router.post('/', requireUser, checkoutLimit, codeAddressLimit, codeLimit, async (req, res) => {
    const { items, address, checkoutKey, discountCode, shownTotalCents } = req.body || {};
    const problem = checkItems(items) || checkAddress(address);
    if (problem) {
      throw new ShopError(400, problem);
    }
    if (typeof checkoutKey !== 'string' || !/^[0-9a-f]{32}$/.test(checkoutKey)) {
      throw new ShopError(400, 'Please refresh the page and try again.');
    }
    const checkout = { items, address: cleanAddress(address), checkoutKey, discountCode, shownTotalCents };
    res.json(await startCheckout(stripe, req.shopUser, checkout));
  });

  // POST /checkout/:id/cancel -> { canceled }. false means the customer already paid.
  router.post('/:id/cancel', requireUser, async (req, res) => {
    const id = readId(req.params.id, 'Order not found.');
    const result = await pool.query('SELECT id, status, stripe_session_id FROM orders WHERE id = $1 AND user_id = $2', [
      id,
      req.shopUser.id,
    ]);
    const order = result.rows[0];
    if (!order) {
      throw new ShopError(404, 'Order not found.');
    }
    if (order.status === 'pending' && stripe) {
      res.json({ canceled: await stopCheckout(stripe, order, 'canceled') });
    } else {
      res.json({ canceled: order.status === 'canceled' });
    }
  });

  return router;
}
