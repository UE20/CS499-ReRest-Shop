// "My orders": every order of the signed-in customer.
// The server knows who is signed in and only sends this person's orders.
import { useState, useEffect } from 'react';
import { formatPrice } from '../../shared/money';
import { statusLabels, getOrderTotal } from '../utils/orderHelpers';
import { getMyOrders } from '../api';

export default function MyOrdersPage({ user, userLoading, onNavigate, onLoginClick }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const userId = user ? user.id : null;

  // Load this customer's orders (only when someone is signed in).
  useEffect(() => {
    if (userId === null) {
      return;
    }
    getMyOrders()
      .then((data) => setOrders(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [userId]);

  // Right after a refresh we do not know yet who is signed in.
  if (userLoading) {
    return <p className="container section muted">Loading...</p>;
  }

  // Guests have no orders to show.
  if (!user) {
    return (
      <section className="container section">
        <h1 className="page-title">My orders</h1>
        <p className="page-subtitle">Sign in to see your orders.</p>
        <button className="btn btn-primary" onClick={onLoginClick}>
          Sign in
        </button>
      </section>
    );
  }

  return (
    <section className="container section">
      <h1 className="page-title">My orders</h1>
      <p className="page-subtitle">Your essentials, from checkout to your door.</p>

      {loading && <p className="muted">Loading...</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {/* No orders yet, or a table with one row per order */}
      {!loading && !error && orders.length === 0 && (
        <div className="empty-state">
          <h2>No orders yet</h2>
          <p className="muted">Your first order will show up here.</p>
          <button className="btn btn-primary" onClick={() => onNavigate('/shop')}>
            Shop products
          </button>
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Placed</th>
                <th>Status</th>
                <th>Total</th>
                <th>
                  <span className="visually-hidden">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {/* The status class gives each status its own color */}
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>{order.number}</td>
                  <td>{order.date}</td>
                  <td>
                    <span className={'status status-' + order.status}>{statusLabels[order.status]}</span>
                  </td>
                  <td>
                    {formatPrice(getOrderTotal(order))}
                    {order.discountCents > 0 && (
                      <span className="table-note">
                        {order.discountCode} · saved {formatPrice(order.discountCents)}
                      </span>
                    )}
                  </td>
                  <td>
                    <button className="link-button" onClick={() => onNavigate('/orders/' + order.id)}>
                      View order →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
