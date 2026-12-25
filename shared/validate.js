// Checks for everything people type. React uses them before sending, and the server checks again.
// Each check returns an error message, or '' if the input is fine.

import { states } from './states.js';
import { categories } from './categories.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // name@example.com
// Letters from any language, spaces and . ' - so "José García" and "O'Neil-Smith" work.
const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u;
const ZIP_PATTERN = /^\d{5}$/; // exactly 5 digits

// Text with the spaces trimmed. Anything that is not text or a number becomes ''.
// \u0000 is an invisible character that PostgreSQL cannot save, so we drop it.
export function clean(value) {
  if (typeof value === 'string') {
    return value.replaceAll('\u0000', '').trim();
  }
  if (typeof value === 'number') {
    return String(value);
  }
  return '';
}

// Counts only the letters, so "A." is not enough for a name.
function countLetters(text) {
  return (text.match(/\p{L}/gu) || []).length;
}

// ---------- Accounts ----------

export function checkEmail(email) {
  const text = clean(email);
  if (text === '') {
    return 'Please enter your email.';
  }
  if (text.length > 254 || !EMAIL_PATTERN.test(text)) {
    return 'Please enter a valid email, like name@example.com.';
  }
  return '';
}

// Passwords are not trimmed, a space can be part of a password.
export function checkNewPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters.';
  }
  // bcrypt only reads the first 72 bytes, so a longer password would be cut without telling anyone.
  if (new TextEncoder().encode(password).length > 72) {
    return 'Password can be at most 72 characters.';
  }
  if (!/\p{L}/u.test(password) || !/[0-9]/.test(password)) {
    return 'Password needs at least one letter and one number.';
  }
  return '';
}

export function checkLogIn(email, password) {
  const emailProblem = checkEmail(email);
  if (emailProblem) {
    return emailProblem;
  }
  if (typeof password !== 'string' || password === '') {
    return 'Please enter your password.';
  }
  if (password.length > 200) {
    return 'Email or password is not correct.';
  }
  return '';
}

export function checkSignUp(name, email, password) {
  const cleanName = clean(name);
  if (countLetters(cleanName) < 2 || cleanName.length > 50 || !NAME_PATTERN.test(cleanName)) {
    return 'Name must be 2 to 50 letters. Spaces, dots, dashes and apostrophes are fine.';
  }
  const emailProblem = checkEmail(email);
  if (emailProblem) {
    return emailProblem;
  }
  return checkNewPassword(password);
}

// ---------- Delivery address ----------

// Turns "IN", "in", "Indiana", "indiana" or "IN - Indiana" (from the list) into "IN".
// Returns '' when it is not a real state.
export function findStateCode(value) {
  const typed = clean(value).toUpperCase().replace(/\s+/g, ' ');
  const state = states.find((s) => {
    const name = s.name.toUpperCase();
    return typed === s.code || typed === name || typed === s.code + ' - ' + name;
  });
  return state ? state.code : '';
}

// address is { name, street, apt, city, state, zip, country }.
// Returns one message per field ('' when that field is fine),
// so the checkout form can show each message under its own box.
export function checkAddressFields(address) {
  const a = address && typeof address === 'object' ? address : {};
  const name = clean(a.name);
  const street = clean(a.street);
  const city = clean(a.city);
  const country = clean(a.country);

  const errors = { name: '', street: '', apt: '', city: '', state: '', zip: '', country: '' };
  if (countLetters(name) < 2 || name.length > 80) {
    errors.name = 'Full name needs 2 to 80 letters.';
  }
  if (countLetters(street) < 2 || !/\d/.test(street) || street.length > 100) {
    errors.street = 'Street needs a number and a name, like "1800 Lincoln Ave" or "PO Box 12".';
  }
  if (clean(a.apt).length > 20) {
    errors.apt = 'Apt/Suite can be at most 20 characters.';
  }
  if (countLetters(city) < 2 || city.length > 60 || !NAME_PATTERN.test(city)) {
    errors.city = 'City needs at least 2 letters, like "Evansville".';
  }
  if (findStateCode(a.state) === '') {
    errors.state = 'Please pick a state from the list.';
  }
  if (!ZIP_PATTERN.test(clean(a.zip))) {
    errors.zip = 'ZIP must be exactly 5 digits, like 47722.';
  }
  // We only ship inside the US for now. An empty country counts as the US.
  if (country !== '' && country !== 'United States') {
    errors.country = 'We only ship to the United States.';
  }
  return errors;
}

// The first problem with the address, or '' if it is fine. The API sends this back in a 400.
export function checkAddress(address) {
  if (!address || typeof address !== 'object' || Array.isArray(address)) {
    return 'Please fill in the delivery address.';
  }
  const errors = checkAddressFields(address);
  const firstField = Object.keys(errors).find((field) => errors[field] !== '');
  return firstField ? errors[firstField] : '';
}

// The address the way it is saved: spaces trimmed and the state as its 2 letter code.
// Only use it after checkAddress says the address is fine.
export function cleanAddress(address) {
  return {
    name: clean(address.name),
    street: clean(address.street),
    apt: clean(address.apt),
    city: clean(address.city),
    state: findStateCode(address.state),
    zip: clean(address.zip),
    country: 'United States',
  };
}

// ---------- Orders ----------

// items is [{ productId, quantity }]. The price is never read from here.
export function checkItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return 'Your bag is empty.';
  }
  if (items.length > 50) {
    return 'There are too many different products in this bag.';
  }
  const seenIds = [];
  for (const item of items) {
    const idIsFine = item && Number.isInteger(item.productId) && item.productId > 0 && item.productId <= MAX_ID;
    if (!idIsFine || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10000) {
      return 'Each item needs a product and a quantity of 1 or more.';
    }
    // Each product should be on one line only, so the stock check is right.
    if (seenIds.includes(item.productId)) {
      return 'Each product can only be in the order once.';
    }
    seenIds.push(item.productId);
  }
  return '';
}

// The biggest number an id column can hold in PostgreSQL.
export const MAX_ID = 2147483647;

// ---------- Products (admin) ----------

// product has name, category, priceCents, stock, image, summary, description and includes.
export function checkProduct(product) {
  const name = clean(product.name);
  if (name.length < 2 || name.length > 80) {
    return 'Product name must be 2 to 80 characters.';
  }
  if (!categories.includes(clean(product.category))) {
    return 'Please choose a category from the list.';
  }
  if (!Number.isInteger(product.priceCents) || product.priceCents <= 0 || product.priceCents > 100000) {
    return 'Price must be more than $0 and at most $1000, with up to 2 decimals.';
  }
  if (!Number.isInteger(product.stock) || product.stock < 0 || product.stock > 10000) {
    return 'Stock must be a whole number from 0 to 10000.';
  }
  if (clean(product.summary).length > 120) {
    return 'The short line can be at most 120 characters.';
  }
  if (clean(product.description).length > 2000) {
    return 'The description can be at most 2000 characters.';
  }

  // The image is optional. If there is one, it has to be a safe web link or a file in public/images.
  const image = clean(product.image);
  if (image !== '' && !image.startsWith('https://') && !image.startsWith('images/')) {
    return 'Image must be a link starting with https://, or a local path like images/products/photo.jpg.';
  }
  if (image.length > 500) {
    return 'The image link can be at most 500 characters.';
  }

  const includes = product.includes === undefined ? [] : product.includes;
  if (!Array.isArray(includes) || includes.length > 20) {
    return 'Included items must be a list with at most 20 lines.';
  }
  if (!includes.every((item) => typeof item === 'string' && item.length <= 120)) {
    return 'Each included item can be at most 120 characters.';
  }
  return '';
}
