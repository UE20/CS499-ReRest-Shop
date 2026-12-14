# ReRest Shop
CS-499 Project Milestone 4: Final Project

**Live URL:** https://ue20.github.io/CS499-ReRest-Shop/

My Milestone 1 proposal and wireframes are in [`MILESTONE-1.md`](./MILESTONE-1.md) and the [`wireframes`](./wireframes) folder.

---

## <mark>1. About</mark>
ReRest Shop is the online store for **ReRest**, my restroom finder website. It sells hygiene kits, travel bags, wipes and sanitizer. Customers can browse the products, add them to a bag, sign in and place an order. The admin can add, edit and delete products and mark orders as shipped.

The GitHub Pages site is only the front end. It needs the Express server running to load products, so on GitHub Pages it shows a "Could not reach the shop server" message unless the server is running on your computer.

---

## <mark>2. Screenshots</mark>
These follow my Milestone 1 wireframes.

| Shop home | Product page |
|---|---|
| ![Shop home](screenshots/1-shop-home.jpg) | ![Product page](screenshots/3-product-page.jpg) |

| Bag and checkout | Admin products |
|---|---|
| ![Bag and checkout](screenshots/4-bag-and-checkout.jpg) | ![Admin products](screenshots/6-admin-products.jpg) |

---

## <mark>3. Technologies Used</mark>
| Part | Technology |
|---|---|
| Front end | React 19, Vite, React Router (`HashRouter`) |
| Back end | Node.js, Express 5, `cors` |
| Database | PostgreSQL with the `pg` package |
| Passwords | `bcryptjs` (only the hash is saved) |
| Settings | `dotenv` for `server/.env` |
| Testing | `node:test` and `supertest` |
| Linting | `oxlint` |
| Hosting | GitHub Pages (`gh-pages`) for the front end |

---

## <mark>4. Features</mark>
**Customers**
- Shop home with the hygiene kits, and a collection page with search, category filter and sort by price
- Product page with photo, stock, quantity and the items inside each kit
- Bag with quantity buttons, remove, and how much is left for free shipping ($75)
- Sign up and sign in (one account for the restroom finder and the shop)
- Demo checkout with a delivery address form. Each box shows its own message if something is wrong
- Order confirmation, My orders and order details

**Admin**
- Product list with add, edit and delete (asks before deleting)
- Orders list with search, and one order page where a paid order can be marked as shipped
- Admin pages only show for admin accounts

**Everywhere**
- "Loading..." while waiting, a clear error if something fails, and a message like "Product saved." when a change works
- Every form is checked in React and again in Express

---

## <mark>5. Setup and Run</mark>
**Prerequisites:** Node.js 22 or newer and PostgreSQL (I use Postgres.app).

**1. Install the packages**
```
npm install
```

**2. Make the database** (only the first time)
```
createdb rerest_shop
```

**3. Add `server/.env`.** Copy `server/.env.example` to `server/.env` and put in your Postgres login:
```
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/rerest_shop
PORT=3001
```

**4. Make the tables and add the starting data.** This uses the `DATABASE_URL` from `server/.env`.
```
npm run db:setup
```

**5. Start the server and the site** (two terminals)
```
npm run server
npm run dev
```

Then open the link from `npm run dev`.

| Command | What it does |
|---|---|
| `npm run server` | Runs the Express API on port 3001 |
| `npm run db:setup` | Runs `server/sql/setup.js`, which runs `schema.sql` then `seed.sql` (this resets the data) |
| `npm run dev` | Runs the React site on my computer |
| `npm test` | Resets the data, then runs the API tests |
| `npm run lint` | Checks the code with oxlint |
| `npm run build` | Makes the final site in `dist` |
| `npm run deploy` | Publishes the site to GitHub Pages |

The site calls `http://localhost:3001` by default. To use a server somewhere else, set `VITE_API_URL` before building.

---

## <mark>6. Demo Accounts</mark>
These are in the `users` table. Passwords are saved as bcrypt hashes. The sign-in page has buttons that fill these in.

