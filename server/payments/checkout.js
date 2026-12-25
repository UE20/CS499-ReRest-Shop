// Starting and stopping a checkout.
//
//   1. startCheckout saves a pending order, holds the stock and opens Stripe's page
//   2. the customer pays on Stripe's page, so card data never comes here
//   3. Stripe tells webhook.js, and only that marks the order as paid
//
// If the customer cancels or waits too long, closeOrder gives the stock back.

import pool, { inTransaction } from '../db.js';
import settings from '../settings.js';
import { ShopError } from '../errors.js';
import { NOT_SET_UP } from './stripe.js';
import { holdStock, readLines, returnStock } from './stock.js';
import { checkDiscount } from '../discounts.js';
import { calculateSubtotal, calculateTotals } from '../../shared/money.js';
import { BASE_PATH } from '../../shared/shop-config.js';

// Stripe's shortest time is 30 minutes. One more, because our request needs a moment to arrive.
const HOLD_MINUTES = 31;

// The address of a page in the shop, for the way back from Stripe.
function shopLink(path) {
  return settings.siteUrl + BASE_PATH + '/#' + path;
}

// The customer clicked Apply. Returns { code, kind, value }, or throws the reason why the code does not work.
// Nothing is saved or reserved yet. The code is checked again when Pay is clicked.
export async function applyDiscount(user, codeText, items) {
  const lines = await readLines(pool, items, false);
  const code = await checkDiscount(pool, {
    codeText: codeText,
    userId: user.id,
    subtotalCents: calculateSubtotal(lines),
    isPaying: false,
  });
  return { code: code.code, kind: code.kind, value: code.value };
}

// user is the signed-in person. checkout is { items, address, checkoutKey, discountCode, shownTotalCents }.
// Returns { orderId, url }, and the browser then goes to url.
export async function startCheckout(stripe, user, checkout) {
  const { checkoutKey } = checkout;
  if (!stripe) {
    throw new ShopError(503, NOT_SET_UP);
  }
  // One open checkout per person. An older one is closed first, so its items are free again.
  await stopOtherCheckouts(stripe, user.id, checkoutKey);

  const order = await inTransaction((client) => findOrSaveOrder(client, user.id, checkout));
  if (order.status !== 'pending') {
    throw new ShopError(409, 'This checkout is already finished. Please look at My orders.');
  }
  if (order.stripe_url) {
    return { orderId: order.id, url: order.stripe_url }; // second click on Pay
  }

  let session;
  try {
    const couponId = await createCoupon(stripe, order);
    session = await stripe.client.checkout.sessions.create(sessionOptions(order, user, couponId), {
      // Stripe gives the same page back when it sees the same key again.
      idempotencyKey: 'shop-' + order.id + '-' + checkoutKey,
    });
  } catch (error) {
    console.error('Stripe could not open a checkout for order ' + order.id + ': ' + error.message);
    // On a double click the other click may have opened the page already. Then use that page.
    const open = await pool.query(`SELECT stripe_url FROM orders WHERE id = $1 AND status = 'pending'`, [order.id]);
    if (open.rows.length > 0 && open.rows[0].stripe_url) {
      return { orderId: order.id, url: open.rows[0].stripe_url };
    }
    await inTransaction((client) => closeOrder(client, order.id, 'failed'));
    throw new ShopError(502, 'We could not open the payment page. Nothing was charged. Please try again.');
  }

  const saved = await pool.query(
    `UPDATE orders SET stripe_session_id = $1, stripe_url = $2 WHERE id = $3 AND status = 'pending' RETURNING id`,
    [session.id, session.url, order.id],
  );
  if (saved.rows.length === 0) {
    // The order was closed in the meantime (another tab), so this page must not take money.
    await endSession(stripe, session.id);
    throw new ShopError(409, 'This checkout was closed. Please try again.');
  }
  return { orderId: order.id, url: session.url };
}

