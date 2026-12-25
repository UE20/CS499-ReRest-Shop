// The two order emails: "we got your order" and "your order is on its way".
// Without a Resend key nothing is sent, and the shop works the same.

import pool from '../db.js';
import { loadOrders } from '../orders.js';
import { orderReceivedEmail, orderShippedEmail } from './texts.js';

// Which orders still need an email. Only from the last day, so a new key never sends old news.
const kinds = [
  {
    column: 'order_email_at',
    where: `paid_at > NOW() - INTERVAL '1 day' AND status NOT IN ('refunded', 'canceled')`,
    write: orderReceivedEmail,
  },
  {
    column: 'shipped_email_at',
    where: `shipped_at > NOW() - INTERVAL '1 day' AND status = 'shipped'`,
    write: orderShippedEmail,
  },
];

let mailer = null;

// Called once at the start. newMailer has a send({ to, subject, text, html, key }) function. null = emails are off.
export function setMailer(newMailer) {
  mailer = newMailer;
}

// Sends every email that is still missing. Called after a payment, after "shipped",
// and every minute in case Resend was not reachable. It never throws: a missing email must not stop an order.
export async function sendWaitingEmails() {
  if (!mailer) {
    return;
  }
  try {
    for (const kind of kinds) {
      // Writing the time first makes sure that two runs at once never send the same email twice.
      const claimed = await pool.query(
        `UPDATE orders SET ${kind.column} = NOW() WHERE ${kind.column} IS NULL AND ${kind.where} RETURNING id`,
      );
      for (const { id } of claimed.rows) {
        await sendOne(kind, id);
      }
    }
  } catch (error) {
    console.error('Could not send the order emails: ' + error.message);
  }
}

async function sendOne(kind, orderId) {
  const [order] = await loadOrders('WHERE o.id = $1', [orderId]);
  try {
    await mailer.send({ to: order.customerEmail, key: kind.column + '-' + orderId, ...kind.write(order) });
  } catch (error) {
    console.error('Could not send the email for order ' + orderId + ': ' + error.message);
    if (error.canTryAgain) {
      await pool.query(`UPDATE orders SET ${kind.column} = NULL WHERE id = $1`, [orderId]);
    }
  }
}