| Role | Email | Password |
|---|---|---|
| Customer | abdo@example.com | shop123 |
| Admin | admin@rerests.com | admin123 |

---

## <mark>7. Pages and Routes</mark>
I use `HashRouter`, so links look like `/#/shop`. This way GitHub Pages can open any page.

| Route | Page |
|---|---|
| `/` | Shop home |
| `/shop` | The collection (search, filter, sort) |
| `/product/:id` | Product page |
| `/bag` | Your bag and checkout |
| `/signin` | Sign in and sign up |
| `/confirmation` | Order confirmation |
| `/orders`, `/orders/:id` | My orders and order details |
| `/admin/products` | Admin product list |
| `/admin/products/new`, `/admin/products/:id/edit` | Add or edit a product |
| `/admin/orders`, `/admin/orders/:id` | Admin orders and one order |

| Folder | What is inside |
|---|---|
| `src/App.jsx` | The routes, the bag, the signed-in user and the product list |
| `src/api.js` | Small `fetch` helpers for every API route |
| `src/components` | Header, Footer, ProductCard, Modal and other small parts |
| `src/pages`, `src/pages/admin` | One file for each screen |
| `server/app.js` | The Express app: routes and error messages |
| `server/index.js` | Starts the server |
| `server/routes` | Products, orders and auth routes |
| `server/sql` | `schema.sql`, `seed.sql` and `setup.js` |
| `server/tests` | The API tests |

---

## <mark>8. API Documentation</mark>
All routes send and get JSON. The base URL is `http://localhost:3001`. Errors come back as `{ "message": "..." }` with status 400 (bad input), 404 (not found) or 500 (server error). Error responses never include a stack trace.

| Method | Path | Purpose | Example request | Example response |
|---|---|---|---|---|
| GET | `/api/products` | All products | – | `200` `[{ "id": 1, "name": "Traveler’s Essential", "price": 18, "stock": 24, ... }]` |
| GET | `/api/products/:id` | One product | `/api/products/4` | `200` `{ "id": 4, "name": "Travel Pouch", "category": "Travel bags", "price": 8, "stock": 30, "includes": [] }` |
| POST | `/api/products` | Admin adds a product | `{ "name": "Mini Kit", "category": "Hygiene kits", "price": 12, "stock": 10, "image": "", "includes": ["1 pouch"] }` | `201` the new product with its `id` |
| PUT | `/api/products/:id` | Admin edits a product | `/api/products/1` with the same body as POST | `200` the updated product |
| DELETE | `/api/products/:id` | Admin deletes a product | `/api/products/8` | `200` `{ "message": "Product deleted." }` |
| POST | `/api/auth/signup` | Make a customer account (password is hashed) | `{ "name": "Sam Lee", "email": "sam@example.com", "password": "travel123" }` | `201` `{ "id": 3, "name": "Sam Lee", "email": "sam@example.com", "role": "customer" }` |
| POST | `/api/auth/login` | Sign in | `{ "email": "abdo@example.com", "password": "shop123" }` | `200` `{ "id": 1, "name": "Abdo Ey", "email": "abdo@example.com", "role": "customer" }` |
| GET | `/api/orders` | All orders (admin), or one customer with `?email=` | `/api/orders?email=abdo@example.com` | `200` a list of orders (same shape as below) |
| GET | `/api/orders/:id` | One order with its items | `/api/orders/1031` | `200` `{ "id": 1031, "number": "RR-1031", "status": "shipped", "shipping": 4, "tax": 0.56, "address": { "city": "Evansville", "state": "IN", ... }, "items": [{ "productId": 4, "name": "Travel Pouch", "price": 8, "quantity": 1 }] }` |
| POST | `/api/orders` | Place an order: saves the order and items and lowers the stock in one transaction | `{ "userId": 1, "items": [{ "productId": 4, "quantity": 2 }], "address": { "name": "Abdo Ey", "street": "1800 Lincoln Ave", "apt": "", "city": "Evansville", "state": "IN", "zip": "47722", "country": "United States" } }` | `201` the new order, status `paid` |
| PATCH | `/api/orders/:id` | Change the status | `{ "status": "shipped" }` | `200` the updated order |

