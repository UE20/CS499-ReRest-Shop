// Money helpers for React and the server.
// All money is in whole cents (1800 = $18.00), because decimals like 0.1 + 0.2 are not exact.

import {
  SHIPPING_CENTS,
  FREE_SHIPPING_MIN_CENTS,
  MIN_TOTAL_CENTS,
  TAX_PERCENT_BY_STATE,
  TAX_ON_SHIPPING,
} from './shop-config.js';

// 1800 -> "$18.00"
export function formatPrice(cents) {
  return '$' + (cents / 100).toFixed(2);
}

// "18" or "18.5" or "18.50" -> 1800, 1850, 1850. Anything else -> null.
export function dollarsToCents(text) {
  if (!/^\d+(\.\d{1,2})?$/.test(String(text).trim())) {
    return null;
  }
  return Math.round(Number(text) * 100);
}

// Adds up price x quantity for every line. Works for bag lines and order items.
export function calculateSubtotal(lines) {
  let subtotal = 0;
  lines.forEach((line) => {
    subtotal += line.priceCents * line.quantity;
  });
  return subtotal;
}

// How much a code takes off the products. It never takes off more than they cost.
// discount is { kind: 'percent', value: 10 } or { kind: 'amount', value: 500 }.
export function calculateDiscount(subtotalCents, discount) {
  const cents = discount.kind === 'percent' ? Math.round((subtotalCents * discount.value) / 100) : discount.value;
  return Math.min(cents, subtotalCents);
}

// Both of these get the products after the discount.
export function calculateShipping(subtotalCents) {
  return subtotalCents >= FREE_SHIPPING_MIN_CENTS ? 0 : SHIPPING_CENTS;
}

// state is the 2 letter code of the delivery address. States that are not in the list pay no tax.
export function calculateTax(subtotalCents, shippingCents, state) {
  const percent = TAX_PERCENT_BY_STATE[state] || 0;
  const taxedCents = TAX_ON_SHIPPING ? subtotalCents + shippingCents : subtotalCents;
  return Math.round((taxedCents * percent) / 100);
}

// Every amount of one order. The server uses this for the real order, React only to show it.
// discount is null when there is no code. It only lowers the products, never the shipping.
export function calculateTotals(lines, state, discount = null) {
  const subtotalCents = calculateSubtotal(lines);
  let discountCents = discount ? calculateDiscount(subtotalCents, discount) : 0;
  const shippingCents = calculateShipping(subtotalCents - discountCents);

  // The total can never be zero, for example with a 100% code and free shipping.
  const missingCents = MIN_TOTAL_CENTS - (subtotalCents - discountCents + shippingCents);
  if (discountCents > 0 && missingCents > 0) {
    discountCents = Math.max(discountCents - missingCents, 0);
  }

  const productsCents = subtotalCents - discountCents;
  const taxCents = calculateTax(productsCents, shippingCents, state);
  return {
    subtotalCents: subtotalCents,
    discountCents: discountCents,
    shippingCents: shippingCents,
    taxCents: taxCents,
    totalCents: productsCents + shippingCents + taxCents,
  };
}

// How much more the customer needs to add to get free shipping.
export function amountLeftForFreeShipping(subtotalCents) {
  return Math.max(FREE_SHIPPING_MIN_CENTS - subtotalCents, 0);
}
