# Connecting the shop to ReRest (summer 2027)

Nothing here is switched on yet. Do the parts in this order. Each part has a test and a way back, so you can stop after any of them.

`your-domain` means the address you decide on. It is only written in one place, `SITE_URL` in `server/.env` on the server.

**Before you start**

- [ ] Everything in [`OWNER-TODO.md`](./OWNER-TODO.md) under "Before the shop can open" is done
- [ ] The keys work in test mode ([`SETUP-KEYS.md`](./SETUP-KEYS.md))
- [ ] `npm test` and `npm run test:browser` pass

---

## 1. Put the shop at your-domain/shop

The shop is one Node program. It serves the site and the API together, both under `/shop`.

**The shop server** (its own app next to ReRest, for example in Dokploy)

- [ ] Get the code from this repo. Build: `npm ci && npm run build`. Start: `npm run server`. Node 22 or newer.
- [ ] Settings of this app (not in Git):

  | Setting | Value |
  |---|---|
  | `SITE_URL` | `https://your-domain` (without `/shop`) |
  | `DATABASE_URL` | the Neon address of a new database, only for the real shop |
  | `PORT` | for example `3001` |
  | `TRUST_PROXY` | how many proxies are in front. Cloudflare + Dokploy's own proxy = `2` |
  | Stripe, Resend, Cloudinary | see `SETUP-KEYS.md`. Still the **test** keys from Stripe |
  | `ALLOW_SEARCH_ENGINES` | `false` for now |

- [ ] Make the tables: `npm run db:migrate`
- [ ] Use Cloudinary for photos. A server like this can lose the `server/uploads` folder with every update.
- [ ] Nobody may reach the port from outside. Only the proxy may.

**The proxy** (Dokploy → the shop app → Domains)

- [ ] Send `your-domain/shop` and everything under it to the shop's port. Keep `/shop` in the path. Do not strip it.
- [ ] Everything else still goes to ReRest.
- [ ] If Cloudflare has a bot check, let `/shop/api/stripe/webhook` through. Stripe is not a browser. The shop checks Stripe's signature itself.

**Test:** `https://your-domain/shop/` shows the shop, `https://your-domain/shop/bag` works after a refresh, `https://your-domain/` is still ReRest.

**To undo:** remove the `/shop` rule from the proxy. ReRest's own "Coming soon" page is back at once.

---

## 2. Use ReRest's sign-in

Today `AUTH_MODE=local`: the shop has its own small accounts, only for testing. In summer `AUTH_MODE=rerest`: people sign in on ReRest, and the shop has no passwords at all.

**How it works**

1. A customer signs in on ReRest. ReRest puts its cookie in the browser.
2. The shop is on the same address (`/shop`), so the browser sends that cookie to the shop server too.
3. The shop server passes the cookie to ReRest (`/api/auth/get-session`) and asks "who is this?".
4. ReRest answers with the id, name, email and role, or with nothing. The shop never believes the browser about any of these.
5. The shop keeps one small row per customer (the ReRest id, the name, the email, no password), because orders need a customer number.

**What to know**

- Only the ReRest role `admin` can open the shop admin. `facilities` and `user` are customers.
- The role is asked on every request, so a removed admin loses access at once.
- If ReRest does not answer, nobody is let in, and the shop says "Sign-in is not available right now." Browsing products still works.
- Test accounts from `local` mode are **not** joined to ReRest accounts, even with the same email. That way nobody can get another person's orders by using their email.

**To switch it on**

- [ ] Settings of the shop: `AUTH_MODE=rerest`, and `REREST_API_URL=` the address of the ReRest API as the shop server reaches it (on the same server, something like `http://localhost:4000`).
- [ ] In `src/pages/SignInPage.jsx`: instead of the form, open ReRest's own page with `window.location.assign('/signin?next=/shop' + cameFrom)`. Every Login button of the shop already leads to this one page.
- [ ] In `src/api.js`: `logOut` sends its POST to ReRest's `/api/auth/sign-out`.
- [ ] In ReRest: after signing in, a `next` that starts with `/shop` must open as a full page load, because the shop is another app.
- [ ] In ReRest: add the shop server to `TRUSTED_PROXIES`. ReRest limits requests per visitor address, and without this all shop visitors count as one person.

The code is in `server/auth/`: `index.js` (picks the mode), `local.js` (now) and `rerest.js` (summer). `server/tests/rerest-sign-in.test.js` tries the summer mode against a small fake ReRest.

