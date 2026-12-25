// One order for the customer: items, delivery address and payment summary.
// The order id comes from the link (/orders/1042) and the server only sends it to the person who placed it.
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import SummaryRow from '../components/SummaryRow';
import ShippingAddress from '../components/ShippingAddress';
import { formatPrice } from '../../shared/money';
import { statusLabels, getOrderSubtotal, getOrderTotal } from '../utils/orderHelpers';
import { getMyOrder } from '../api';
import { imageUrl } from '../utils/imageUrl';

export default function OrderDetailsPage({ user, userLoading, products, onNavigate, onLoginClick }) {
  const { id } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const userId = user ? user.id : null;

  // Load the order (only when someone is signed in).
  useEffect(() => {
    if (userId === null) {
      return;
    }
    setLoading(true);
    setError('');
    getMyOrder(id)
      .then((data) => setOrder(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, userId]);

  if (userLoading) {
    return <p className="container section muted">Loading...</p>;
  }

  if (!user || loading || error) {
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
              <div className="order-item" key={item.id}>
                {product && product.image && <img src={imageUrl(product.image)} alt={item.name} />}
                <div>
                  <p className="item-name">
                    {item.name} × {item.quantity}
                  </p>
                  <p className="small muted">Item price at purchase: {formatPrice(item.priceCents)}</p>
                </div>
              </div>
            );
          })}

          {/* The address saved with the order (null while it is pending) */}
          <h2 className="small-heading">Delivery address</h2>
          {order.address ? (
            <ShippingAddress address={order.address} />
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
              <SummaryRow label="Shipping" value={order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents)} />
              <SummaryRow label="Tax" value={formatPrice(order.taxCents)} />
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
