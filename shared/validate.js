// Checks for the data that comes into the API, so bad input gets a 400 before it reaches the database.
// Each check returns an error message, or '' if the input is fine. Same rules as src/utils/validate.js.

import { STATES } from './states.js';

// Same list as categories in src/data/products.js
const CATEGORIES = ['Hygiene kits', 'Travel bags', 'Wipes', 'Sanitizer', 'Other'];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // name@example.com
const NAME_PATTERN = /^[A-Za-z ]+$/; // only letters and spaces
const STREET_PATTERN = /^\d+[A-Za-z]?\s+.*[A-Za-z]{2}/; // a house number, then a street name
const CITY_PATTERN = /^[A-Za-z][A-Za-z .'-]*$/; // letters, spaces and . ' - only
const ZIP_PATTERN = /^\d{5}$/; // exactly 5 digits
const PRICE_PATTERN = /^\d+(\.\d{1,2})?$/; // 18 or 18.5 or 18.50
const WHOLE_NUMBER_PATTERN = /^\d+$/;

// Text with the spaces trimmed. Anything that is not text or a number becomes ''.
export function clean(value) {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (typeof value === 'number') {
    return String(value);
  }
  return '';
}

export function checkEmail(email) {
  const text = clean(email);
  if (text === '') {
    return 'Please enter your email.';
  }
  if (!EMAIL_PATTERN.test(text)) {
    return 'Please enter a valid email, like name@example.com.';
  }
  return '';
}

// Passwords are not trimmed, a space can be part of a password.
export function checkNewPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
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
  return '';
}

export function checkSignUp(name, email, password) {
  const cleanName = clean(name);
  if (cleanName.length < 2 || cleanName.length > 50 || !NAME_PATTERN.test(cleanName)) {
    return 'Name must be 2 to 50 characters, letters and spaces only.';
  }
  const emailProblem = checkEmail(email);
  if (emailProblem) {
    return emailProblem;
  }
  return checkNewPassword(password);
}

// Count only the letters, so "A." is not enough for a name.
function countLetters(text) {
  return text.replace(/[^A-Za-z]/g, '').length;
}

// Turns "IN", "in", "Indiana", "indiana" or "IN - Indiana" (from the list) into "IN".
// Returns '' when it is not a real state.
export function findStateCode(value) {
  const typed = clean(value).toUpperCase().replace(/\s+/g, ' ');
  const state = STATES.find((s) => {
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
  const apt = clean(a.apt);
  const city = clean(a.city);
  const zip = clean(a.zip);
  const country = clean(a.country);

  const errors = { name: '', street: '', apt: '', city: '', state: '', zip: '', country: '' };
  if (countLetters(name) < 2) {
    errors.name = 'Full name needs at least 2 letters.';
  }
  if (!STREET_PATTERN.test(street)) {
    errors.street = 'Street needs a house number and a street name, like "1800 Lincoln Ave".';
  }
  if (apt.length > 20) {
    errors.apt = 'Apt/Suite can be at most 20 characters.';
  }
  if (countLetters(city) < 2 || !CITY_PATTERN.test(city)) {
    errors.city = 'City needs at least 2 letters, like "Evansville".';
  }
  if (findStateCode(a.state) === '') {
    errors.state = 'Please pick a state from the list.';
  }
  if (!ZIP_PATTERN.test(zip)) {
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

// product has name, category, price, stock, image and (optional) includes.
export function checkProduct(product) {
  const name = clean(product.name);
  if (name.length < 2 || name.length > 80) {
    return 'Product name must be 2 to 80 characters.';
  }
  if (!CATEGORIES.includes(clean(product.category))) {
    return 'Please choose a category from the list.';
  }

  const price = clean(product.price);
  if (!PRICE_PATTERN.test(price) || Number(price) <= 0 || Number(price) > 1000) {
    return 'Price must be more than $0 and at most $1000, with up to 2 decimals.';
  }

  const stock = clean(product.stock);
  if (!WHOLE_NUMBER_PATTERN.test(stock) || Number(stock) > 10000) {
    return 'Stock must be a whole number from 0 to 10000.';
  }

  // The image is optional. If there is one, it has to be a web link or a file in public/images.
  const image = clean(product.image);
  if (image !== '' && !image.startsWith('http://') && !image.startsWith('https://') && !image.startsWith('images/')) {
    return 'Image must be a link starting with http:// or https://, or a local path like images/products/photo.jpg.';
  }

  if (product.includes !== undefined) {
    if (!Array.isArray(product.includes) || !product.includes.every((item) => typeof item === 'string')) {
      return 'Included items must be a list of text.';
    }
  }
  return '';
}
