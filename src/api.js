// Small fetch helpers for talking to the Express API.
// Pages import these instead of writing fetch() calls everywhere.

// Set VITE_API_URL when the server is hosted somewhere else.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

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
  return request('/api/products');
}

export function getProduct(id) {
  return request('/api/products/' + id);
}

export function createProduct(product) {
  return request('/api/products', 'POST', product);
}

export function updateProduct(id, product) {
  return request('/api/products/' + id, 'PUT', product);
}

export function deleteProduct(id) {
  return request('/api/products/' + id, 'DELETE');
}

// ---------- Sign in ----------

export function logIn(email, password) {
  return request('/api/auth/login', 'POST', { email: email, password: password });
}

export function signUp(name, email, password) {
  return request('/api/auth/signup', 'POST', { name: name, email: email, password: password });
}

// ---------- Orders ----------

// All orders (admin page)
export function getAllOrders() {
  return request('/api/orders');
}

// Only the orders of one customer (My orders page)
export function getMyOrders(email) {
  return request('/api/orders?email=' + encodeURIComponent(email));
}

export function getOrder(id) {
  return request('/api/orders/' + id);
}

export function placeOrder(order) {
  return request('/api/orders', 'POST', order);
}

export function updateOrderStatus(id, status) {
  return request('/api/orders/' + id, 'PATCH', { status: status });
}
