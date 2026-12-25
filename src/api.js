// Small fetch helpers for talking to the Express API.
// Pages import these instead of writing fetch() calls everywhere.

// The API lives next to the site: /shop/api. BASE_URL is "/shop/" (from vite.config.js).
const API_URL = import.meta.env.BASE_URL + 'api';

// Sends one request and returns the JSON. body is an object, or a file for a photo.
// If the server sends an error, we throw it so the page can show the message.
async function request(path, method = 'GET', body = null) {
  const options = { method: method, headers: {} };
  if (body instanceof File) {
    options.headers['Content-Type'] = body.type;
    options.body = body;
  } else if (body !== null) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(API_URL + path, options);
  } catch {
    // fetch only fails like this when the server cannot be reached.
    throw new Error('Could not reach the shop. Please check your connection and try again.');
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

// ---------- Sign in ----------
// The browser keeps the sign-in cookie by itself, and JavaScript cannot read it.
// Each of these sends back { user }. user is null for a guest.

export function getMe() {
  return request('/auth/me');
}

export function logIn(email, password) {
  return request('/auth/login', 'POST', { email: email, password: password });
}

export function signUp(name, email, password) {
  return request('/auth/signup', 'POST', { name: name, email: email, password: password });
}

export function logOut() {
  return request('/auth/logout', 'POST');
}

// ---------- My orders ----------

export function getMyOrders() {
  return request('/orders');
}

export function getMyOrder(id) {
  return request('/orders/' + id);
}

// ---------- Paying ----------

// Sends back { payments }: 'off', 'test' or 'live'.
export function getPayments() {
  return request('/checkout');
}

// Sends back { code, kind, value } when the code works for this bag.
export function applyDiscount(discountCode, lines) {
  const items = lines.map((line) => ({ productId: line.productId, quantity: line.quantity }));
  return request('/checkout/discount', 'POST', { discountCode: discountCode, items: items });
}

// Sends back { orderId, url }. url is Stripe's payment page.
export function startCheckout(checkout) {
  return request('/checkout', 'POST', checkout);
}

// Sends back { canceled }. It is false when the order was already paid.
export function cancelCheckout(orderId) {
  return request('/checkout/' + orderId + '/cancel', 'POST');
}

// ---------- Admin (the server checks the role on each of these) ----------

// These two also send hidden products.
export function getAdminProducts() {
  return request('/admin/products');
}

export function getAdminProduct(id) {
  return request('/admin/products/' + id);
}

export function createProduct(product) {
  return request('/admin/products', 'POST', product);
}

export function updateProduct(id, product) {
  return request('/admin/products/' + id, 'PUT', product);
}

// Hide a product from the shop, or show it again.
export function setProductHidden(id, isHidden) {
  return request('/admin/products/' + id, 'PATCH', { isHidden: isHidden });
}

// These three send back the product with its photos.
export function uploadPhoto(productId, file) {
  return request('/admin/products/' + productId + '/photos', 'POST', file);
}

export function savePhotoOrder(productId, photoIds) {
  return request('/admin/products/' + productId + '/photos', 'PUT', { photoIds: photoIds });
}

export function deletePhoto(productId, photoId) {
  return request('/admin/products/' + productId + '/photos/' + photoId, 'DELETE');
}

// These three send back the list of all codes.
export function getDiscounts() {
  return request('/admin/discounts');
}

export function createDiscount(values) {
  return request('/admin/discounts', 'POST', values);
}

export function setDiscountActive(id, isActive) {
  return request('/admin/discounts/' + id, 'PATCH', { isActive: isActive });
}

export function getAllOrders() {
  return request('/admin/orders');
}

export function getOrder(id) {
  return request('/admin/orders/' + id);
}

// values is { status, carrier, trackingNumber }.
export function updateOrder(id, values) {
  return request('/admin/orders/' + id, 'PATCH', values);
}

// Sends back { day, week, month, all }, each { orders, cents }.
export function getSales() {
  return request('/admin/sales');
}
