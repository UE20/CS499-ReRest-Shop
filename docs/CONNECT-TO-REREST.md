# Connecting the shop to ReRest (summer 2027)

Nothing here is switched on yet. This file grows in Step 7 (address, live payments, moving data, undo). For now it explains the sign-in.

## Sign-in: one ReRest account for both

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

- [ ] In `server/.env`: `AUTH_MODE=rerest` and `REREST_API_URL=` the address of the ReRest API as the shop server reaches it (on the same server, something like `http://localhost:4000`).
- [ ] In `src/App.jsx`: `openSignIn` and `startCheckout` open ReRest's sign-in page, `/signin?next=/shop/bag`. ReRest must open the way back as a full page load, because `/shop` is another app.
- [ ] In `src/App.jsx`: `signOut` calls ReRest's `/api/auth/sign-out`.
- [ ] ReRest limits requests per visitor address. Add the shop server to ReRest's `TRUSTED_PROXIES`, or all shop visitors count as one person.
- [ ] Set `TRUST_PROXY` in the shop's `server/.env` to the number of proxies in front of it.
- [ ] Test: guest, customer, facilities, admin, sign out in one place and check the other.

**To undo it:** set `AUTH_MODE=local` again and restart the server. No data changes.

The code is in `server/auth/`: `index.js` (picks the mode), `local.js` (now) and `rerest.js` (summer). `server/tests/rerest-sign-in.test.js` tries the summer mode against a small fake ReRest.
