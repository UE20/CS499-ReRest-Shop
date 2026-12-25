# Setting up the keys

The shop runs without any of these. Add them one at a time, in any order. Each one switches on one thing:

| Service | What it switches on | Without it |
|---|---|---|
| Neon | An online database | The database on your computer |
| Stripe | Paying (test mode, no real money) | Checkout says "Payments are not set up yet." |
| Resend | Emails for "order received" and "order shipped" | No emails |
| Cloudinary | Product photos online | Photos are saved in `server/uploads` |

**Three rules**

- Keys only go in the file `server/.env`. Git ignores this file, so it never reaches GitHub.
- Never paste a key in a chat, an email, a screenshot or any other file.
- After changing `server/.env`, stop the server (Ctrl + C) and start it again: `npm run server`. It says in the terminal what is on and what is off.

If you do not have the file yet: `cp server/.env.example server/.env`

---

## 1. Neon (database)

1. Make an account on [neon.com](https://neon.com) and create a project. Pick a region close to you, like US East.
2. Open the project and click **Connect**.
3. Turn **Connection pooling** off, and copy the address. It starts with `postgresql://` and ends with something like `?sslmode=require`.
4. In `server/.env`:
   - put your **old** local address in `TEST_DATABASE_URL`, so `npm test` still works
   - put the Neon address in `DATABASE_URL`
5. Make the tables, and add the 8 sample products:
   ```
   npm run db:migrate
   npm run db:seed
   ```
   Do not use `npm run db:setup` here. It adds demo accounts, and it refuses to run on Neon.
6. Start the site, sign up with your own email, then make yourself an admin:
   ```
   npm run db:admin -- your@email.com
   ```

**It works when** the products show, and your avatar menu has "Admin panel".

**To go back:** put the local address in `DATABASE_URL` again.

---

## 2. Stripe (test payments)

You need two values: a **secret key**, and a **webhook secret**. The webhook is how Stripe tells the shop "this order is paid". Without it, orders would stay "Pending payment".

**The secret key**

1. Make an account on [stripe.com](https://stripe.com). You do not need to fill in business details for tests.
2. Make sure you are in a **sandbox** or in test mode. The top of the page says so.
3. Search for **API keys** in the dashboard and open that page.
4. Copy the **secret key**. It starts with `sk_test_`. Put it in `STRIPE_SECRET_KEY`.

   The shop does not need the publishable key (`pk_test_`), and it refuses a live key (`sk_live_`).

**The webhook secret, on your computer**

1. Install Stripe's small program, once: `brew install stripe/stripe-cli/stripe`
2. Sign in, once: `stripe login`
3. Start it, and leave this terminal open while you test:
   ```
   stripe listen --forward-to localhost:3001/shop/api/stripe/webhook
   ```
4. It shows a secret that starts with `whsec_`. Put it in `STRIPE_WEBHOOK_SECRET`.
5. Start the shop with `npm run server` (not `server:fake`) and `npm run dev`.

**It works when** the server says that payments are in test mode, and you can buy something with one of [Stripe's test cards](https://docs.stripe.com/testing). Use any future date, any 3 digits and any ZIP:

| Card | What happens |
|---|---|
| `4242 4242 4242 4242` | Paid |
| `4000 0000 0000 0002` | Declined. You can try another card on the same page |
| `4000 0025 0000 3155` | Asks for an extra check first |

Try a refund too: in the Stripe dashboard open the payment and click **Refund**. The order then says "Refunded" in the shop. The items do **not** go back in stock by themselves, because they are often not back yet. Change the stock in the admin when they are.

**The webhook secret, for a shop that is online**

1. In the Stripe dashboard, search for **Webhooks** and add an endpoint (Stripe also calls it a destination).
2. Address: your site address + `/shop/api/stripe/webhook`
3. Choose exactly these 6 events:
   - `checkout.session.completed`
   - `checkout.session.expired`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `payment_intent.payment_failed`
   - `charge.refunded`
4. Copy its **signing secret** (`whsec_...`) into `STRIPE_WEBHOOK_SECRET` on that server. It is not the same one as on your computer.

---

## 3. Resend (emails)

1. Make an account on [resend.com](https://resend.com).
2. Open **Domains** and add a domain you own. A part of it only for emails, like `mail.your-domain.com`, is a good choice.
3. Resend shows a few DNS records. Add them where you manage your domain, exactly as shown. Then wait until Resend says **Verified**. This often takes 15 minutes, and sometimes up to 3 days.
4. Open **API Keys** and create one. It only needs permission to send.
5. In `server/.env`:
   ```
   RESEND_API_KEY=(the key)
   EMAIL_FROM=ReRest Shop <orders@mail.your-domain.com>
   ```

No domain yet? For a first try, `EMAIL_FROM=ReRest Shop <onboarding@resend.dev>` works, but it only reaches the email address of your own Resend account.

**It works when** the server says "Emails are on.", and a test order sends "We got your order RR-...". Only orders from the last day get an email, so old orders are never emailed.

---

## 4. Cloudinary (photos)

1. Make an account on [cloudinary.com](https://cloudinary.com).
2. The dashboard shows your **cloud name**.
3. Open **Settings → API Keys** for the **API key** and the **API secret**. Cloudinary may email you a code before it shows the secret.
4. Put all three in `server/.env`:
   ```
   CLOUDINARY_CLOUD_NAME=
   CLOUDINARY_API_KEY=
   CLOUDINARY_API_SECRET=
   ```

**It works when** the server says "Product photos are saved on Cloudinary.", and a new photo in the admin shows in your Cloudinary library.

Photos you uploaded before stay in `server/uploads` and keep working on this computer. Upload them again before the shop moves to another server.

---

## If something does not work

| You see | Do this |
|---|---|
| "Payments are not set up yet." | `STRIPE_SECRET_KEY` or `STRIPE_WEBHOOK_SECRET` is empty, or the server was not restarted |
| The order stays "Pending payment" | `stripe listen` is not running, or its `whsec_` secret is not the one in `server/.env` |
| "This is a LIVE Stripe key" | You copied the key for real money. Switch Stripe to the sandbox and copy again |
| "RESEND_API_KEY also needs EMAIL_FROM" | Fill in both, or empty both |
| "Cloudinary needs all three" | Fill in all three, or empty all three |
| `npm test` says the database is not local | Put a local address in `TEST_DATABASE_URL` |
| You think someone saw a key | Make a new key on that website, delete the old one, and change `server/.env` |
