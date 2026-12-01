// One order for the customer: items, delivery address and payment summary.
// The order id comes from the link (/orders/1042) and the order from GET /api/orders/1042.
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import SummaryRow from '../components/SummaryRow';
import { formatPrice } from '../utils/price';
import { statusLabels, getOrderSubtotal, getOrderTotal } from '../utils/orderHelpers';
import { getOrder } from '../api';
import { imageUrl } from '../utils/imageUrl';

export default function OrderDetailsPage({ user, products, onNavigate, onLoginClick }) {
  const { id } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getOrder(id)
      .then((data) => setOrder(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  // Only the customer who placed the order (or an admin) can see it.
  const canSee = user && order && (user.role === 'admin' || user.email === order.customerEmail);

  if (!user || loading || error || !canSee) {
    return (
      <section className="container section">
        <button className="link-button back-link" onClick={() => onNavigate('/orders')}>
          ← My orders
        </button>
        {!user && (
          <>
            <p className="page-subtitle">Sign in to see this order.</p>
            <button className="btn btn-primary" onClick={onLoginClick}>
              Sign in
            </button>
          </>
        )}
        {user && loading && <p className="muted">Loading...</p>}
        {user && error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {user && order && !canSee && <p className="form-error">This order belongs to another account.</p>}
      </section>
    );
  }

  // Paid and shipped orders both count as paid.
  const isPaid = order.status !== 'pending';

  return (
    <section className="container section">
      <button className="link-button back-link" onClick={() => onNavigate('/orders')}>
        ← My orders
      </button>
      <h1 className="page-title">Order {order.number}</h1>
      <p className="page-subtitle">
        Placed {order.date} · {statusLabels[order.status]}
      </p>

      <div className="two-columns">
        <div>
          {order.items.map((item) => {
            // Show the product photo if the product is still in the shop.
            const product = products.find((p) => p.id === item.productId);
            return (
              <div className="order-item" key={item.name}>
                {product && product.image && <img src={imageUrl(product.image)} alt="" />}
                <div>
                  <p className="item-name">
                    {item.name} × {item.quantity}
                  </p>
                  <p className="small muted">Item price at purchase: {formatPrice(item.price)}</p>
                </div>
              </div>
            );
          })}

          {/* Address lines saved with the order */}
          <h2 className="small-heading">Delivery address</h2>
          {order.address ? (
            <p className="muted address">
              {order.address.map((line) => (
                <span key={line}>
                  {line}
                  <br />
                </span>
              ))}
            </p>
          ) : (
            <p className="muted">Added when the payment is complete.</p>
          )}
        </div>

        <aside className="summary-box">
          <h2>Payment summary</h2>
          <SummaryRow label="Subtotal" value={formatPrice(getOrderSubtotal(order))} />
          {/* Shipping and tax only show after payment */}
          {isPaid && (
            <>
              <SummaryRow label="Shipping" value={order.shipping === 0 ? 'Free' : formatPrice(order.shipping)} />
              <SummaryRow label="Tax" value={formatPrice(order.tax)} />
            </>
          )}
          <SummaryRow label={isPaid ? 'Paid' : 'Total so far'} value={formatPrice(getOrderTotal(order))} isTotal />
          <p className={isPaid ? 'status status-paid' : 'status status-pending'}>
            {isPaid ? 'Payment confirmed' : 'Waiting for payment'}
          </p>
        </aside>
      </div>
    </section>
  );
}
