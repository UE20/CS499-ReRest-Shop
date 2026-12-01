// Admin: one order. Paid orders can be marked as shipped.
// Pending orders have no shipping controls until they are paid.
// Loads with GET /api/orders/:id and saves the status with PATCH /api/orders/:id.
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import SummaryRow from '../../components/SummaryRow';
import { formatPrice } from '../../utils/price';
import { getOrderTotal } from '../../utils/orderHelpers';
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

  // Pending orders do not have shipping and tax yet.
  let shippingText = 'Set on Stripe';
  let taxText = 'Set on Stripe';
  if (!isPending) {
    shippingText = order.shipping === 0 ? 'Free' : formatPrice(order.shipping);
    taxText = formatPrice(order.tax);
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

      {isPending ? (
        <p className="status status-pending big-status">Payment pending · Not paid yet</p>
      ) : (
        <p className="status status-paid big-status">
          Payment confirmed · {order.status === 'shipped' ? 'Shipped' : 'Paid'}
        </p>
      )}

      {/* Items and money */}
      <div className="admin-order-summary">
        {order.items.map((item) => (
          <SummaryRow
            key={item.name}
            label={item.name + ' × ' + item.quantity}
            value={formatPrice(item.price * item.quantity)}
          />
        ))}
        <SummaryRow label="Shipping" value={shippingText} />
        <SummaryRow label="Tax" value={taxText} />
        <SummaryRow
          label={isPending ? 'Total so far' : 'Total paid'}
          value={formatPrice(getOrderTotal(order)) + (isPending ? '*' : '')}
          isTotal
        />
        {isPending && (
          <p className="small muted">* Shipping and tax are added on Stripe, so this amount can change.</p>
        )}
      </div>

      <div className="admin-block">
        <h2 className="small-heading">Ship to</h2>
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
          <p className="muted">Added on Stripe when the customer pays.</p>
        )}
        <p className="small muted">
          {isPending
            ? 'Payment reference: Stripe session open, waiting for payment.'
            : 'Payment reference: Stripe session attached to this order.'}
        </p>
      </div>

      <div className="admin-block">
        {/* Only paid orders can be marked as shipped */}
        <h2 className="small-heading">Fulfillment</h2>
        {isPending ? (
          <p className="muted">Fulfillment opens after payment is confirmed.</p>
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
