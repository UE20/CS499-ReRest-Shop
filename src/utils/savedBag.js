// Keeps the bag in the browser, so it is still there after a refresh and after Stripe's page.
// The saved price is only there to say "the price changed". The real prices always come from the server.

const BAG = 'rerest-shop-bag';
const WAITING_ORDER = 'rerest-shop-waiting-order';

// localStorage can be blocked (some private windows). Then the shop still works, it just does not remember.
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // nothing to do
  }
}

export function loadBag() {
  const saved = read(BAG);
  if (!Array.isArray(saved)) {
    return [];
  }
  return saved
    .filter((line) => line && Number.isInteger(line.productId) && Number.isInteger(line.quantity) && line.quantity > 0)
    .map((line) => ({
      productId: line.productId,
      quantity: line.quantity,
      seenPriceCents: Number.isInteger(line.seenPriceCents) ? line.seenPriceCents : null,
    }));
}

export function saveBag(bag) {
  write(BAG, bag);
}

// The order that is being paid on Stripe right now. When it is paid, its items leave the bag.
export function loadWaitingOrder() {
  return read(WAITING_ORDER);
}

export function saveWaitingOrder(orderId) {
  write(WAITING_ORDER, orderId);
}

// The bag without the items of a paid order. Something added in the meantime stays in the bag.
export function withoutOrderedItems(bag, orderItems) {
  return bag
    .map((line) => {
      const ordered = orderItems.find((item) => item.productId === line.productId);
      return ordered ? { ...line, quantity: line.quantity - ordered.quantity } : line;
    })
    .filter((line) => line.quantity > 0);
}