// Saves a new pending order, or finds the one with the same key (a double click).
async function findOrSaveOrder(client, userId, { items, address, checkoutKey, discountCode, shownTotalCents }) {
  // Locking the person makes a double click wait here until the first click is saved.
  await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
  const found = await client.query(
    `SELECT o.*, (SELECT json_agg(i ORDER BY i.id) FROM order_items i WHERE i.order_id = o.id) AS lines
     FROM orders o WHERE user_id = $1 AND checkout_key = $2`,
    [userId, checkoutKey],
  );
  if (found.rows.length > 0) {
    return found.rows[0];
  }

  const lines = await holdStock(client, items);
  const discount = discountCode
    ? await checkDiscount(client, {
        codeText: discountCode,
        userId: userId,
        subtotalCents: calculateSubtotal(lines),
        isPaying: true,
      })
    : null;
  const totals = calculateTotals(lines, address.state, discount);
  // The total on the customer's page is never used. But if it is different, for example because
  // a price just changed, we stop here. Nobody should see another total on Stripe's page.
  if (shownTotalCents !== undefined && shownTotalCents !== totals.totalCents) {
    throw new ShopError(409, 'A price has changed. Please check the new total and try again.');
  }
  const saved = await client.query(
    `INSERT INTO orders (user_id, status, shipping_cents, tax_cents, total_cents, checkout_key, stock_held, hold_expires_at,
                         ship_name, ship_street, ship_apt, ship_city, ship_state, ship_zip, ship_country,
                         discount_code_id, discount_code, discount_cents)
     VALUES ($1, 'pending', $2, $3, $4, $5, TRUE, NOW() + $6 * INTERVAL '1 minute', $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
     RETURNING *`,
    [
      userId, totals.shippingCents, totals.taxCents, totals.totalCents, checkoutKey, HOLD_MINUTES,
      address.name, address.street, address.apt || null, address.city, address.state, address.zip, address.country,
      discount ? discount.id : null, discount ? discount.code : null, totals.discountCents,
    ],
  );
  const order = saved.rows[0];
  order.lines = [];
  for (const line of lines) {
    const item = await client.query(
      `INSERT INTO order_items (order_id, product_id, name, quantity, price_cents)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [order.id, line.productId, line.name, line.quantity, line.priceCents],
    );
    order.lines.push(item.rows[0]);
  }
  return order;
}

// The discount as a Stripe coupon that works once, only for this order.
// Stripe takes off exactly this amount, so the total is the same as ours to the cent.
async function createCoupon(stripe, order) {
  if (order.discount_cents === 0) {
    return null;
  }
  const HOUR = 60 * 60;
  const coupon = await stripe.client.coupons.create(
    {
      name: order.discount_code,
      amount_off: order.discount_cents,
      currency: 'usd',
      duration: 'once',
      max_redemptions: 1,
      redeem_by: Math.floor(new Date(order.hold_expires_at).getTime() / 1000) + HOUR,
    },
    { idempotencyKey: 'shop-coupon-' + order.id + '-' + order.checkout_key },
  );
  return coupon.id;
}

// What Stripe's page shows. Every amount comes from the saved order.
function sessionOptions(order, user, couponId) {
  const line = (name, cents, quantity) => ({
    price_data: { currency: 'usd', unit_amount: cents, product_data: { name: name } },
    quantity: quantity,
  });
  const lineItems = order.lines.map((item) => line(item.name, item.price_cents, item.quantity));
  if (order.shipping_cents > 0) {
    lineItems.push(line('Standard shipping', order.shipping_cents, 1));
  }
  if (order.tax_cents > 0) {
    lineItems.push(line('Sales tax', order.tax_cents, 1));
  }
  // Stripe sends these back to us, so we can find the order again.
  const metadata = { order_id: String(order.id), checkout_key: order.checkout_key };

  return {
    mode: 'payment',
    allowed_payment_method_types: ['card'], // card also covers Apple Pay and Google Pay
    adaptive_pricing: { enabled: false }, // always US dollars
    line_items: lineItems,
    ...(couponId ? { discounts: [{ coupon: couponId }] } : {}),
    customer_email: user.email,
    client_reference_id: String(order.id),
    metadata: metadata,
    payment_intent_data: { metadata: metadata, description: 'ReRest Shop order RR-' + order.id },
    expires_at: Math.floor(new Date(order.hold_expires_at).getTime() / 1000),
    success_url: shopLink('/order-done/' + order.id),
    cancel_url: shopLink('/checkout-canceled/' + order.id),
  };
}

// ---------- Stopping ----------

// Closes a pending order that was not paid and gives its stock back, exactly once:
// the row is locked, and a closed order is no longer pending.
export async function closeOrder(client, orderId, reason) {
  const found = await client.query('SELECT status, stock_held FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
  const order = found.rows[0];
  if (!order || order.status !== 'pending') {
    return false;
  }
  await client.query(`UPDATE orders SET status = 'canceled', close_reason = $2, stock_held = FALSE WHERE id = $1`, [orderId, reason]);
  if (order.stock_held) {
    await returnStock(client, orderId);
  }
  return true;
}

// Ends the page on Stripe's side, so nobody can pay on it any more.
// Returns "expired" when it is closed for sure, or "complete" when the customer already paid.
async function endSession(stripe, sessionId) {
  const sessions = stripe.client.checkout.sessions;
  try {
    let session = await sessions.retrieve(sessionId);
    if (session.status === 'open') {
      try {
        session = await sessions.expire(sessionId);
      } catch {
        session = await sessions.retrieve(sessionId); // it was paid or ran out at this very moment
      }
    }
    return session.status;
  } catch (error) {
    if (error.code === 'resource_missing') {
      return 'expired'; // this Stripe account does not know the page, for example after changing the keys
    }
    throw error;
  }
}

// Stops one checkout. The stock only goes back when Stripe is sure that nobody can pay any more.
// Returns false when the customer already paid. Then the webhook finishes the order.
export async function stopCheckout(stripe, order, reason) {
  if (order.stripe_session_id && (await endSession(stripe, order.stripe_session_id)) !== 'expired') {
    return false;
  }
  await inTransaction((client) => closeOrder(client, order.id, reason));
  return true;
}

async function stopOtherCheckouts(stripe, userId, checkoutKey) {
  const others = await pool.query(
    `SELECT id, stripe_session_id FROM orders WHERE user_id = $1 AND stock_held AND checkout_key <> $2`,
    [userId, checkoutKey],
  );
  for (const order of others.rows) {
    try {
      await stopCheckout(stripe, order, 'canceled');
    } catch (error) {
      console.error('Could not close the older checkout of order ' + order.id + ': ' + error.message);
    }
  }
}

// Closes checkouts that ran out of time. Stripe normally tells us (webhook.js),
// this is only for messages that never arrived. index.js runs it every minute.
export async function closeOldCheckouts(stripe) {
  const old = await pool.query(
    `SELECT id, stripe_session_id FROM orders
     WHERE stock_held AND status = 'pending' AND hold_expires_at < NOW() - INTERVAL '2 minutes'
     ORDER BY id LIMIT 50`,
  );
  for (const order of old.rows) {
    try {
      const closed = await stopCheckout(stripe, order, 'expired');
      if (!closed) {
        console.error('Order ' + order.id + ' is paid on Stripe, but Stripe\'s message has not arrived. Check the webhook.');
      }
    } catch (error) {
      console.error('Could not close the old checkout of order ' + order.id + ': ' + error.message);
    }
  }
}
