-- The starting products. Prices are in cents. Only used when the products table is empty.
-- Prices, stock and photos are samples: change them in the admin pages before opening.

INSERT INTO products (id, name, category, price_cents, stock, image, summary, description, includes) VALUES
  (1, 'Traveler’s Essential', 'Hygiene kits', 1800, 24, 'images/products/travelers-essential.jpg',
   'Wipes, sanitizer & seat covers',
   'A compact kit for a more comfortable stop. Keep your everyday essentials together in one reusable pouch.',
   ARRAY['1 reusable travel pouch', '6 individually wrapped pocket wipes', '1 travel hand sanitizer bottle', '10 paper seat covers']),
  (2, 'Parent’s Everyday Kit', 'Hygiene kits', 2000, 12, 'images/products/parents-everyday-kit.jpg',
   'A changing pad and everyday essentials',
   'A changing pad and everyday essentials in one reusable pouch. Made for quick stops with little ones.',
   ARRAY['1 reusable travel pouch', '1 foldable changing pad', '6 individually wrapped pocket wipes', '1 travel hand sanitizer bottle']),
  (3, 'Driver’s Compact Kit', 'Hygiene kits', 1400, 18, 'images/products/drivers-compact-kit.jpg',
   'Small essentials for your glove box',
   'Small essentials for your glove box. Clean hands and a fresh stop on every drive.',
   ARRAY['1 slim zip pouch', '1 hand sanitizer spray', '6 individually wrapped pocket wipes']),
  (4, 'Travel Pouch', 'Travel bags', 800, 30, 'images/products/travel-pouch.jpg',
   'A reusable home for your essentials',
   'A reusable home for your essentials. Fits wipes, sanitizer and seat covers.', '{}'),
  (5, 'Pocket Wipes', 'Wipes', 600, 40, 'images/products/pocket-wipes.jpg',
   'Six individually packed travel wipes',
   'Six individually packed travel wipes. Small enough for any pocket.', '{}'),
  (6, 'Hand Sanitizer', 'Sanitizer', 400, 0, 'images/products/hand-sanitizer.jpg',
   'A compact bottle for your day bag',
   'A compact bottle for your day bag. Clean hands when there is no sink.', '{}'),
  (7, 'Seat Covers', 'Other', 500, 35, 'images/products/seat-covers.jpg',
   'Ten individually packed paper covers',
   'Ten individually packed paper seat covers. Flat and light for any bag.', '{}'),
  (8, 'Pocket Tissues', 'Other', 700, 50, 'images/products/pocket-tissues.jpg',
   'Six pocket packs for everyday carry',
   'Six pocket packs for everyday carry. Soft, compact and easy to share.', '{}');

-- We set the ids by hand above, so move the counter past the highest id.
SELECT setval('products_id_seq', (SELECT MAX(id) FROM products));

-- The main photo of each product.
INSERT INTO product_photos (product_id, position, storage, file)
SELECT id, 1, 'link', image FROM products WHERE image <> '' ORDER BY id;
