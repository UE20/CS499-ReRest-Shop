// Stripe sends the customer here after paying (/order-done/1042).
// Opening this page does not mean that the order is paid. We ask our server,
// and the server only says "paid" after Stripe's signed message arrived.
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import SummaryRow from '../components/SummaryRow';
import ShippingAddress from '../components/ShippingAddress';
import { formatPrice } from '../../shared/money';
import { closeReasons, getOrderSubtotal, getOrderTotal } from '../utils/orderHelpers';
import { getMyOrder } from '../api';

const SECONDS_BETWEEN_TRIES = 2;
const MAX_TRIES = 30; // about one minute

// onOrderLoaded tells App about the order, so the paid items can leave the bag.
export default function ConfirmationPage({ user, userLoading, onOrderLoaded, onNavigate, onLoginClick }) {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [tries, setTries] = useState(0);

  const userId = user ? user.id : null;
  const isWaiting = order === null || order.status === 'pending';

  // Ask for the order, and ask again every 2 seconds while it is still waiting.
  useEffect(() => {
    if (userId === null || !isWaiting || tries >= MAX_TRIES) {
      return;
    }
    let isOpen = true; // false when the customer already left this page
    const timer = setTimeout(
      () => {
        getMyOrder(id)
          .then((data) => {
            if (isOpen) {
              setError('');
              setOrder(data);
              onOrderLoaded(data);
            }
          })
          .catch((err) => isOpen && setError(err.message))
          .finally(() => isOpen && setTries(tries + 1));
      },
      tries === 0 ? 0 : SECONDS_BETWEEN_TRIES * 1000,
    );
    return () => {
      isOpen = false;
      clearTimeout(timer);
    };
    // onOrderLoaded is a new function on every render of App, so it is left out on purpose.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [id, userId, tries, isWaiting]);

  if (userLoading) {
    return <p className="container section muted">Loading...</p>;
  }

  if (!user) {
    return (
      <section className="container section">
        <h1 className="page-title">Your order</h1>
        <p className="page-subtitle">Sign in to see this order.</p>
        <button className="btn btn-primary" onClick={onLoginClick}>
          Sign in
        </button>
      </section>
    );
  }

  if (isWaiting) {
    const gaveUp = tries >= MAX_TRIES;
    return (
      <section className="container section" aria-live="polite">
        <h1 className="page-title">{gaveUp ? 'Still confirming your payment' : 'Confirming payment…'}</h1>
        {gaveUp ? (
          <p className="page-subtitle">
            This takes longer than usual. Please do not pay again. My orders shows the status as soon as it is confirmed.
          </p>
        ) : (
          <p className="page-subtitle">We’re checking your order status.</p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="button-row">
          {gaveUp && (
            <button className="btn btn-primary" onClick={() => setTries(0)}>
              Check again
            </button>
          )}
          <button className="btn btn-secondary" onClick={() => onNavigate('/orders')}>
            My orders
          </button>
        </div>
      </section>
    );
  }

  if (order.status === 'canceled') {
    return (
      <section className="container section">
        <h1 className="page-title">Payment incomplete</h1>
        <p className="page-subtitle">{closeReasons[order.closeReason]} Your bag is saved.</p>
        <button className="btn btn-primary" onClick={() => onNavigate('/bag')}>
          Review bag
        </button>
      </section>
    );
  }

  return (
    <section className="container section">
      <h1 className="page-title">You’re ready for your next trip.</h1>
      <p className="page-subtitle">Payment confirmed · Order {order.number}</p>
      <span className="gold-line spaced" />

      <div className="two-columns">
        <div className="stack">
          {/* What was bought */}
          {order.items.map((item) => (
            <p className="item-name" key={item.id}>
              {item.name} × {item.quantity}
            </p>
          ))}
          <p className="status status-paid">Paid · Preparing your order</p>

          <div>
            <p className="muted">Delivery to:</p>
            <ShippingAddress address={order.address} />
          </div>

          <p className="muted">Check My orders for the latest status.</p>
          <button className="btn btn-primary" onClick={() => onNavigate('/orders/' + order.id)}>
            View order
          </button>
        </div>

        {/* What was paid */}
        <aside className="summary-box">
          <SummaryRow label="Items" value={formatPrice(getOrderSubtotal(order))} />
          {order.discountCents > 0 && (
            <SummaryRow label={'Code ' + order.discountCode} value={'−' + formatPrice(order.discountCents)} />
          )}
          <SummaryRow label="Shipping" value={order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents)} />
          <SummaryRow label="Tax" value={formatPrice(order.taxCents)} />
          <SummaryRow label="Total paid" value={formatPrice(getOrderTotal(order))} isTotal />
        </aside>
      </div>
    </section>
  );
}
