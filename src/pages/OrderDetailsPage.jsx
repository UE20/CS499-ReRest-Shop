// One order for the customer: items, delivery address and payment summary.
// The order id comes from the link (/orders/1042) and the server only sends it to the person who placed it.
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import Photo from '../components/Photo';
import SummaryRow from '../components/SummaryRow';
import ShippingAddress from '../components/ShippingAddress';
import { formatPrice } from '../../shared/money';
import { statusLabels, closeReasons, wasPaid, getOrderSubtotal, getOrderTotal } from '../utils/orderHelpers';
import { getMyOrder, cancelCheckout } from '../api';

export default function OrderDetailsPage({ user, userLoading, products, onNavigate, onLoginClick }) {
  const { id } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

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

  const isPaid = wasPaid(order);
  let paymentText = 'Waiting for payment';
  let paymentStatus = 'pending';
  if (order.status === 'refunded' || order.status === 'canceled') {
    paymentText = statusLabels[order.status];
    paymentStatus = order.status;
  } else if (isPaid) {
    paymentText = 'Payment confirmed';
    paymentStatus = 'paid';
  }

  // Cancel an order that is not paid yet, then show what the server says.
  async function handleCancelClick() {
    setActionError('');
    try {
      await cancelCheckout(order.id);
      setOrder(await getMyOrder(id));
    } catch (err) {
      setActionError(err.message);
    }
  }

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
                {product && product.photos[0] && <Photo photo={product.photos[0]} alt={item.name} sizes="120px" />}
                <div>
                  <p className="item-name">
                    {item.name} × {item.quantity}
                  </p>
                  <p className="small muted">Item price at purchase: {formatPrice(item.priceCents)}</p>
                </div>
              </div>
            );
          })}

          {/* The tracking number, as soon as the admin added it */}
          {order.trackingNumber && (
            <>
              <h2 className="small-heading">Tracking</h2>
              <p>
                {order.carrier === 'Other' ? '' : order.carrier + ' · '}
                {order.trackingNumber}
              </p>
              {order.trackingLink && (
                <a className="link-button" href={order.trackingLink} target="_blank" rel="noreferrer">
                  Track your package ↗
                </a>
              )}
            </>
          )}

          {/* The address saved with the order (some old orders have none) */}
          <h2 className="small-heading">Delivery address</h2>
          {order.address ? (
            <ShippingAddress address={order.address} />
          ) : (
            <p className="muted">No address was saved with this order.</p>
          )}
        </div>

        <aside className="summary-box">
          <h2>Payment summary</h2>
          <SummaryRow label="Subtotal" value={formatPrice(getOrderSubtotal(order))} />
          {order.discountCents > 0 && (
            <SummaryRow label={'Code ' + order.discountCode} value={'−' + formatPrice(order.discountCents)} />
          )}
          {/* Some old pending orders have no shipping and tax */}
          {order.shippingCents !== null && (
            <>
              <SummaryRow label="Shipping" value={order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents)} />
              <SummaryRow label="Tax" value={formatPrice(order.taxCents)} />
            </>
          )}
          <SummaryRow label={isPaid ? 'Paid' : 'Total'} value={formatPrice(getOrderTotal(order))} isTotal />
          {order.refundedCents > 0 && <SummaryRow label="Refunded" value={formatPrice(order.refundedCents)} />}
          <p className={'status status-' + paymentStatus}>{paymentText}</p>
          {order.closeReason && <p className="small muted">{closeReasons[order.closeReason]}</p>}

          {/* Not paid yet: go back to Stripe's page, or cancel */}
          {order.paymentUrl && (
            <>
              {order.cardDeclined && (
                <p className="form-error">Your card was declined. You can try again or use another card.</p>
              )}
              <a className="btn btn-primary btn-full" href={order.paymentUrl}>
                Continue to payment
              </a>
              <button className="btn btn-secondary btn-full" onClick={handleCancelClick}>
                Cancel this order
              </button>
              {actionError && (
                <p className="form-error" role="alert">
                  {actionError}
                </p>
              )}
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
