// POST /stripe/webhook: messages from Stripe. There is no sign-in here, the signature is the proof.

import express from 'express';
import { NOT_SET_UP } from '../payments/stripe.js';
import { readEvent, handleEvent } from '../payments/webhook.js';
import { sendWaitingEmails } from '../emails/index.js';

export default function stripeWebhookRoutes(stripe) {
  const router = express.Router();

  // express.raw keeps the exact bytes, because the signature is made from them.
  router.post('/webhook', express.raw({ type: 'application/json', limit: '1mb' }), async (req, res) => {
    if (!stripe) {
      return res.status(503).json({ message: NOT_SET_UP });
    }
    let event;
    try {
      event = readEvent(stripe, req.body, req.get('stripe-signature') || '');
    } catch {
      return res.status(400).json({ message: 'The signature is not valid.' });
    }
    await handleEvent(stripe, event);
    sendWaitingEmails(); // "We got your order". Stripe does not have to wait for it.
    res.json({ received: true });
  });

  return router;
}
