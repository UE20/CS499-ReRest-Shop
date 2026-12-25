// Admin: every customer order, with a search box.
import { useState, useEffect } from 'react';
import { formatPrice } from '../../../shared/money';
import { statusLabels, getOrderTotal } from '../../utils/orderHelpers';
import { getAllOrders } from '../../api';

export default function AdminOrdersPage({ onNavigate }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchText, setSearchText] = useState('');

  // Load all orders once when the page opens.
  useEffect(() => {
    getAllOrders()
      .then((data) => setOrders(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  // Match the order number, the customer name or the email.
  const search = searchText.trim().toLowerCase();
  const visibleOrders = orders.filter((order) => {
    return (
      order.number.toLowerCase().includes(search) ||
      order.customerName.toLowerCase().includes(search) ||
      order.customerEmail.toLowerCase().includes(search)
    );
  });

  // Some old pending orders have no shipping and tax. They get a * because the total is not complete.
  let hasUnfinishedTotal = false;
  visibleOrders.forEach((order) => {
    if (order.shippingCents === null) {
      hasUnfinishedTotal = true;
    }
  });

  return (
    <>
      <h1 className="page-title">Orders</h1>
      <p className="page-subtitle">Review customer orders and payment status.</p>

      <div className="field admin-search">
        <label htmlFor="order-search">Find an order</label>
        <input
          id="order-search"
          type="search"
          placeholder="Order number or customer email"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
      </div>

      {loading && <p className="muted">Loading...</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {/* One row per order */}
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Order / customer</th>
              <th>Date</th>
              <th>Status</th>
              <th>Total</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {visibleOrders.map((order) => (
              <tr key={order.id}>
                <td>
                  {order.number} · {order.customerName}
                </td>
                <td>{order.date}</td>
                <td>
                  <span className={'status status-' + order.status}>{statusLabels[order.status]}</span>
                  {order.problem && <p className="small status-out">Please check this order</p>}
                </td>
                <td>
                  {formatPrice(getOrderTotal(order))}
                  {order.shippingCents === null && '*'}
                </td>
                <td>
                  <button className="link-button" onClick={() => onNavigate('/admin/orders/' + order.id)}>
                    View →
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!loading && !error && visibleOrders.length === 0 && <p className="muted empty-note">No orders match your search.</p>}
      {hasUnfinishedTotal && (
        <p className="small muted empty-note">* Without shipping and tax. The customer never got to the payment.</p>
      )}
    </>
  );
}
