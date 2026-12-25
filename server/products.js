// One product in the shape React uses.
export function productFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    priceCents: row.price_cents,
    stock: row.stock,
    image: row.image,
    summary: row.summary,
    description: row.description,
    includes: row.includes,
  };
}