**Test:** guest, customer, facilities and admin. Sign out in the shop and check ReRest, then the other way round.

**To undo:** set `AUTH_MODE=local` again, take back the two changes in the shop code, build and restart. No data changes.

---

## 3. Move the data

The real shop starts with a new, empty database. Test orders and test accounts stay behind on purpose.

You only move products. The easy way is to type them again in the admin of the real shop, because today's texts, prices and photos are samples anyway. If you already have many real products, copy them. The photos must be on Cloudinary for this.

- [ ] In the new database, only run `npm run db:migrate`, and not `db:seed`.
- [ ] Copy the products and their photos. Use your own two addresses, and never save this command anywhere, because it has passwords in it:
  ```
  pg_dump --data-only --table=products --table=product_photos "OLD ADDRESS" > products.sql
  psql -v ON_ERROR_STOP=1 --single-transaction "NEW ADDRESS" -f products.sql
  ```
- [ ] Check every product in the admin: price, stock, photos, texts.
- [ ] Switch on backups. Neon can go back in time. Look at how many days your plan has.

**To undo:** the old database is not changed by this. Put its address in `DATABASE_URL` again.

---

## 4. Real payments

The server refuses a live key until **all** of these are true, so real payments can never start by accident.

- [ ] Sales tax is decided in `shared/shop-config.js`, and `TAX_DECIDED` is `true`
- [ ] Shipping prices are decided in the same file
- [ ] Every info page is approved (`isDraft: false` in `src/pages/info/texts.jsx`), and `CONTACT_EMAIL` is filled in
- [ ] Your Stripe account is activated: business details, bank account, and the name customers see on their card statement
- [ ] In Stripe's **live** mode: a new webhook endpoint with the 6 events from `SETUP-KEYS.md`
- [ ] Settings: the live `STRIPE_SECRET_KEY`, the live `STRIPE_WEBHOOK_SECRET`, and `ALLOW_LIVE_PAYMENTS=true`

**Test:** buy the cheapest product with your own card. Check the order in the admin, the email, and the payment in Stripe. Then refund it in Stripe, and check that the order says "Refunded".

**To undo:** empty `STRIPE_SECRET_KEY` and restart. Checkout then says "Payments are not set up yet.", and everything else still works. First finish or refund open orders in Stripe. Keep the webhook in Stripe, and put the key back for a moment if you need to handle a late message.

---

## 5. Change "Coming soon" to the real link

These changes are in the ReRest project, not here. Today a click on Shop stays inside ReRest's app and shows "Coming soon". The shop is another app, so each link must be a normal `<a href="/shop/">` that loads the page, not a React Router link.

- [ ] `apps/web/src/components/layout/Header.tsx`: the Shop link
- [ ] `apps/web/src/components/layout/PhoneMenu.tsx`: the ReRest Shop card
- [ ] `apps/web/src/config.ts`: the ReRest Shop link in the footer
- [ ] `apps/web/src/App.tsx`: the route `/shop` with `ShopPage`. Leave the page file, so you can go back

**To undo:** take back this one change in ReRest.

---

## 6. Let Google in

- [ ] Shop setting: `ALLOW_SEARCH_ENGINES=true`, then restart
- [ ] Check that ReRest's `robots.txt` does not block `/shop`
- [ ] Open a product in Google's [Rich Results Test](https://search.google.com/test/rich-results)

**To undo:** set it to `false` and restart.

---

## The full test list

On a computer and on a phone, at the real address:

- [ ] ReRest → Shop link → shop → logo and links work, refresh works on every page
- [ ] Search, category, sort, a sold-out product
- [ ] Guest fills the bag, signs in on ReRest, and comes back to the same bag
- [ ] Buy: normal card, declined card, go back from Stripe, close the tab after paying
- [ ] Buy with a discount code. The total is the same in the shop, on Stripe, in My orders and in the email
- [ ] Admin: the new order is there. Pack it, ship it with a tracking number, and the customer sees it
- [ ] Refund in Stripe, and the order says "Refunded"
- [ ] A customer cannot open `/shop/admin`, or another person's order
- [ ] Emails arrive and are not in spam
- [ ] The terminal of the server shows no errors

## To undo everything

1. Take back the link change in ReRest (part 5).
2. Remove the `/shop` rule from the proxy (part 1). Visitors see "Coming soon" again.
3. Finish or refund open orders in Stripe, then empty the live key.

The database stays as it is, so nothing is lost and you can switch back on later.
