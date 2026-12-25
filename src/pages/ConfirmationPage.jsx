// Shown after a payment goes through and the order is saved in the database.
import SummaryRow from '../components/SummaryRow';
import ShippingAddress from '../components/ShippingAddress';
import { formatPrice } from '../../shared/money';
import { getOrderSubtotal, getOrderTotal } from '../utils/orderHelpers';

export default function ConfirmationPage({ order, onNavigate }) {
  // Nothing to show without an order.
  if (!order) {
    return null;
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
            <p className="item-name" key={item.name}>
              {item.name} × {item.quantity}
            </p>
          ))}
          <p className="saved-message">Order placed.</p>
          <p className="status status-paid">Paid · Preparing your order</p>

          {/* Every new order is saved with its address */}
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
          <SummaryRow label="Shipping" value={order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents)} />
          <SummaryRow label="Tax" value={formatPrice(order.taxCents)} />
          <SummaryRow label="Total paid" value={formatPrice(getOrderTotal(order))} isTotal />
        </aside>
      </div>
    </section>
  );
}
