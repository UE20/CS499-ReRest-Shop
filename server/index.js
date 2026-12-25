// Starts the ReRest Shop server. Run it with "npm run server".
// The routes and error messages are in app.js.

import settings from './settings.js';
import { createApp } from './app.js';
import { startServer } from './start.js';
import { connectStripe } from './payments/stripe.js';
import { connectResend } from './emails/resend.js';
import { setMailer } from './emails/index.js';

const stripe = connectStripe(settings);

if (stripe) {
  console.log('Payments are on (' + (stripe.isLive ? 'LIVE, real money' : 'test mode') + ').');
} else {
  console.log('Payments are off: STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET is empty in server/.env.');
}

const mailer = connectResend(settings);
setMailer(mailer);
console.log(mailer ? 'Emails are on.' : 'Emails are off: RESEND_API_KEY is empty in server/.env.');
console.log('Product photos are saved ' + (settings.cloudinary ? 'on Cloudinary.' : 'in ' + settings.uploadsFolder));

await startServer(createApp(stripe), stripe);
