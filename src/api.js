// Small fetch helpers for talking to the Express API.
// Pages import these instead of writing fetch() calls everywhere.

// The API lives next to the site: /shop/api. BASE_URL is "/shop/" (from vite.config.js).
const API_URL = import.meta.env.BASE_URL + 'api';

// Sends one request and returns the JSON.
// If the server sends an error, we throw it so the page can show the message.
async function request(path, method = 'GET', body = null) {
  const options = { method: method, headers: {} };
  if (body !== null) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(API_URL + path, options);
  } catch {
    // fetch only fails like this when the server cannot be reached.
    throw new Error('Could not reach the shop server. Please make sure it is running and try again.');
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data && data.message ? data.message : 'Something went wrong. Please try again.');
  }
  return data;
}

// ---------- Products ----------

export function getProducts() {
  return request('/products');
}

export function getProduct(id) {
  return request('/products/' + id);
}

export function createProduct(product) {
  return request('/products', 'POST', product);
}

export function updateProduct(id, product) {
  return request('/products/' + id, 'PUT', product);
}

export function deleteProduct(id) {
  return request('/products/' + id, 'DELETE');
}

// ---------- Sign in ----------

export function logIn(email, password) {
  return request('/auth/login', 'POST', { email: email, password: password });
}

export function signUp(name, email, password) {
  return request('/auth/signup', 'POST', { name: name, email: email, password: password });
}

// ---------- Orders ----------

// All orders (admin page)
export function getAllOrders() {
  return request('/orders');
}

// Only the orders of one customer (My orders page)
export function getMyOrders(email) {
  return request('/orders?email=' + encodeURIComponent(email));
}

export function getOrder(id) {
  return request('/orders/' + id);
}

export function placeOrder(order) {
  return request('/orders', 'POST', order);
}

export function updateOrderStatus(id, status) {
  return request('/orders/' + id, 'PATCH', { status: status });
}