**Example errors**

| Request | Response |
|---|---|
| `GET /api/products/99999` | `404` `{ "message": "Product not found." }` |
| `POST /api/products` with `"price": -5` | `400` `{ "message": "Price must be more than $0 and at most $1000, with up to 2 decimals." }` |
| `POST /api/auth/login` with a wrong password | `400` `{ "message": "Email or password is not correct." }` |

---

## <mark>9. Input Checks</mark>
Every form is checked twice: in React before anything is sent, and again in Express. React shows the message above the submit button (checkout shows each message under its own box) and does not send the request. Express sends back status 400 with `{ "message": "..." }`. Spaces at the start and end are trimmed before checking (passwords are not trimmed).

The rules are in `src/utils/validate.js` (React) and `server/validate.js` (Express). Both files have the same rules. The list of states is in `src/data/states.js`, with a copy for the server in `server/states.js`.

| Form | Rules |
|---|---|
| Sign up | Name 2 to 50 letters and spaces, a valid email, password at least 8 characters with at least one letter and one number |
| Sign in | A valid email, password not empty |
| Checkout address | Full name has 2+ letters, street starts with a house number and has a street name (`1800 Lincoln Ave`), Apt/Suite is optional (at most 20 characters), city has 2+ letters, state is a real US state or DC typed as the code or the full name in any case (`in`, `Indiana`) and is saved as the 2 letter code (`IN`), ZIP is exactly 5 digits, country is United States |
| Admin product | Name 2 to 80 characters, price more than $0 and at most $1000 with up to 2 decimals, stock a whole number from 0 to 10000, category from the list, image empty or a link starting with `http` or a local `images/` path |

The demo passwords are older than the sign up rule, but they still work because sign in only checks that the password is not empty.

---

## <mark>10. Database Overview</mark>
The tables are in `server/sql/schema.sql` and the starting data is in `server/sql/seed.sql` (8 products, 3 orders, 2 users).

PK = primary key, FK = foreign key. Each arrow points from a foreign key to the id it uses.

```
+----------------+      +------------------------+      +-------------------+
| users          |      | orders                 |      | order_items       |
+----------------+      +------------------------+      +-------------------+
| id (PK)        |<--+  | id (PK)                |<--+  | id (PK)           |
| name           |   +--| user_id (FK)           |   +--| order_id (FK)     |
| email (unique) |      | created_at             |      | product_id (FK)   |---+
| password_hash  |      | status                 |      | name              |   |
| role           |      | shipping, tax          |      | quantity          |   |
+----------------+      | ship_name, ship_street |      | price_at_purchase |   |
                        | ship_apt, ship_city    |      +-------------------+   |
                        | ship_state, ship_zip   |                              |
                        | ship_country           |      +-------------------+   |
                        +------------------------+      | products          |   |
                                                        +-------------------+   |
                                                        | id (PK)           |<--+
                                                        | name, category    |
                                                        | price, stock      |
                                                        | image, summary    |
                                                        | description       |
                                                        | includes (text[]) |
                                                        +-------------------+
```

- One user has many orders. One order has many order items. One product can be in many order items.
- Deleting an order deletes its items (`ON DELETE CASCADE`). Deleting a product sets `product_id` to NULL in old order items (`ON DELETE SET NULL`).
- `order_items` saves the name and price at the time of purchase, so old orders do not change when a product is edited or deleted.
- CHECK rules: `role` is customer or admin, `price > 0`, `stock >= 0`, `status` is pending, paid or shipped, `quantity > 0`, `ship_state` is 2 capital letters and `ship_zip` is 5 digits.
- The `ship_` columns are empty (NULL) for pending orders. The API sends the address as `{ name, street, apt, city, state, zip, country }`.

---

## <mark>11. Testing</mark>
**Automated tests.** The API tests are in `server/tests/api.test.js`. They use `node:test` and `supertest`, which sends requests straight to the Express app in `server/app.js`, so the server does not need to be running. PostgreSQL does need to be running with `server/.env` set up.

