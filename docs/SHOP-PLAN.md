# ReRest Shop: plan to make it a real store

Branch: `shop-ready`. Goal: works fully in test mode now, connects to ReRest in summer 2027.

How to read it: `[ ]` = to do, `[x]` = done. **High** = the store is not safe or does not work without it. **Medium** = needed before opening. **Low** = nice to have.

Checked on December 25, 2026, on a copy of the code with its own throwaway database. No app code was changed.

---

## 1. Questions for you (all answered)

| # | Question | What I suggest |
|---|---|---|
| Q1 | *Done.* **The `cs499-final` tag did not exist**, not on this computer and not on GitHub. Which commit did you submit? | The last commit on `main` is `0e577d2` ("Milestone 4"). If that is the one, I can make the tag there, or you can. I will not make it without your OK. |
| Q2 | **Sales tax.** Today the shop charges 7% to every state, but the code calls it Indiana tax. | Set tax to $0 in one config file until you decide. The server refuses live payments while tax is undecided. |
| Q3 | **Merging the PR into `main`** changes what your professor sees on GitHub. | Open the PR but do not merge it until your grade is final. |
| Q4 | **The 10% welcome offer** is in Figma, but not in your brief. | Leave it out, and take "after discounts" out of the top bar, because the shop has no discounts. |
| Q5 | **Who can open the shop admin?** Figma says Admin and Facilities. | Admin only. Facilities staff look after restrooms, not orders. |

Your answers: Q1 is `0e577d2`, and my suggestions for Q2 to Q5. The site address also stays in one setting (`SITE_URL`), because the domain is not confirmed yet.

---

## 2. What works today

- All 6 API tests pass, lint is clean and the build works (about 95 kB of JavaScript, zipped).
- 15 screens opened at 390, 834 and 1440 px with no page errors. The desktop looks like your Figma.
- The server reads prices from the database, not from the browser.
- Two people buying the last item: one gets it, the other gets a clear message.
- SQL uses parameters, so typed text cannot change a query. Passwords are saved as hashes.
- Old orders keep the item name and price they were bought with.

---

## 3. Problems I found

"Tested" = I made it happen. "Read" = I saw it in the code.

### Security

| Level | Problem | How I know |
|---|---|---|
| High | Anyone can read **every order**, with names, emails and addresses, without signing in (`GET /api/orders`, `?email=`, `/api/orders/1042`) | Tested |
| High | Anyone can add, edit and **delete products** without signing in | Tested |
| High | Anyone can change any order. I marked an unpaid order as shipped | Tested |
| High | Anyone can place an order in another person's name, because the server trusts the `userId` the browser sends. It is saved as "paid" with no payment | Tested |
| High | `npm run db:setup` and `npm test` **delete all tables** in whatever database `server/.env` points to. With a Neon address, that is the real store | Read |
| High | No sessions. The server never knows who is signed in | Read |
| High | No limit on password guesses (25 wrong ones in a row, all answered) | Tested |
| High | Any website may call the API (CORS `*`), and there are no security headers | Tested |
| High | Vite 8.3.5 has a **critical** known hole in its dev server (GHSA-p4f5-76q4-ffq7). It affects your computer while `npm run dev` runs, not the built site | `npm audit` |
| Medium | Sign-in answers in about 80 ms for a real email and 1 ms for an unknown one, so a stranger can find out who has an account | Tested |
| Medium | No longest length for text. A 90,000 letter description was saved | Tested |

### Bugs

| Level | Problem | How I know |
|---|---|---|
| High | Many people buying the same two items at once: **34 of 60 orders failed** with a server error. The database rows are locked in a different order each time | Tested |
| High | Refreshing the page signs you out and empties the bag | Tested |
| High | 7% tax is charged to every state | Read |
| Medium | Bad input gives "Something went wrong" (500) instead of a clear message: very big ids, a very large request, a broken link, `?email=` twice, the same sign-up sent twice | Tested |
| Medium | Names like "José García" and "Anne O'Neil-Smith" are refused at sign-up | Tested |
| Medium | My orders scrolls sideways on phones (110 px too wide at 390 px) | Tested |
| Medium | Pop-ups: Escape does not close them, and the keyboard stays on the page behind | Tested |
| Medium | Many tap areas are under 44 px: category buttons (40), Login on phones (40), Edit, Delete, Remove, View order and the back links (21 to 27) | Tested |
| Medium | Hard to read text in 2 places: the inactive sign-in tab (2.05, needs 4.5) and "Waiting for payment" (4.46) | Tested |
| Medium | If stock drops while an item is in the bag, the bag does not say so until payment. A deleted product disappears from the bag with no message | Read |
| Medium | Every page has the same browser title, so Google cannot tell them apart | Tested |
| Medium | Money is saved as decimals, not cents | Read |
| Low | The server prints "Server running" even when its port is already taken | Tested |
| Low | "Back in stock soon." is a promise nobody checked | Read |

