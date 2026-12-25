// The shop's own rules in one place: its path, shipping prices and sales tax.
// React and the server both read this file, so they always agree.
// The site address is not here. It is SITE_URL in server/.env.

// The shop lives under this path, like example.com/shop
export const BASE_PATH = '/shop';

// The email address customers can write to. Empty = the Contact page says that it is still missing.
export const CONTACT_EMAIL = '';

// ---------- Shipping (in cents) ----------
export const SHIPPING_CENTS = 400; // $4.00
export const FREE_SHIPPING_MIN_CENTS = 7500; // free from $75.00

// Free shipping counts the products after a discount: an $80 bag with 10% off is $72, so it is not free.

// ---------- Stock ----------
// The admin sees "Low stock" from this number on.
export const LOW_STOCK = 5;

// ---------- Payment ----------
// Stripe cannot take less than 50 cents, so a discount always leaves at least this much to pay.
export const MIN_TOTAL_CENTS = 50;

// ---------- Sales tax ----------
// The owner has not decided yet, so no tax is charged.
// While TAX_DECIDED is false the server refuses to take live payments.
//
// When you know the rules:
// 1. add the percent for each state where you must collect tax, like { XX: 5 } for 5%
// 2. set TAX_ON_SHIPPING
// 3. change TAX_DECIDED to true
export const TAX_DECIDED = false;
export const TAX_PERCENT_BY_STATE = {};
export const TAX_ON_SHIPPING = false;
