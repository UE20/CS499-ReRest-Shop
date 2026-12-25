// Moves items out of stock and back. Always inside a transaction (client).
// Products are always locked lowest id first. If two orders locked the same products
// in a different order, each would wait for the other forever.

import { ShopError } from '../errors.js';

// Returns the order lines with the names and prices from the database.
// items is [{ productId, quantity }] from the browser. Nothing else from the browser is used.
// lock = true keeps the products locked until the order is saved.
export async function readLines(client, items, lock) {
  const result = await client.query(
    'SELECT id, name, price_cents, stock FROM products WHERE id = ANY($1) AND NOT is_hidden ORDER BY id' + (lock ? ' FOR UPDATE' : ''),
    [items.map((item) => item.productId)],
  );
  return items.map((item) => {
    const product = result.rows.find((row) => row.id === item.productId);
    if (!product) {
      throw new ShopError(409, 'A product in your bag is no longer available. Please remove it and try again.');
    }
    return {
      productId: product.id,
      name: product.name,
      priceCents: product.price_cents,
      stock: product.stock,
      quantity: item.quantity,
    };
  });
}

// Takes the items out of stock and returns the order lines.
export async function holdStock(client, items) {
  const lines = await readLines(client, items, true);
  for (const line of lines) {
    if (line.stock === 0) {
      throw new ShopError(409, line.name + ' is out of stock now. Please remove it from your bag.');
    }
    if (line.stock < line.quantity) {
      throw new ShopError(409, 'Only ' + line.stock + ' left of ' + line.name + '. Please change your bag.');
    }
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
