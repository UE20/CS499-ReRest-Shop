// Messages from Stripe. This is the only place that marks an order as paid.
// The success page never does, because anybody can open a link.

import { inTransaction } from '../db.js';
import { closeOrder } from './checkout.js';
import { takeStockAgain } from './stock.js';

// Checks the signature, so we know the message really comes from Stripe.
// rawBody must be the exact bytes Stripe sent. Throws when the signature is wrong or too old.
export function readEvent(stripe, rawBody, signature) {
  return stripe.client.webhooks.constructEvent(rawBody, signature, stripe.webhookSecret);
}

// Everything for one message happens in one transaction. If something fails, nothing is saved,
// Stripe gets an error and sends the message again later.
export async function handleEvent(stripe, event) {
  if (event.livemode !== stripe.isLive) {
    console.error('Ignored a Stripe message from the other mode (test or live).');
    return;
  }
  await inTransaction(async (client) => {
    // Remember the message. If we had it before, there is nothing to do.
    const saved = await client.query(
      'INSERT INTO stripe_events (id, type) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING RETURNING id',
      [event.id, event.type],
    );
    if (saved.rows.length === 0) {
      return;
    }

    const data = event.data.object;
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      if (data.payment_status === 'paid') {
        await markPaid(client, data);
      }
    } else if (event.type === 'checkout.session.expired') {
      await closeBySession(client, data, 'expired');
    } else if (event.type === 'checkout.session.async_payment_failed') {
      await closeBySession(client, data, 'failed');
    } else if (event.type === 'payment_intent.payment_failed') {
      await noteDeclinedCard(client, data);
    } else if (event.type === 'charge.refunded') {
      await markRefunded(client, data);
    }
    // Every other message is fine to ignore.
  });
}

// We look for the Stripe page we saved with the order, not only for an order number.
// The same Stripe account can also send messages for another copy of the shop.
async function findBySession(client, session) {
  const result = await client.query('SELECT * FROM orders WHERE stripe_session_id = $1 FOR UPDATE', [session.id]);
  if (result.rows.length === 0) {
    console.error('A Stripe message is not about an order in this database. Ignored.');
  }
  return result.rows[0];
}

async function markPaid(client, session) {
  const order = await findBySession(client, session);
  if (!order || order.paid_at) {
    return;
  }

  let problem = null;
  if (order.status === 'canceled') {
    // Should not happen, because we close Stripe's page first. But the money is there, so do not hide it.
    await takeStockAgain(client, order.id);
    problem = 'Paid after the order was closed. Check that the items are still in stock.';
  }
  if (session.amount_total !== order.total_cents || session.currency !== 'usd') {
    problem = 'Stripe took a different amount than the order total. Check it on Stripe before you ship.';
  }

  await client.query(
    `UPDATE orders
     SET status = CASE WHEN status = 'refunded' THEN 'refunded' ELSE 'paid' END,
         paid_at = NOW(), stock_held = FALSE, close_reason = NULL, stripe_payment_id = $2, problem = $3
     WHERE id = $1`,
    [order.id, session.payment_intent, problem],
  );
}

async function closeBySession(client, session, reason) {
  const order = await findBySession(client, session);
  if (order) {
    await closeOrder(client, order.id, reason);
  }
}

// The bank said no. The customer can try another card on the same page,
// so the order stays pending and keeps its stock until the time runs out.
async function noteDeclinedCard(client, payment) {
  await client.query(
    `UPDATE orders SET card_declined_at = NOW() WHERE id = $1 AND checkout_key = $2 AND status = 'pending'`,
    [Number(payment.metadata.order_id) || 0, payment.metadata.checkout_key || ''],
  );
}

// Refunds are made on Stripe's website. A full refund changes the status, a part refund only the amount.
// Stock does not go back by itself, because the item may be used or lost. The admin can add it by hand.
async function markRefunded(client, charge) {
  await client.query(
    `UPDATE orders
     SET refunded_cents = GREATEST(refunded_cents, $4),
         refunded_at = NOW(),
         stock_held = FALSE,
         status = CASE WHEN $5 THEN 'refunded' ELSE status END
     WHERE stripe_payment_id = $1 OR (id = $2 AND checkout_key = $3)`,
    [
      charge.payment_intent,
      Number(charge.metadata.order_id) || 0,
      charge.metadata.checkout_key || '',
      charge.amount_refunded,
      charge.refunded,
    ],
  );
}
