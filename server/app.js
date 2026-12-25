// The Express app for ReRest Shop: the API routes and the JSON error messages.
// index.js starts it with Stripe. The tests make it with a pretend Stripe.

import express from 'express';
import settings from './settings.js';
import { ShopError } from './errors.js';
import { securityHeaders, neverCache, onlyFromOurSite } from './security.js';
import productRoutes from './routes/products.js';
import orderRoutes from './routes/orders.js';
import checkoutRoutes from './routes/checkout.js';
import stripeWebhookRoutes from './routes/stripe-webhook.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import { BASE_PATH } from '../shared/shop-config.js';

// The API lives under the shop's path, like example.com/shop/api
const API = BASE_PATH + '/api';

// stripe is null when there are no keys. Everything except paying still works.
export function createApp(stripe) {
  const app = express();

  // Behind a proxy like Cloudflare, this finds the visitor's real address for the limits.
  app.set('trust proxy', settings.trustProxy);

  app.use(securityHeaders);
  app.use(neverCache);

  // Stripe's messages come from Stripe and not from our site, so they are read before the next check.
  app.use(API + '/stripe', stripeWebhookRoutes(stripe));

  app.use(onlyFromOurSite);
  // Read JSON bodies into req.body. No real request is bigger than 50 kB.
  app.use(express.json({ limit: '50kb' }));

  // Quick check that the server is up.
  app.get(API, (req, res) => {
    res.json({ message: 'ReRest Shop API is running.' });
  });

  app.use(API + '/products', productRoutes);
  app.use(API + '/orders', orderRoutes);
  app.use(API + '/checkout', checkoutRoutes(stripe));
  app.use(API + '/auth', authRoutes);
  app.use(API + '/admin', adminRoutes);

  // No route matched
  app.use(() => {
    throw new ShopError(404, 'Route not found.');
  });

  // Every error ends up here. Express needs all 4 parameters to know this is the error handler.
  // The details only go to the terminal. The browser gets a short message, never the details.
  app.use((error, req, res, _next) => {
    if (error instanceof ShopError) {
      return res.status(error.status).json({ message: error.message });
    }
    // Express found a problem with the request itself, like broken JSON or a broken link.
    if (error.status === 413) {
      return res.status(413).json({ message: 'That is too much text. Please make it shorter.' });
    }
    if (error.status >= 400 && error.status < 500) {
      return res.status(400).json({ message: 'The request is not valid.' });
    }
    console.error(error);
    res.status(500).json({ message: 'Something went wrong on the server. Please try again.' });
  });

  return app;
}
