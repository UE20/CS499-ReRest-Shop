// Small helpers for orders.
import { calculateSubtotal } from '../../shared/money';

// What each status looks like on the page.
export const statusLabels = {
  pending: 'Pending payment',
  paid: 'Paid · Preparing',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  refunded: 'Refunded',
  canceled: 'Canceled',
};

// Why an order was closed without a payment.
export const closeReasons = {
  canceled: 'The checkout was canceled. Nothing was charged.',
  expired: 'The time to pay ran out. Nothing was charged.',
  failed: 'The payment did not go through. Nothing was charged.',
};

// True when we received the money. A refunded order was paid too.
export function wasPaid(order) {
  return order.status !== 'pending' && order.status !== 'canceled';
}

export function getOrderSubtotal(order) {
  return calculateSubtotal(order.items);
}

// Some old pending orders have no shipping and tax (they are null), so we count those as 0.
export function getOrderTotal(order) {
  const shipping = order.shippingCents || 0;
  const tax = order.taxCents || 0;
  return getOrderSubtotal(order) + shipping + tax;
}
