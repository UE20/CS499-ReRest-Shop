// Admin: one order. A paid order can be packed, shipped and delivered.
// Orders that are not paid, canceled or refunded have no shipping controls.
import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import SummaryRow from '../../components/SummaryRow';
import ShippingAddress from '../../components/ShippingAddress';
import ShippingForm from './ShippingForm';
import { formatPrice } from '../../../shared/money';
import { statusLabels, closeReasons, wasPaid, getOrderTotal } from '../../utils/orderHelpers';
import { getOrder } from '../../api';
import { usePageInfo } from '../../utils/usePageInfo';

export default function AdminOrderPage() {
  const { id } = useParams();
  usePageInfo('Order RR-' + id + ' (admin)', { isPrivate: true });

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getOrder(id)
      .then((data) => setOrder(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading || error) {
    return (
      <>
        <Link className="link-button back-link" to="/admin/orders">
          ← All orders
        </Link>
        {loading && <p className="muted">Loading...</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </>
    );
  }

  const isPending = order.status === 'pending';
  const isPaid = wasPaid(order);
  const canShip = ['paid', 'packed', 'shipped', 'delivered'].includes(order.status);

  // Some old pending orders have no shipping and tax.
  let shippingText = 'Not set';
  let taxText = 'Not set';
  if (order.shippingCents !== null) {
    shippingText = order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents);
    taxText = formatPrice(order.taxCents);
  }

  return (
    <>
      <Link className="link-button back-link" to="/admin/orders">
        ← All orders
      </Link>
      <h1 className="page-title">Order {order.number}</h1>
      <p className="page-subtitle">
        {order.customerName} · {order.customerEmail}
      </p>

      {isPending && <p className="status status-pending big-status">Payment pending · Not paid yet</p>}
      {canShip && (
        <p className="status status-paid big-status">
          Payment confirmed · {order.status === 'paid' ? 'Paid' : statusLabels[order.status]}
        </p>
      )}
      {!isPending && !canShip && (
        <p className={'status big-status status-' + order.status}>{statusLabels[order.status]}</p>
      )}
      {order.closeReason && <p className="muted">{closeReasons[order.closeReason]}</p>}

      {/* Something that needs a person, like a payment that came too late */}
      {order.problem && (
        <p className="form-error" role="alert">
          {order.problem}
        </p>
      )}

      {/* Items and money */}
      <div className="admin-order-summary">
        {order.items.map((item) => (
          <SummaryRow
            key={item.id}
            label={item.name + ' × ' + item.quantity}
            value={formatPrice(item.priceCents * item.quantity)}
          />
        ))}
        {order.discountCents > 0 && (
          <SummaryRow label={'Code ' + order.discountCode} value={'−' + formatPrice(order.discountCents)} />
        )}
        <SummaryRow label="Shipping" value={shippingText} />
        <SummaryRow label="Tax" value={taxText} />
        <SummaryRow
          label={isPaid ? 'Total paid' : 'Total'}
          value={formatPrice(getOrderTotal(order))}
          isTotal
        />
        {order.refundedCents > 0 && <SummaryRow label="Refunded" value={formatPrice(order.refundedCents)} />}
        {order.paymentId && <p className="small muted">Payment reference on Stripe: {order.paymentId}</p>}
      </div>

      <div className="admin-block">
        <h2 className="small-heading">Ship to</h2>
        {order.address ? (
          <ShippingAddress address={order.address} />
        ) : (
          <p className="muted">No address was saved with this order.</p>
        )}
      </div>

      <div className="admin-block">
        {/* Only paid orders can be sent */}
        <h2 className="small-heading">Fulfillment</h2>
        {canShip ? (
          <ShippingForm order={order} onSaved={setOrder} />
        ) : (
          <p className="muted">
            {isPending ? 'Fulfillment opens after payment is confirmed.' : 'There is nothing to ship for this order now.'}
          </p>
        )}
      </div>
    </>
  );
}
