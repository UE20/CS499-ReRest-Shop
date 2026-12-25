// Moves items out of stock and back. Always inside a transaction (client).
// Products are always locked lowest id first. If two orders locked the same products
// in a different order, each would wait for the other forever.

import { ShopError } from '../errors.js';

// Locks the products and returns the order lines with the names and prices from the database.
// items is [{ productId, quantity }] from the browser. Nothing else from the browser is used.
export async function holdStock(client, items) {
  const result = await client.query(
    'SELECT id, name, price_cents, stock FROM products WHERE id = ANY($1) ORDER BY id FOR UPDATE',
    [items.map((item) => item.productId)],
  );
  const lines = items.map((item) => {
    const product = result.rows.find((row) => row.id === item.productId);
    if (!product) {
      throw new ShopError(409, 'A product in your bag is no longer available. Please remove it and try again.');
    }
    if (product.stock === 0) {
      throw new ShopError(409, product.name + ' is out of stock now. Please remove it from your bag.');
    }
    if (product.stock < item.quantity) {
      throw new ShopError(409, 'Only ' + product.stock + ' left of ' + product.name + '. Please change your bag.');
    }
    return { productId: product.id, name: product.name, priceCents: product.price_cents, quantity: item.quantity };
  });
  for (const line of lines) {
    await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [line.quantity, line.productId]);
  }
  return lines;
}

async function orderLines(client, orderId) {
  const result = await client.query(
    'SELECT product_id, quantity FROM order_items WHERE order_id = $1 AND product_id IS NOT NULL ORDER BY product_id',
    [orderId],
  );
  return result.rows;
}

// Gives the items of a closed order back to the shop.
export async function returnStock(client, orderId) {
  for (const line of await orderLines(client, orderId)) {
    await client.query('UPDATE products SET stock = stock + $1 WHERE id = $2', [line.quantity, line.product_id]);
  }
}

// Takes the items again when money arrives for an order that was already closed (very rare).
// Stock cannot go below 0, so the admin gets a note to check it.
export async function takeStockAgain(client, orderId) {
  for (const line of await orderLines(client, orderId)) {
    await client.query('UPDATE products SET stock = GREATEST(stock - $1, 0) WHERE id = $2', [line.quantity, line.product_id]);
  }
}
