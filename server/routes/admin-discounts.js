// Admin: discount codes. A code can be turned off, but not deleted, because old orders point to it.

import pool from '../db.js';
import { ShopError } from '../errors.js';
import { readId } from '../read-id.js';
import { checkNewCode, cleanCode } from '../../shared/validate.js';

// used = paid orders. waiting = orders that are being paid right now. Canceled orders do not count.
async function loadCodes() {
  const result = await pool.query(
    `SELECT c.*,
            COUNT(o.id) FILTER (WHERE o.status NOT IN ('pending', 'canceled'))::INTEGER AS used,
            COUNT(o.id) FILTER (WHERE o.status = 'pending')::INTEGER AS waiting
     FROM discount_codes c LEFT JOIN orders o ON o.discount_code_id = c.id
     GROUP BY c.id ORDER BY c.created_at DESC, c.id DESC`,
  );
  return result.rows.map((row) => ({
    id: row.id,
    code: row.code,
    kind: row.kind,
    value: row.value,
    minSpendCents: row.min_spend_cents,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    maxUses: row.max_uses,
    oncePerCustomer: row.once_per_customer,
    isActive: row.is_active,
    used: row.used,
    waiting: row.waiting,
  }));
}

// Both changes answer with the whole list, so the page can simply show it.
export function addDiscountRoutes(router) {
  // GET /admin/discounts
  router.get('/discounts', async (req, res) => {
    res.json(await loadCodes());
  });

  // POST /admin/discounts
  // Body: { code, kind, value, minSpendCents, startsAt, endsAt, maxUses, oncePerCustomer }
  router.post('/discounts', async (req, res) => {
    const values = req.body || {};
    const problem = checkNewCode(values);
    if (problem) {
      throw new ShopError(400, problem);
    }
    const added = await pool.query(
      `INSERT INTO discount_codes (code, kind, value, min_spend_cents, starts_at, ends_at, max_uses, once_per_customer)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (code) DO NOTHING RETURNING id`,
      [
        cleanCode(values.code), values.kind, values.value, values.minSpendCents,
        values.startsAt, values.endsAt, values.maxUses, values.oncePerCustomer,
      ],
    );
    if (added.rows.length === 0) {
      throw new ShopError(400, 'This code already exists.');
    }
    res.status(201).json(await loadCodes());
  });

  // PATCH /admin/discounts/:id  Body: { isActive: true or false }
  router.patch('/discounts/:id', async (req, res) => {
    const id = readId(req.params.id, 'Code not found.');
    const isActive = (req.body || {}).isActive;
    if (typeof isActive !== 'boolean') {
      throw new ShopError(400, 'Please turn the code on or off.');
    }
    const changed = await pool.query('UPDATE discount_codes SET is_active = $1 WHERE id = $2 RETURNING id', [isActive, id]);
    if (changed.rows.length === 0) {
      throw new ShopError(404, 'Code not found.');
    }
    res.json(await loadCodes());
  });
}