### Missing

- Real payments, payment canceled and "confirming payment" screens
- About the shop, Contact, FAQ, Shipping, Returns, Terms, Privacy (the 404 page exists)
- Tracking numbers, the statuses packed, delivered and refunded, low-stock warning, sales totals, photo upload, emails
- Automatic checks on GitHub, and tests for orders, permissions and payments
- **Figma has only the desktop.** The Tablet, Mobile and Email pages are empty. On phones I will keep today's layout and only fix the problems above

### Secrets in git history

I scanned all 144 file versions on both branches (`main` and `gh-pages`). **No real keys**, and `server/.env` was never committed. Only the demo logins are public:

| File | First 4 characters |
|---|---|
| `server/sql/seed.sql` (2 password hashes) | `$2b$` |
| `src/data/users.js` | `shop`, `admi` |
| `README.md` | `shop`, `trav` |
| `server/tests/api.test.js` | `shop`, `test` |

They are fine on your computer, but must never exist in the real store, because everyone can read them.

### Old packages and extra code

- Update: vite 8.3.5 → 8.4.6 (High, see above), @vitejs/plugin-react, oxlint, react-router-dom, @types/react (small updates).
- The same rules are written twice, once for React and once for the server: states, categories, prices, form checks. They can drift apart, so I will keep one copy.
- `@types/react` and `@types/react-dom` are not needed (the project has no TypeScript).
- `npm run deploy` would replace your class site. I will remove that script on this branch so nobody runs it by mistake.

---

## 4. Good to know for summer

- **Product photos are AI pictures.** Your Figma says "replace with inventory photos". Customers must see the real product, so this is needed before opening.
- **The domain.** ReRest's own plan (November 13) says rerests.com had expired and was for sale. Please check that you own it.
- **`/api` on rerests.com belongs to ReRest**, so the shop's API will live at `/shop/api`.
- **ReRest account ids are text, the shop's are numbers.** The shop will keep a small customer row with a `rerest_user_id` and no password. The customer still has only one account.
- **ReRest signs people in with a cookie for the whole site**, so rerests.com/shop gets it too. The shop server will ask ReRest "who is this?" on every request, and never trust the browser.

---

## 5. Tasks

### Step 1. Check
- [x] Check the code, the design, the packages and the git history
- [x] Write this plan
- [x] **Your OK** (December 25: suggestions for Q2 to Q5 accepted, and `cs499-final` is now a tag on `0e577d2`)

### Step 2. Database (ready for Neon)
- [x] **High** First: `db:setup` and `npm test` refuse any database that is not on this computer
- [x] **High** Update Vite and the other packages, remove `npm run deploy`
- [x] **High** One settings file for the server: reads `server/.env`, uses SSL for Neon, works with local Postgres
- [x] **High** Numbered migrations (`001_...sql`) that run once each and never delete data. `db:setup` no longer drops tables
- [x] **High** Money in cents, with keys, checks and indexes
- [x] **High** Seed for products only. Demo users and demo orders in their own script that only runs on a local database
- [x] **High** Tests make their own throwaway local database and refuse to run on anything else

### Step 3. Accounts and security
- [x] **High** Sessions saved in the database, with httpOnly cookies (secure on the real site)
- [x] **High** One small auth module with two modes: `local` now, `rerest` in summer (explained, not connected)
- [x] **High** Every admin route checked on the server
- [x] **High** Buyers open only their own orders. Remove `?email=` and the `userId` from the browser
- [x] **High** Limits on sign-in, sign-up and checkout
- [x] **High** Strict CORS, security headers and protection against forged requests
- [x] **High** Check the input on every route, with longest lengths and clear messages instead of 500
- [x] **Medium** Same answer time for known and unknown emails, and names with accents, ' and -
- [x] **Medium** Demo login buttons only on your computer
- [x] **Medium** One shared copy of the form rules, states and categories
- [x] **High** Tests: guest, buyer, other buyer and admin on every route

### Step 4. Payments (Stripe test mode)
- [x] **High** One config file for shipping price and tax
- [x] **High** Without keys the shop runs and checkout says "Payments are not set up yet."
- [x] **High** Refuse live keys unless `ALLOW_LIVE_PAYMENTS=true`
- [x] **High** Pay: save a pending order, hold the stock for 30 minutes, open Stripe's page
- [x] **High** Always lock products in the same order (fixes the failed orders)
- [x] **High** Signed webhook marks the order paid. The success page only waits and shows the result
- [x] **High** Canceled, expired and failed: give the stock back once, keep the bag
- [x] **High** Refunded, the same webhook twice, double click on Pay, two people and the last item
- [x] **High** Tests for all of these with a fake Stripe, no keys
- [x] **STOP: you test** (tested, it works)

