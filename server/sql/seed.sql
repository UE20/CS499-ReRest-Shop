-- Starting data for the shop (from my Milestone 2 mock data).
-- The passwords are bcrypt hashes of shop123 and admin123.

INSERT INTO users (id, name, email, password_hash, role) VALUES
  (1, 'Abdo Ey', 'abdo@example.com', '$2b$10$oa4zI0Bh3bxT5sKagtiAPeNk0HmDqeQr.AXuqY3Yfawo7ziMjtIO6', 'customer'),
  (2, 'ReRest Admin', 'admin@rerests.com', '$2b$10$y.JoV9sPyqOMFQYA2qD3d.XMTtnyteSTSLwm9A.Onc.I5QhAtGtN.', 'admin');

INSERT INTO products (id, name, category, price, stock, image, summary, description, includes) VALUES
  (1, 'Traveler’s Essential', 'Hygiene kits', 18, 24, 'images/products/travelers-essential.jpg',
   'Wipes, sanitizer & seat covers',
   'A compact kit for a more comfortable stop. Keep your everyday essentials together in one reusable pouch.',
   ARRAY['1 reusable travel pouch', '6 individually wrapped pocket wipes', '1 travel hand sanitizer bottle', '10 paper seat covers']),
  (2, 'Parent’s Everyday Kit', 'Hygiene kits', 20, 12, 'images/products/parents-everyday-kit.jpg',
   'A changing pad and everyday essentials',
   'A changing pad and everyday essentials in one reusable pouch. Made for quick stops with little ones.',
   ARRAY['1 reusable travel pouch', '1 foldable changing pad', '6 individually wrapped pocket wipes', '1 travel hand sanitizer bottle']),
  (3, 'Driver’s Compact Kit', 'Hygiene kits', 14, 18, 'images/products/drivers-compact-kit.jpg',
   'Small essentials for your glove box',
   'Small essentials for your glove box. Clean hands and a fresh stop on every drive.',
   ARRAY['1 slim zip pouch', '1 hand sanitizer spray', '6 individually wrapped pocket wipes']),
  (4, 'Travel Pouch', 'Travel bags', 8, 30, 'images/products/travel-pouch.jpg',
   'A reusable home for your essentials',
   'A reusable home for your essentials. Fits wipes, sanitizer and seat covers.', '{}'),
  (5, 'Pocket Wipes', 'Wipes', 6, 40, 'images/products/pocket-wipes.jpg',
   'Six individually packed travel wipes',
   'Six individually packed travel wipes. Small enough for any pocket.', '{}'),
  (6, 'Hand Sanitizer', 'Sanitizer', 4, 0, 'images/products/hand-sanitizer.jpg',
   'A compact bottle for your day bag',
   'A compact bottle for your day bag. Clean hands when there is no sink.', '{}'),
  (7, 'Seat Covers', 'Other', 5, 35, 'images/products/seat-covers.jpg',
   'Ten individually packed paper covers',
   'Ten individually packed paper seat covers. Flat and light for any bag.', '{}'),
  (8, 'Pocket Tissues', 'Other', 7, 50, 'images/products/pocket-tissues.jpg',
   'Six pocket packs for everyday carry',
   'Six pocket packs for everyday carry. Soft, compact and easy to share.', '{}');

-- Order ids match the old mock order numbers (RR-1042 is id 1042).
-- The pending order has no address yet, so its ship_ columns are NULL.
INSERT INTO orders (id, user_id, created_at, status, shipping, tax,
                    ship_name, ship_street, ship_apt, ship_city, ship_state, ship_zip, ship_country) VALUES
  (1042, 1, '2026-11-01 15:00', 'paid', 4, 1.26,
   'Abdo Ey', '1800 Lincoln Ave', 'Apt 2', 'Evansville', 'IN', '47722', 'United States'),
  (1041, 1, '2026-11-01 12:00', 'pending', NULL, NULL,
   NULL, NULL, NULL, NULL, NULL, NULL, NULL),
  (1031, 1, '2026-10-24 12:00', 'shipped', 4, 0.56,
   'Abdo Ey', '1800 Lincoln Ave', NULL, 'Evansville', 'IN', '47722', 'United States');

INSERT INTO order_items (order_id, product_id, name, quantity, price_at_purchase) VALUES
  (1042, 1, 'Traveler’s Essential', 1, 18),
  (1041, 1, 'Traveler’s Essential', 1, 18),
  (1031, 4, 'Travel Pouch', 1, 8);

-- We set the ids by hand above, so move each counter past the highest id.
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));
SELECT setval('products_id_seq', (SELECT MAX(id) FROM products));
SELECT setval('orders_id_seq', (SELECT MAX(id) FROM orders));
