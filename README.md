# ReRest Shop
CS-499 Project Milestone 4: Final Project

**Live URL:** https://ue20.github.io/CS499-ReRest-Shop/

My Milestone 1 proposal and wireframes are in [`MILESTONE-1.md`](./MILESTONE-1.md) and the [`wireframes`](./wireframes) folder.

---

## <mark>1. About</mark>
ReRest Shop is the online store for **ReRest**, my restroom finder website. It sells hygiene kits, travel bags, wipes and sanitizer. Customers can browse the products, add them to a bag, sign in and place an order. The admin can add, edit and delete products and mark orders as shipped.

The version I submitted for class is the tag `cs499-final`, and the live URL above still shows its front end. The `shop-ready` branch turns the project into a real store. The plan and what is done are in [`docs/SHOP-PLAN.md`](./docs/SHOP-PLAN.md).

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
| Back end | Node.js, Express 5 |
| Database | PostgreSQL with the `pg` package (local, or Neon later) |
| Payments | Stripe Checkout, test mode (`stripe`) |
| Security | `bcryptjs` for passwords, `helmet` for safe headers, `express-rate-limit` for limits |
| Settings | `dotenv` for `server/.env` |
| Testing | `node:test` and `supertest` |
| Linting | `oxlint` |

---

## <mark>4. Features</mark>
**Customers**
- Shop home with the hygiene kits, and a collection page with search, category filter and sort by price
- Product page with photo, stock, quantity and the items inside each kit
- Bag with quantity buttons, remove, and how much is left for free shipping ($75). It is still there after a refresh
- Sign up, sign in and stay signed in
- Checkout with a delivery address form, then payment on Stripe's own page. The shop never sees a card
- Order confirmation, My orders and order details. A payment that is not finished can be continued or canceled

**Admin**
- Product list with add, edit and delete (asks before deleting)
- Orders list with search, and one order page where a paid order can be marked as shipped
- The server checks the admin role on every admin route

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

**3. Add `server/.env`.** Copy `server/.env.example` to `server/.env` and put your Postgres login in `DATABASE_URL`. Every setting has a short explanation in that file. Stripe keys can stay empty.

**4. Make the tables and add the products and demo accounts**
```
npm run db:setup
```

**5. Start the server and the site** (two terminals)
```
npm run server:fake
npm run dev
```

Then open http://localhost:5174/shop/

| Command | What it does |
|---|---|
| `npm run server` | Runs the shop server. Without Stripe keys, checkout says "Payments are not set up yet." |
| `npm run server:fake` | The same server with a **pretend Stripe**, to try the whole purchase without keys. Only with a local database |
| `npm run dev` | Runs the React site on my computer |
| `npm run db:setup` | Local only: tables, products and demo accounts. Never deletes anything |
| `npm run db:migrate` | Only the tables. This is the one for Neon |
| `npm run db:seed` | Adds the products if there are none |
| `npm run db:admin -- someone@example.com` | Makes an account an admin |
| `npm test` | Runs all tests in a throwaway local database |
| `npm run lint` | Checks the code with oxlint |
| `npm run build` | Makes the final site in `dist` |

---

## <mark>6. Demo Accounts</mark>
These are only added to a database on your own computer, never to Neon. In `npm run dev` the sign-in page has buttons that fill them in. The built site does not have the buttons.

| Role | Email | Password |
|---|---|---|
| Customer | customer@example.com | shop12345 |
| Admin | admin@example.com | admin12345 |

---

## <mark>7. Pages and Routes</mark>
The site lives under `/shop/`. I use `HashRouter`, so links look like `/shop/#/bag`.

| Route | Page |
|---|---|
| `/` | Shop home |
| `/shop` | The collection (search, filter, sort) |
| `/product/:id` | Product page |
| `/bag` | Your bag and checkout |
| `/signin` | Sign in and sign up |
| `/order-done/:id` | Stripe sends the customer here after paying. It waits until the server says "paid" |
| `/checkout-canceled/:id` | Stripe sends the customer here after canceling |
| `/orders`, `/orders/:id` | My orders and order details |
| `/admin/products` | Admin product list |
| `/admin/products/new`, `/admin/products/:id/edit` | Add or edit a product |
| `/admin/orders`, `/admin/orders/:id` | Admin orders and one order |

| Folder | What is inside |
|---|---|
| `src/App.jsx` | The routes, the bag, the signed-in user and the product list |
| `src/api.js` | Small `fetch` helpers for every API route |
| `src/components`, `src/pages`, `src/utils` | The parts, the screens and small helpers |
| `shared` | Rules used by React and the server: prices, shipping, tax, input checks |
| `server/app.js`, `server/index.js` | The Express app, and the file that starts it |
| `server/auth` | Sign-in: `local.js` now, `rerest.js` for summer |
| `server/payments` | Stripe, holding the stock, and Stripe's messages |
| `server/routes` | One file for each group of API routes |
| `server/sql` | Numbered migrations and the product seed |
| `server/fake-stripe` | The pretend Stripe for tests and for trying the shop |
| `server/tests` | The tests |

---

## <mark>8. API Documentation</mark>
All routes start with `/shop/api` and send and get JSON. Money is in whole cents (`1800` is $18.00). Errors come back as `{ "message": "..." }` and never show details of the server.

