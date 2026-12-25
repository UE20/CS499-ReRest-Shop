// Admin: the status and the tracking number of a paid order.
import { useState } from 'react';
import { carrierNames } from '../../../shared/carriers';
import { checkShipping } from '../../../shared/validate';
import { updateOrder } from '../../api';

export default function ShippingForm({ order, onSaved }) {
  const [status, setStatus] = useState(order.status);
  const [carrier, setCarrier] = useState(order.carrier || carrierNames[0]);
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || '');
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    const values = { status: status, carrier: carrier, trackingNumber: trackingNumber };
    const problem = checkShipping(values);
    setMessage('');
    setError(problem);
    if (problem) {
      return;
    }

    setIsSaving(true);
    try {
      onSaved(await updateOrder(order.id, values));
      setMessage('Order updated.');
    } catch (err) {
      setError(err.message);
    }
    setIsSaving(false);
  }

  return (
    <form className="form shipping-form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="order-status">Order status</label>
        <select id="order-status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="paid">Paid, preparing</option>
          <option value="packed">Packed</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
        </select>
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="order-carrier">Carrier</label>
          <select id="order-carrier" value={carrier} onChange={(event) => setCarrier(event.target.value)}>
            {carrierNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="order-tracking">Tracking number (optional)</label>
          <input
            id="order-tracking"
            type="text"
            autoComplete="off"
            maxLength={40}
            value={trackingNumber}
            onChange={(event) => setTrackingNumber(event.target.value)}
          />
        </div>
      </div>
      <p className="small muted">
        Add the tracking number before you choose Shipped, so it is in the customer’s email. The email is only sent if emails are set up.
      </p>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Update order'}
        </button>
        <div role="status">{message && <p className="saved-message">{message}</p>}</div>
      </div>
    </form>
  );
}
