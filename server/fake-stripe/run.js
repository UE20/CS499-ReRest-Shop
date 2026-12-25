// "npm run server:fake": the real shop server with a pretend Stripe, so you can try
// the whole purchase without keys. No real money and no real cards.
// It only runs with a database on this computer, so it can never be used in the real store.

import express from 'express';
import settings from '../settings.js';
import { requireLocalDatabase } from '../local-only.js';
import { createApp } from '../app.js';
import { startServer } from '../start.js';
import { makeFakeStripe } from './client.js';
import { setMailer } from '../emails/index.js';
import { fakeStripePage } from './page.js';

requireLocalDatabase(settings.databaseUrl, 'The pretend Stripe');

// The same computer name as the site, so a phone on the same Wi-Fi can open the pretend payment page too.
const server = 'http://' + new URL(settings.siteUrl).hostname + ':' + settings.port;
const fake = makeFakeStripe(server + '/fake-stripe/');

const app = express();
app.use('/fake-stripe', fakeStripePage(fake, server));
app.use(createApp(fake));

// Emails are not sent either, they are only shown here.
setMailer({
  async send({ to, subject, text }) {
    console.log('\n--- Pretend email to ' + to + ' ---\n' + subject + '\n\n' + text + '\n---\n');
  },
});

console.log('Using a PRETEND Stripe. Payments here are not real.');
await startServer(app, fake);
