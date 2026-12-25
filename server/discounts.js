// The rules of a discount code. Checked when the customer clicks Apply, and again when they click Pay.

import { ShopError } from './errors.js';
import { cleanCode } from '../shared/validate.js';
import { formatPrice } from '../shared/money.js';

// 404 only ever means "there is no such code". The limit in security.js counts these as wrong tries.
const noSuchCode = () => new ShopError(404, "This code isn't valid.");

// Returns the row of the code, or throws the reason why it cannot be used.
// subtotalCents comes from the prices in the database.
//
// isPaying = false: Apply was clicked. The customer's own unpaid order does not count,
//   because clicking Pay closes it first and gives its use back.
// isPaying = true: the row is locked until the order is saved. A second buyer waits here,
//   and then sees that the last use is gone.
export async function checkDiscount(client, { codeText, userId, subtotalCents, isPaying }) {
  const found = await client.query('SELECT * FROM discount_codes WHERE code = $1' + (isPaying ? ' FOR UPDATE' : ''), [
    cleanCode(codeText),
  ]);
  const code = found.rows[0];
  const now = new Date();

  if (!code || !code.is_active || (code.starts_at && code.starts_at > now)) {
    throw noSuchCode();
  }
  if (code.ends_at && code.ends_at <= now) {
    throw new ShopError(400, 'This code has expired.');
  }

  const uses = await client.query(
    `SELECT COUNT(*)::INTEGER AS all_uses, COUNT(*) FILTER (WHERE user_id = $2)::INTEGER AS own_uses
     FROM orders
     WHERE discount_code_id = $1 AND status <> 'canceled'
       AND ($3 OR NOT (status = 'pending' AND user_id = $2))`,
    [code.id, userId, isPaying],
  );
  const { all_uses: allUses, own_uses: ownUses } = uses.rows[0];
  if (code.once_per_customer && ownUses > 0) {
    throw new ShopError(400, 'You already used this code.');
  }
  if (code.max_uses !== null && allUses >= code.max_uses) {
    throw new ShopError(400, 'This code has been used up.');
  }
  if (subtotalCents < code.min_spend_cents) {
    throw new ShopError(400, 'Spend ' + formatPrice(code.min_spend_cents - subtotalCents) + ' more to use this code.');
  }
  return code;
}
