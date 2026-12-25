// Admin: one order. Paid orders can be marked as shipped.
// Orders that are not paid, canceled or refunded have no shipping controls.
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import SummaryRow from '../../components/SummaryRow';
import ShippingAddress from '../../components/ShippingAddress';
import { formatPrice } from '../../../shared/money';
import { statusLabels, closeReasons, wasPaid, getOrderTotal } from '../../utils/orderHelpers';
import { getOrder, updateOrderStatus } from '../../api';

export default function AdminOrderPage({ onNavigate }) {
  const { id } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // The status picked in the dropdown, and the messages after saving.
  const [newStatus, setNewStatus] = useState('paid');
  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    getOrder(id)
      .then((data) => {
        setOrder(data);
        setNewStatus(data.status);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  function goBack() {
    onNavigate('/admin/orders');
  }

  if (loading || error) {
    return (
      <>
        <button className="link-button back-link" onClick={goBack}>
          ← All orders
        </button>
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
  const canShip = order.status === 'paid' || order.status === 'shipped';

  // Some old pending orders have no shipping and tax.
  let shippingText = 'Not set';
  let taxText = 'Not set';
  if (order.shippingCents !== null) {
    shippingText = order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents);
    taxText = formatPrice(order.taxCents);
  }

  // Save the new status in the database and show a short message.
  async function handleUpdateClick() {
    setIsSaving(true);
    setSaveError('');
    try {
      const updatedOrder = await updateOrderStatus(order.id, newStatus);
      setOrder(updatedOrder);
      setSavedMessage('Status updated.');
    } catch (err) {
      setSaveError(err.message);
    }
    setIsSaving(false);
  }

  return (
    <>
      <button className="link-button back-link" onClick={goBack}>
        ← All orders
      </button>
      <h1 className="page-title">Order {order.number}</h1>
      <p className="page-subtitle">
        {order.customerName} · {order.customerEmail}
      </p>

      {isPending && <p className="status status-pending big-status">Payment pending · Not paid yet</p>}
      {canShip && (
        <p className="status status-paid big-status">
          Payment confirmed · {order.status === 'shipped' ? 'Shipped' : 'Paid'}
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
        {/* Only paid orders can be marked as shipped */}
        <h2 className="small-heading">Fulfillment</h2>
        {!canShip ? (
          <p className="muted">
            {isPending ? 'Fulfillment opens after payment is confirmed.' : 'There is nothing to ship for this order now.'}
          </p>
        ) : (
          <div className="fulfillment">
            <label className="visually-hidden" htmlFor="order-status">
              Order status
            </label>
            <select
              id="order-status"
              value={newStatus}
              onChange={(event) => {
                setNewStatus(event.target.value);
                setSavedMessage('');
              }}
            >
              <option value="paid">Preparing</option>
              <option value="shipped">Shipped</option>
            </select>
            <button className="btn btn-primary" onClick={handleUpdateClick} disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Update status'}
            </button>
            {savedMessage && <p className="saved-message">{savedMessage}</p>}
            {saveError && (
              <p className="form-error" role="alert">
                {saveError}
              </p>
            )}
          </div>
        )}
      </div>
    </>
  );
}
