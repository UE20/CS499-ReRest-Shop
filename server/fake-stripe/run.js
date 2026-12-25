// "npm run server:fake": the real shop server with a pretend Stripe, so you can try
// the whole purchase without keys. No real money and no real cards.
// It only runs with a database on this computer, so it can never be used in the real store.

import express from 'express';
import settings from '../settings.js';
import { requireLocalDatabase } from '../local-only.js';
import { createApp } from '../app.js';
import { startServer } from '../start.js';
import { makeFakeStripe } from './client.js';
import { formatPrice } from '../../shared/money.js';
import { BASE_PATH } from '../../shared/shop-config.js';

requireLocalDatabase(settings.databaseUrl, 'The pretend Stripe');

const server = 'http://localhost:' + settings.port;
const fake = makeFakeStripe(server + '/fake-stripe/');

// Sends a message to the shop, the way Stripe does.
async function deliver({ payload, signature }) {
  const response = await fetch(server + BASE_PATH + '/api/stripe/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'stripe-signature': signature },
    body: payload,
  });
  console.log('Pretend Stripe sent ' + JSON.parse(payload).type + ', the shop answered ' + response.status);
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (letter) => '&#' + letter.charCodeAt(0) + ';');
}

const page = (body) => `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Pretend Stripe</title>
<style>body{font:16px/1.5 system-ui;max-width:420px;margin:40px auto;padding:0 16px;color:#263069}
button{display:block;width:100%;min-height:48px;margin:12px 0;font:inherit;border:1px solid #263069;border-radius:8px;background:#fff;color:#263069;cursor:pointer}
button.pay{background:#263069;color:#fff}li{display:flex;justify-content:space-between}ul{padding:0;list-style:none}</style>
<h1>Pretend Stripe</h1><p>For testing only. No real card and no real money.</p>${body}</html>`;

const router = express.Router();
router.use(express.urlencoded({ extended: false }));

router.get('/:id', (req, res) => {
  const session = fake.sessions.get(req.params.id);
  if (!session || session.status !== 'open') {
    return res.status(410).send(page('<p><strong>This payment page is closed.</strong></p>'));
  }
  const lines = session.options.line_items.map(
    (line) => `<li><span>${escapeHtml(line.price_data.product_data.name)} × ${line.quantity}</span>
      <span>${formatPrice(line.price_data.unit_amount * line.quantity)}</span></li>`,
  );
  const note = req.query.declined ? '<p role="alert"><strong>The card was declined. Try again or cancel.</strong></p>' : '';
  res.send(page(`<ul>${lines.join('')}</ul><p><strong>Total ${formatPrice(session.amount_total)}</strong></p>${note}
    <form method="post">
      <button class="pay" name="do" value="pay">Pay ${formatPrice(session.amount_total)}</button>
      <button name="do" value="late">Pay, but Stripe's message comes 8 seconds late</button>
      <button name="do" value="decline">Use a card that is declined</button>
      <button name="do" value="cancel">Cancel and go back</button>
      <button name="do" value="expire">Wait too long (the page runs out)</button>
    </form>`));
});

router.post('/:id', async (req, res) => {
  const session = fake.sessions.get(req.params.id);
  const action = (req.body || {}).do;
  if (!session || session.status !== 'open') {
    return res.redirect(303, req.originalUrl);
  }
  if (action === 'pay') {
    await deliver(fake.pay(session.id));
    return res.redirect(303, session.options.success_url);
  }
  if (action === 'late') {
    const message = fake.pay(session.id);
    setTimeout(() => deliver(message), 8000);
    return res.redirect(303, session.options.success_url);
  }
  if (action === 'decline') {
    await deliver(fake.decline(session.id));
    return res.redirect(303, '/fake-stripe/' + session.id + '?declined=1');
  }
  if (action === 'expire') {
    await deliver(fake.runOut(session.id));
    return res.redirect(303, '/fake-stripe/' + session.id);
  }
  res.redirect(303, session.options.cancel_url);
});

const app = express();
app.use('/fake-stripe', router);
app.use(createApp(fake));

console.log('Using a PRETEND Stripe. Payments here are not real.');
await startServer(app, fake);