### A. Add to bag without a pop-up
- [x] **High** Remove the pop-up. The button says "Added ✓" for 1.5 seconds
- [x] **High** The bag number goes up softly, and one small note with "View bag" closes by itself after 3 seconds
- [x] **High** Screen readers hear it. "Only 2 left" shows next to the button
- [x] **High** Browser test

### B. Product photos
- [x] **High** Several photos per product, in order. Upload, reorder and remove in the admin
- [x] **High** Works now with a local folder. Uses Cloudinary when its keys are there
- [x] **High** Only JPG, PNG and WebP, with a size limit, checked on the server. Small versions for fast pages
- [x] **High** Desktop: soft fade to photo 2. With one photo, hovering does nothing. No zoom
- [x] **High** Phone: photo 1 on the card, swipe on the product page. No fade with "reduce motion"
- [x] **High** Server and browser tests (one photo and two photos)

### C. Discount codes
- [x] **High** Table for the codes, and the code and saved amount in each order
- [x] **High** The server checks the code when it is applied and again when Pay is clicked
- [x] **High** Same total on the page, on Stripe and in the order. Products only, never a total of zero
- [x] **High** A canceled or expired order gives the use back. Two people cannot take the last use
- [x] **High** Limit wrong tries
- [x] **High** Checkout: "Have a discount code?", Apply, "You save $X", Remove
- [x] **High** Admin page "Discount codes"
- [x] **Medium** Code and saved amount in My orders, the admin order page and the order email
- [x] **Medium** One test code, only on a local database
- [x] **High** Server tests for every rule, and a browser purchase with a code

### Step 5. Complete the store
- [x] **High** Bag saved after refresh, with a message when stock or price changed
- [x] **High** Order done page, My orders, order details with tracking number
- [x] **High** Admin orders: paid, packed, shipped, delivered, refunded, and tracking number. An unpaid order can never be shipped
- [x] **High** Admin products: hide instead of delete, so nothing is lost
- [x] **High** Admin stock edits send the change (+5), not the new number, so they never overwrite a sale made at the same moment
- [x] **Medium** Low-stock warning and simple sales totals
- [x] **Medium** Product photos ready for Cloudinary, off without keys (done in B)
- [x] **Medium** Emails (order received, shipped) ready for Resend, off without keys
- [x] **Medium** Pages: About the shop, Contact, FAQ, Shipping, Returns, Terms, Privacy. Legal text marked DRAFT
- [x] **Low** Remove "Back in stock soon." and other promises nobody checked

### Step 6. Look and quality
- [x] **High** Normal links under `/shop` instead of `#`. The product list moves from `/shop` to `/products`, so it is `/shop/products` and not `/shop/shop`
- [x] **Medium** Colors and fonts in one file. Poppins and Alexandria served by the shop itself, not Google
- [x] **Medium** Phones: My orders and the admin tables without sideways scrolling
- [x] **Medium** Tap areas of 44 px or more, readable contrast
- [x] **Medium** Pop-ups: Escape closes, keyboard stays inside, then goes back to the button
- [x] **Medium** Loading, empty and error states on every page
- [x] **Medium** Smaller images in the right size for each screen
- [x] **Medium** Titles, descriptions and product data for Google, with noindex until launch (one setting)
- [x] **Low** Footer links from Figma. No social icons until the accounts are real

### Step 7. Ready for summer
- [x] **High** `server/.env.example` with every setting explained in one line, no real values
- [x] **High** GitHub Actions: lint, build, tests
- [x] **High** `docs/SETUP-KEYS.md`: Neon, Stripe, Resend, Cloudinary, step by step
- [x] **High** `docs/CONNECT-TO-REREST.md`: rerests.com/shop, sign-in, live payments, moving data, the link, tests, how to undo
- [x] **High** `docs/OWNER-TODO.md`: what only you can do
- [x] **Medium** Update the README (the AI Use Statement stays exactly as it is)
- [ ] **High** One full check: lint, build, all tests, and a browser test of a whole purchase with a fake Stripe
- [ ] **High** Push and open the PR, with the Chrome and phone checklist
- [ ] **STOP: you test**

---

## 6. What only you can decide

The list to tick off is in [`docs/OWNER-TODO.md`](./OWNER-TODO.md).

- Sales tax: where you must collect it, and if shipping is taxed. Ask Indiana's Department of Revenue or an accountant
- Shipping price (now $4, free from $75), who ships and how fast
- Returns, especially for opened hygiene products
- The business name, address and contact email for Terms, Privacy and Contact
- Real product photos, and what is really inside each kit
- Real stock numbers and prices (today's are sample data)

---

## 7. Rules I follow

- Commit after each task and mark it `[x]`. Stop after Step 4 and at the end.
- Never deploy, never take a live payment, never delete data, never ask for keys in chat.
- Never edit `~/Projects/rerest` or the class site (`gh-pages`).
- Simple code with short comments, so you can explain it.
