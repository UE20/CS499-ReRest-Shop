// Loads orders in the shape React uses. Used by the customer routes and the admin routes.

import pool from './db.js';

// Puts the ship_ columns back together as one address object for React.
// Old unpaid orders have no address, so they get null.
function addressFromRow(row) {
  if (row.ship_name === null) {
    return null;
  }
  return {
    name: row.ship_name,
    street: row.ship_street,
    apt: row.ship_apt || '',
    city: row.ship_city,
    state: row.ship_state,
    zip: row.ship_zip,
    country: row.ship_country,
  };
}

// whereText is extra SQL like "WHERE o.id = $1". It is always written by us, never by the browser.
export async function loadOrders(whereText, values) {
  const orderResult = await pool.query(
    `SELECT o.*, u.name AS customer_name, u.email AS customer_email
     FROM orders o
     JOIN users u ON u.id = o.user_id
     ${whereText}
     ORDER BY o.created_at DESC, o.id DESC`,
    values,
  );
  const orderIds = orderResult.rows.map((row) => row.id);

  // Get the items for all of these orders with one query.
  const itemResult = await pool.query('SELECT * FROM order_items WHERE order_id = ANY($1) ORDER BY id', [orderIds]);

  return orderResult.rows.map((row) => ({
    id: row.id,
    number: 'RR-' + row.id,
    date: row.created_at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    status: row.status,
    shippingCents: row.shipping_cents,
    taxCents: row.tax_cents,
    address: addressFromRow(row),
    items: itemResult.rows
      .filter((item) => item.order_id === row.id)
      .map((item) => ({
        id: item.id,
        productId: item.product_id,
        name: item.name,
        priceCents: item.price_cents,
        quantity: item.quantity,
      })),
  }));
}