| Who | Method | Path | Purpose |
|---|---|---|---|
| Everyone | GET | `/products`, `/products/:id` | All products, or one |
| Everyone | GET | `/auth/me` | `{ "user": ... }`, or `null` for a guest |
| Everyone | POST | `/auth/signup`, `/auth/login`, `/auth/logout` | Accounts. Signing in sets a cookie that JavaScript cannot read |
| Everyone | GET | `/checkout` | `{ "payments": "off" }`, `"test"` or `"live"` |
| Signed in | POST | `/checkout` | Saves a pending order, holds the stock, answers `{ "orderId": 1043, "url": "https://..." }` |
| Signed in | POST | `/checkout/:id/cancel` | Cancels an unpaid order and gives the stock back |
| Signed in | GET | `/orders`, `/orders/:id` | Only my own orders |
| Admin | POST, PUT, DELETE | `/admin/products`, `/admin/products/:id` | Add, edit, delete a product |
| Admin | GET, PATCH | `/admin/orders`, `/admin/orders/:id` | All orders, one order, mark as shipped |
| Stripe | POST | `/stripe/webhook` | Stripe's signed messages. The only way an order becomes paid |

| Status | Meaning |
|---|---|
| 400 | The input is not valid |
| 401, 403 | Not signed in, or not allowed (also for requests from other websites) |
| 404 | Not found. Someone else's order gives the same answer |
| 409 | Not possible right now, like "Only 2 left" |
| 429 | Too many tries |
| 503 | Payments or sign-in are not available |

**How a payment works**

1. The customer clicks Pay. The server reads prices and stock from the database, saves a `pending` order and takes the items out of stock.
2. The customer pays on Stripe's page.
3. Stripe sends a signed message to the server, and only that changes the order to `paid`.
4. If the customer cancels, or does not pay in about 30 minutes, the order is `canceled` and the items go back in stock.

---

## <mark>9. Input Checks</mark>
Every form is checked twice with the same rules from `shared/validate.js`: in React before anything is sent, and again in Express. Checkout shows each message under its own box. Spaces at the start and end are trimmed before checking (passwords are not trimmed).

| Form | Rules |
|---|---|
| Sign up | Name 2 to 50 characters (accents, `'` and `-` are fine), a valid email, password at least 8 characters with at least one letter and one number |
| Sign in | A valid email, password not empty |
| Checkout address | Full name, a street that starts with a house number, Apt/Suite is optional, city, a US state or DC as the code or the full name (saved as `IN`), a 5 digit ZIP, country is United States |
| Admin product | Name 2 to 80 characters, price more than $0 and at most $1000, stock a whole number from 0 to 10000, category from the list, image empty, an `https` link or a local `images/` path |

---

## <mark>10. Database Overview</mark>
The tables are made by the numbered files in `server/sql/migrations`. Each file runs once, and none of them deletes data. The 8 products are in `server/sql/seed-products.sql`.

| Table | What it keeps |
|---|---|
| `users` | Name, email, password hash, role (`customer` or `admin`), and the ReRest id in summer |
| `sessions` | Who is signed in. Only a hash of the cookie is saved |
| `products` | Name, category, `price_cents`, stock, image, texts, the items inside |
| `orders` | The buyer, status, shipping, tax and total in cents, the address, and the Stripe numbers |
| `order_items` | The name and price at the time of purchase, so old orders never change |
| `stripe_events` | Stripe messages we already handled, so the same one never counts twice |
| `migrations` | Which numbered files already ran |

- One user has many orders. One order has many order items. Deleting a product keeps the old order items.
- Order status: `pending`, `paid`, `packed`, `shipped`, `delivered`, `refunded`, `canceled`.
- CHECK rules stop impossible values, like a price of 0 or stock below 0.

---

## <mark>11. Testing</mark>
```
npm test
```

PostgreSQL must be running. Every test file makes its own new database, and deletes it at the end. The shop's own data is never touched, and the tests refuse to run on Neon. They need no keys and no internet.

| File | What it tests |
|---|---|
| `local-only.test.js` | Tests and `db:setup` refuse every database that is not on this computer |
| `database.test.js` | The migrations, also with the data of the class version |
| `api.test.js` | Products, input checks, strange requests |
| `accounts.test.js` | Sign-in, who may see what, limits, requests from other websites |
| `rerest-sign-in.test.js` | The summer sign-in with a fake ReRest |
| `payments.test.js` | Paid, canceled, expired, failed, refunded, the same message twice, double click, two people and the last item, no keys, live keys |

---

## <mark>12. Known Issues and Future Improvements</mark>
- Stripe is only tested with a pretend Stripe so far. Next step: my own Stripe test keys.
- Sales tax is not decided, so it is $0. The server refuses live payments until then (`shared/shop-config.js`).
- The product photos are AI pictures and will be replaced with real ones.
- Admin cannot hide products, upload photos or add tracking numbers yet. This is Step 5 in the plan.
- Sign-in with ReRest is ready but not connected. See [`docs/CONNECT-TO-REREST.md`](./docs/CONNECT-TO-REREST.md).

---

## <mark>13. AI Use Statement</mark>
I used Claude and Claude Code during this project. I used them to plan the structure for some tasks, also write and fix parts of the code (Express routes, input checks, tests) and to explain errors I did not understand for the new things  i have never used befor. I read, ran and tested changes myself and fixed things when they broke. This helped me understand how data moves from React to Express to PostgreSQL. The part I understand least is still the order transaction code, and I want to practice writing that myself in future.
