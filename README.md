# ReRest Shop
CS-499 Project Milestone 3: Full Stack Prototype

**Live Prototype URL:** https://ue20.github.io/CS499-ReRest-Shop/

My Milestone 1 proposal and wireframes are in [`MILESTONE-1.md`](./MILESTONE-1.md) and the [`wireframes`](./wireframes) folder.

---

## <mark>1. About</mark>
ReRest Shop is the online store for **ReRest**, my restroom finder website. It sells hygiene kits, travel bags, wipes and sanitizer.

The front end is **React and Vite** with **React Router**. The back end is **Node.js and Express**, and the data is saved in **PostgreSQL**. React talks to the server with `fetch`.

The GitHub Pages site is only the front end. It needs the Express server running to load products, so on GitHub Pages it shows a "Could not reach the shop server" message unless the server is running on your computer.

---

## <mark>2. Setup and Run</mark>
You need Node.js and PostgreSQL (I use Postgres.app).

**1. Install the packages**
```
npm install
```

**2. Make the database** (only the first time)
```
createdb rerest_shop
```

**3. Add `server/.env`**. Copy `server/.env.example` and put in your Postgres login:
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
| `npm run build` | Makes the final site in `dist` |
| `npm run deploy` | Publishes the site to GitHub Pages |

The site calls `http://localhost:3001` by default. To use a server somewhere else, set `VITE_API_URL` before building.

---

## <mark>3. Demo Accounts</mark>
These are in the `users` table. Passwords are saved as bcrypt hashes. The sign-in page has buttons that fill these in.

| Role | Email | Password |
|---|---|---|
| Customer | abdo@example.com | shop123 |
| Admin | admin@rerests.com | admin123 |

---

## <mark>4. Screens</mark>
These follow my Milestone 1 wireframes.

| Milestone 1 wireframe | Page in the app |
|---|---|
| Shop home | Shop home + The collection (search, filter, sort) |
| Product details | Product page |
| Cart and checkout | Your bag + checkout pop-up + order confirmation |
| Log in and sign up | Sign in |
| Admin page | Products, Add/Edit product, Orders |
| My Orders | My orders + Order details |

Screen 1 (the Shop button in the ReRest menu) belongs to the main ReRest website.

| Shop home | Product page |
|---|---|
| ![Shop home](screenshots/1-shop-home.jpg) | ![Product page](screenshots/3-product-page.jpg) |

| Bag and checkout | Admin products |
|---|---|
| ![Bag and checkout](screenshots/4-bag-and-checkout.jpg) | ![Admin products](screenshots/6-admin-products.jpg) |

---

## <mark>5. Pages and Routes</mark>
I use `HashRouter`, so links look like `/#/shop`. This way GitHub Pages can open any page.

| Route | Page |
|---|---|
| `/` | Shop home |
| `/shop` | The collection (search, filter, sort) |
| `/product/:id` | Product page |
| `/bag` | Your bag and checkout |
| `/signin` | Sign in and sign up |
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
| `server` | The Express server, routes and SQL files |

Every page shows "Loading..." while it waits, a clear error if something fails, and a message like "Product saved." when a change works.

---

## <mark>6. API Overview</mark>
All routes send and get JSON. Errors come back as `{ "message": "..." }` with status 400 (bad input), 404 (not found) or 500 (server error).

| Method | Route | What it does |
|---|---|---|
| GET | `/api/products` | All products |
| GET | `/api/products/:id` | One product |
| POST | `/api/products` | Admin adds a product |
| PUT | `/api/products/:id` | Admin edits a product |
| DELETE | `/api/products/:id` | Admin deletes a product |
| POST | `/api/auth/signup` | Make an account (password is hashed) |
| POST | `/api/auth/login` | Sign in |
| GET | `/api/orders` | All orders (admin), or `?email=` for one customer |
| GET | `/api/orders/:id` | One order with its items |
| POST | `/api/orders` | Place an order: saves the order and items and lowers the stock in one transaction |
| PATCH | `/api/orders/:id` | Change the status, for example to shipped |

**Read workflow:** the shop loads the products from the database with `GET /api/products`.

**Write workflows:** the admin adds, edits and deletes products. Customers place orders. The admin marks an order as shipped.

---

## <mark>7. Database Overview</mark>
The tables are in `server/sql/schema.sql` and the starting data is in `server/sql/seed.sql` (8 products, 3 orders, 2 users).

| Table | Columns |
|---|---|
| `users` | id, name, email (unique), password_hash, role |
| `products` | id, name, category, price, stock, image, summary, description, includes (text[]) |
| `orders` | id, user_id, created_at, status (pending, paid, shipped), shipping, tax, address (text[]) |
| `order_items` | id, order_id, product_id, name, quantity, price_at_purchase |

`order_items` saves the name and price at the time of purchase, so old orders do not change when a product is edited or deleted.

---

## <mark>8. Next Milestones</mark>
Stripe checkout in test mode, login tokens so the server checks who is an admin, and keeping the bag after a page refresh.