```
npm test
```

`npm test` runs `npm run db:setup` first, so every run starts from the seed data. **This resets the database**, so any orders or products you added by hand are removed.

| Test | Expected |
|---|---|
| GET `/api/products` | 200 and a list of products |
| GET `/api/products/99999` | 404 |
| POST `/api/products` with price -5 | 400, and the product is not saved |
| POST `/api/auth/signup` with a bad email | 400 |
| POST `/api/auth/login` with the demo customer | 200, and no `password_hash` in the response |
| PUT a new price on product 1, then GET it | The GET shows the new price |

**Manual Test Plan.** Run `npm run db:setup`, `npm run server` and `npm run dev` first.

| Workflow | Steps | Expected result | Pass |
|---|---|---|---|
| Browse products | Open the shop home, click "Explore the collection" | 8 products show, with search, category buttons and sort | |
| Search and filter | On the collection, type "wipes", then click "Hygiene kits" | The list changes each time. "No products found" and "Clear filters" show when nothing matches | |
| Product page | Click a product | Photo, price, stock and (for kits) the items inside show. Hand Sanitizer shows "Out of stock" | |
| Add to bag | Pick a quantity, click "Add to bag", then "View bag" | The bag shows the item, the count in the header goes up, the subtotal is right | |
| Guest checkout | Signed out, click "Sign in to check out" | Goes to sign in with "Sign in to check out. Your bag is saved." After signing in it goes back to the bag | |
| Sign up checks | On Sign Up, type a bad email or a 5 character password | A message shows and nothing is sent | |
| Sign in | Click the Customer demo button, then "Sign In" | The avatar shows in the header | |
| Checkout address checks | Open checkout, leave the street empty and type ZIP "abc" | Each wrong box shows its own message and the order is not placed | |
| Place an order | Fill in a real address and click "Pay" | The confirmation page shows the order number and address. The stock goes down | |
| My orders | Open My orders, then "View order" | The new order is listed and its details match | |
| Admin access | Signed in as the customer, open `/#/admin/products` | "Admin access required" shows | |
| Add product | Sign in as admin, Admin panel, "Add product", fill in the form, save | "Product saved." shows and the product is in the list and the shop | |
| Product checks | In the product form, type price -5 | A price message shows and nothing is saved | |
| Edit product | Click Edit, change the price, save | The new price shows in the admin list and on the product page | |
| Delete product | Click Delete, then "Delete product" | The product is gone. Old orders still show its name and price | |
| Ship an order | Admin, Orders, open a paid order, pick "Shipped", click "Update status" | "Status updated." shows and the customer sees "Shipped" in My orders | |
| Keyboard | Press Tab through the header, a product page and the checkout form | Every button, link and box shows a clear outline when it has focus | |

---

## <mark>12. Known Issues and Future Improvements</mark>
- **No login tokens (JWT).** The server does not know who is signed in, so the admin check only happens in React. Someone who calls the API directly (for example with curl) could change products or see all orders. Next step: send a JWT after sign in and check it on the admin and order routes.
- **The API runs locally.** The live site on GitHub Pages only works when the Express server and PostgreSQL are running on the same computer. Next step: host the API and the database online and set `VITE_API_URL`.
- **Stripe is not added.** Checkout is a demo payment and no card is charged. Next step: Stripe Checkout in test mode.
- The bag and the signed-in user are kept in React state, so a page refresh empties the bag and signs you out.
- `npm test` uses the same database as the app and resets it each time.

---

## <mark>13. AI Use Statement</mark>
I used Claude and Claude Code during this project. I used them to plan the structure for some tasks, also write and fix parts of the code (Express routes, input checks, tests) and to explain errors I did not understand for the new things  i have never used befor. I read, ran and tested changes myself and fixed things when they broke. This helped me understand how data moves from React to Express to PostgreSQL. The part I understand least is still the order transaction code, and I want to practice writing that myself in future.
