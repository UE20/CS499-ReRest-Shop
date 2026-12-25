// A small stand-in for Stripe, for tests and for trying the shop without keys.
// It copies the parts of Stripe the shop uses and is strict about the same rules.
// The signatures are real: they are made and checked with Stripe's own code.

import crypto from 'crypto';
import Stripe from 'stripe';

const KNOWN_OPTIONS = [
  'mode', 'allowed_payment_method_types', 'adaptive_pricing', 'line_items', 'customer_email', 'client_reference_id',
  'metadata', 'payment_intent_data', 'expires_at', 'success_url', 'cancel_url', 'discounts',
];

function stripeError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

// pageAddress is where the fake payment page lives, like http://localhost:3001/fake-stripe/
export function makeFakeStripe(pageAddress = 'https://fake-stripe.test/') {
  const webhookSecret = 'whsec_fake_only_for_tests';
  const { webhooks } = new Stripe('sk_test_fake_only_for_tests');
  const sessions = new Map();
  const answersByKey = new Map();
  const coupons = new Map();

  async function create(options, { idempotencyKey }) {
    if (fake.isDown) {
      throw stripeError('Stripe is not answering');
    }
    const sent = JSON.stringify(options);
    const before = answersByKey.get(idempotencyKey);
    if (before) {
      if (before.sent !== sent) {
        throw stripeError('The same key was used with different options', 'idempotency_error');
      }
      return { ...before.session };
    }

    const unknown = Object.keys(options).filter((name) => !KNOWN_OPTIONS.includes(name));
    if (unknown.length > 0) {
      throw stripeError('Unknown option: ' + unknown.join(', '), 'parameter_unknown');
    }
    const minutes = (options.expires_at - Date.now() / 1000) / 60;
    if (minutes < 30 || minutes > 24 * 60) {
      throw stripeError('expires_at must be 30 minutes to 24 hours from now');
    }
    let total = 0;
    for (const line of options.line_items) {
      if (!Number.isInteger(line.price_data.unit_amount) || line.price_data.unit_amount < 0 || line.quantity < 1) {
        throw stripeError('Wrong amount');
      }
      total += line.price_data.unit_amount * line.quantity;
    }

    for (const { coupon: couponId } of options.discounts || []) {
      const coupon = coupons.get(couponId);
      if (!coupon || coupon.used) {
        throw stripeError('This coupon cannot be used', 'resource_missing');
      }
      coupon.used = true;
      total -= coupon.amount_off;
    }
    if (total < 50) {
      throw stripeError('The total must be at least 50 cents', 'amount_too_small');
    }

    const id = 'cs_test_' + crypto.randomBytes(12).toString('hex');
    const session = {
      id: id,
      object: 'checkout.session',
      url: pageAddress + id,
      status: 'open',
      payment_status: 'unpaid',
      payment_intent: null,
      amount_total: total,
      currency: options.line_items[0].price_data.currency,
      metadata: options.metadata,
      options: options, // only for the fake page and the tests
    };
    sessions.set(id, session);
    answersByKey.set(idempotencyKey, { sent, session });
    return { ...session };
  }

  async function createCoupon(options, { idempotencyKey }) {
    if (!coupons.has(idempotencyKey)) {
      if (!Number.isInteger(options.amount_off) || options.amount_off < 1 || options.name.length > 40) {
        throw stripeError('Wrong coupon');
      }
      coupons.set(idempotencyKey, { ...options, id: idempotencyKey });
    }
    return { ...coupons.get(idempotencyKey) };
  }

  function find(id) {
    const session = sessions.get(id);
    if (!session) {
      throw stripeError('No such checkout session', 'resource_missing');
    }
    return session;
  }

  // A signed message, like the ones Stripe sends.
  function message(type, object, changes = {}) {
    const event = { id: 'evt_' + crypto.randomBytes(12).toString('hex'), object: 'event', type, livemode: false, data: { object }, ...changes };
    const payload = JSON.stringify(event);
    return { payload, signature: webhooks.generateTestHeaderString({ payload, secret: webhookSecret }) };
  }

  // What the bank sees. Stripe copies our metadata to the payment and to the charge.
  function paymentOf(session) {
    return { id: session.payment_intent, object: 'payment_intent', metadata: session.options.payment_intent_data.metadata };
  }

  const fake = {
    isDown: false,
    webhookSecret,
    isLive: false,
    sessions,
    coupons,
    client: {
      webhooks,
      coupons: { create: createCoupon },
      checkout: {
        sessions: {
          create,
          retrieve: async (id) => ({ ...find(id) }),
          expire: async (id) => {
            const session = find(id);
            if (session.status !== 'open') {
              throw stripeError('Only an open checkout can be closed');
            }
            session.status = 'expired';
            return { ...session };
          },
        },
      },
    },
    message,

    // What a customer or Stripe can do. Each returns the message Stripe would send to the shop.
    pay(id) {
      const session = find(id);
      if (session.status !== 'open') {
        throw stripeError('This page is closed');
      }
      session.status = 'complete';
      session.payment_status = 'paid';
      session.payment_intent = 'pi_test_' + crypto.randomBytes(12).toString('hex');
      return message('checkout.session.completed', session);
    },
    decline: (id) => message('payment_intent.payment_failed', paymentOf(find(id))),
    runOut(id) {
      const session = find(id);
      session.status = 'expired';
      return message('checkout.session.expired', session);
    },
    refund(id, cents) {
      const session = find(id);
      const payment = paymentOf(session);
      return message('charge.refunded', {
        id: 'ch_test',
        object: 'charge',
        payment_intent: payment.id,
        metadata: payment.metadata,
        amount_refunded: cents,
        refunded: cents === session.amount_total,
      });
    },
  };
  return fake;
}
