// Loads products in the shape React uses, with their photos in order.

import pool from './db.js';
import { photoFromRow } from './photos/index.js';

// whereText is extra SQL like "WHERE products.id = $1". It is always written by us, never by the browser.
export async function loadProducts(whereText = '', values = []) {
  const result = await pool.query(
    `SELECT products.*,
            (SELECT COALESCE(json_agg(photo ORDER BY photo.position, photo.id), '[]')
             FROM product_photos photo WHERE photo.product_id = products.id) AS photos
     FROM products ${whereText}
     ORDER BY products.id`,
    values,
  );
  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    category: row.category,
    priceCents: row.price_cents,
    stock: row.stock,
    isHidden: row.is_hidden,
    summary: row.summary,
    description: row.description,
    includes: row.includes,
    photos: row.photos.map(photoFromRow), // photo 1 is the main one
  }));
}
