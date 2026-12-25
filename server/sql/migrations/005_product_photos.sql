-- Several photos per product, in order. Photo 1 is the main one, photo 2 shows when the mouse is over the card.
CREATE TABLE product_photos (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  -- link: a file of the site or a web address. local: server/uploads. cloudinary: Cloudinary.
  storage TEXT NOT NULL CHECK (storage IN ('link', 'local', 'cloudinary')),
  file TEXT NOT NULL,
  width INTEGER, -- of the large version, in pixels
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX product_photos_product_idx ON product_photos (product_id, position);

-- The photo every product has today becomes its photo 1.
-- products.image stays in the table, but the shop does not use it any more.
INSERT INTO product_photos (product_id, position, storage, file)
SELECT id, 1, 'link', image FROM products WHERE image <> '';
