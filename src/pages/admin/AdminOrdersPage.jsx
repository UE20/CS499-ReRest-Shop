// Admin: the sales totals and every customer order, with a search box and a status filter.
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { formatPrice } from '../../../shared/money';
import { statusLabels, getOrderTotal } from '../../utils/orderHelpers';
import { getAllOrders } from '../../api';
import SalesTotals from './SalesTotals';
import { usePageInfo } from '../../utils/usePageInfo';

export default function AdminOrdersPage() {
  usePageInfo('Orders (admin)', { isPrivate: true });

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchText, setSearchText] = useState('');
  const [status, setStatus] = useState(''); // '' shows every status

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
    const matchesSearch =
      order.number.toLowerCase().includes(search) ||
      order.customerName.toLowerCase().includes(search) ||
      order.customerEmail.toLowerCase().includes(search);
    return matchesSearch && (status === '' || order.status === status);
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

      <SalesTotals />

      <div className="admin-filters">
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
        <div className="field">
          <label htmlFor="order-filter">Status</label>
          <select id="order-filter" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All</option>
            {Object.keys(statusLabels).map((key) => (
              <option key={key} value={key}>
                {statusLabels[key]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && <p className="muted">Loading...</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {/* One row per order */}
      {visibleOrders.length > 0 && (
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
                  <td data-label="Order">
                    {order.number} · {order.customerName}
                  </td>
                  <td data-label="Date">{order.date}</td>
                  <td data-label="Status">
                    <span className={'status status-' + order.status}>{statusLabels[order.status]}</span>
                    {order.problem && <p className="small status-out">Please check this order</p>}
                  </td>
                  <td data-label="Total">
                    {formatPrice(getOrderTotal(order))}
                    {order.shippingCents === null && '*'}
                  </td>
                  <td data-label="Action">
                    <Link className="link-button" to={'/admin/orders/' + order.id} aria-label={'View order ' + order.number}>
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !error && visibleOrders.length === 0 && <p className="muted empty-note">{orders.length === 0 ? 'No orders yet.' : 'No orders match your search.'}</p>}
      {hasUnfinishedTotal && (
        <p className="small muted empty-note">* Without shipping and tax. The customer never got to the payment.</p>
      )}
    </>
  );
}
