// Connects to Stripe with the keys from server/.env.
// Without keys this returns null: the shop runs, and checkout says payments are not set up yet.

import Stripe from 'stripe';

export const NOT_SET_UP = 'Payments are not set up yet.';

export function connectStripe(settings) {
  // Both are needed. With only the first one we could take money and never hear that it was paid.
  if (!settings.stripeSecretKey || !settings.stripeWebhookSecret) {
    return null;
  }
  return {
    client: new Stripe(settings.stripeSecretKey, { timeout: 20000, maxNetworkRetries: 2 }),
    webhookSecret: settings.stripeWebhookSecret,
    isLive: settings.stripeIsLive,
  };
}
