// Small helpers for orders.
import { calculateSubtotal } from '../../shared/money';

// What each status looks like on the page.
export const statusLabels = {
  pending: 'Pending payment',
  paid: 'Paid · Preparing',
  shipped: 'Shipped',
};

export function getOrderSubtotal(order) {
  return calculateSubtotal(order.items);
}

// Pending orders do not have shipping and tax yet (they are null),
// so we count those as 0 for now.
export function getOrderTotal(order) {
  const shipping = order.shippingCents || 0;
  const tax = order.taxCents || 0;
  return getOrderSubtotal(order) + shipping + tax;
}
