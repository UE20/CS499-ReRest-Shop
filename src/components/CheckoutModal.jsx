// Demo checkout: the customer types a delivery address and "pays".
// Paying sends the order to POST /api/orders. Stripe (test mode) comes in a later milestone.
import { useState } from 'react';
import Modal from './Modal';
import SummaryRow from './SummaryRow';
import { formatPrice, calculateSubtotal, calculateShipping, calculateTax } from '../utils/price';

export default function CheckoutModal({ lines, user, onPay, onCancel }) {
  // The delivery address, one input per line.
  const [fullName, setFullName] = useState(user.name);
  const [street, setStreet] = useState('');
  const [cityLine, setCityLine] = useState('');
  const [country, setCountry] = useState('United States');

  const [isPaying, setIsPaying] = useState(false);
  const [error, setError] = useState('');

  // Work out the money with the helpers in utils/price.js
  // (the server works it out again from the database prices).
  const subtotal = calculateSubtotal(lines);
  const shipping = calculateShipping(subtotal);
  const tax = calculateTax(subtotal);
  const total = subtotal + shipping + tax;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setIsPaying(true);
    try {
      // If it works, App closes this pop-up and opens the confirmation page.
      await onPay([fullName.trim(), street.trim(), cityLine.trim(), country.trim()]);
    } catch (err) {
      setError(err.message);
      setIsPaying(false);
    }
  }

  return (
    <Modal title="Secure checkout" onClose={onCancel}>
      <p className="muted">
        This is a demo payment. In the final version, this step opens Stripe in test mode.
      </p>

      <form className="form" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="ship-name">Full name</label>
          <input id="ship-name" type="text" value={fullName} onChange={(event) => setFullName(event.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="ship-street">Street address</label>
          <input
            id="ship-street"
            type="text"
            placeholder="1800 Lincoln Ave"
            value={street}
            onChange={(event) => setStreet(event.target.value)}
            required
          />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="ship-city">City, state, ZIP</label>
            <input
              id="ship-city"
              type="text"
              placeholder="Evansville, IN 47722"
              value={cityLine}
              onChange={(event) => setCityLine(event.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="ship-country">Country</label>
            <input id="ship-country" type="text" value={country} onChange={(event) => setCountry(event.target.value)} required />
          </div>
        </div>

        {/* Price breakdown */}
        <div className="summary-box">
          <SummaryRow label="Subtotal" value={formatPrice(subtotal)} />
          <SummaryRow label="Shipping" value={shipping === 0 ? 'Free' : formatPrice(shipping)} />
          <SummaryRow label="Tax (7%)" value={formatPrice(tax)} />
          <SummaryRow label="Total" value={formatPrice(total)} isTotal />
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="modal-actions">
          <button className="btn btn-primary" type="submit" disabled={isPaying}>
            {isPaying ? 'Placing your order...' : 'Pay ' + formatPrice(total)}
          </button>
          <button className="btn btn-secondary" type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
