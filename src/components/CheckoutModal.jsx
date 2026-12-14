// Demo checkout: the customer types a delivery address and "pays".
// Paying sends the order to POST /api/orders. No card is charged.
import { useState } from 'react';
import Modal from './Modal';
import SummaryRow from './SummaryRow';
import { formatPrice, calculateSubtotal, calculateShipping, calculateTax } from '../utils/price';
import { checkAddressFields, cleanAddress, findStateCode } from '../utils/validate';
import { states } from '../data/states';

// One labeled box with its own error message under it.
// Any other props (value, placeholder, onChange...) go straight to the input.
function AddressField({ field, label, error, ...inputProps }) {
  const id = 'ship-' + field;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? id + '-error' : undefined}
        {...inputProps}
      />
      {error && (
        <p className="field-error" id={id + '-error'}>
          {error}
        </p>
      )}
    </div>
  );
}

export default function CheckoutModal({ lines, user, onPay, onCancel }) {
  // The delivery address, one part per box. The name starts as the account name.
  const [address, setAddress] = useState({
    name: user.name,
    street: '',
    apt: '',
    city: '',
    state: '',
    zip: '',
    country: 'United States',
  });
  // One message per box, from checkAddressFields.
  const [errors, setErrors] = useState({});

  const [isPaying, setIsPaying] = useState(false);
  const [error, setError] = useState('');

  // Work out the money with the helpers in utils/price.js
  // (the server works it out again from the database prices).
  const subtotal = calculateSubtotal(lines);
  const shipping = calculateShipping(subtotal);
  const tax = calculateTax(subtotal);
  const total = subtotal + shipping + tax;

  // Update one part of the address and hide its old message while the customer fixes it.
  function changeField(field, value) {
    setAddress({ ...address, [field]: value });
    setErrors({ ...errors, [field]: '' });
  }

  // When the customer leaves the State box, turn "indiana" or "IN - Indiana" into "IN".
  function handleStateBlur() {
    const code = findStateCode(address.state);
    if (code !== '') {
      setAddress({ ...address, state: code });
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    // Check the address first. If something is wrong, show each message
    // under its box, move to the first wrong box and do not place the order.
    const problems = checkAddressFields(address);
    const firstProblem = Object.keys(problems).find((field) => problems[field] !== '');
    if (firstProblem) {
      setErrors(problems);
      document.getElementById('ship-' + firstProblem).focus();
      return;
    }

    setIsPaying(true);
    try {
      // If it works, App closes this pop-up and opens the confirmation page.
      await onPay(cleanAddress(address));
    } catch (err) {
      setError(err.message);
      setIsPaying(false);
    }
  }

  return (
    <Modal title="Secure checkout" onClose={onCancel} wide>
      <p className="muted">This is a demo payment. No card is charged.</p>

      <form className="form" onSubmit={handleSubmit} noValidate>
        <AddressField
          field="name"
          label="Full name"
          placeholder="Abdo Ey"
          autoComplete="name"
          value={address.name}
          error={errors.name}
          onChange={(event) => changeField('name', event.target.value)}
        />
        <AddressField
          field="street"
          label="Street address"
          placeholder="1800 Lincoln Ave"
          autoComplete="address-line1"
          value={address.street}
          error={errors.street}
          onChange={(event) => changeField('street', event.target.value)}
        />
        <AddressField
          field="apt"
          label="Apt/Suite (optional)"
          placeholder="Apt 2"
          autoComplete="address-line2"
          maxLength={20}
          value={address.apt}
          error={errors.apt}
          onChange={(event) => changeField('apt', event.target.value)}
        />

        {/* City, State and ZIP sit on one row on bigger screens */}
        <div className="address-row">
          <AddressField
            field="city"
            label="City"
            placeholder="Evansville"
            autoComplete="address-level2"
            value={address.city}
            error={errors.city}
            onChange={(event) => changeField('city', event.target.value)}
          />
          {/* The customer can type a code or a name, or pick from the list */}
          <AddressField
            field="state"
            label="State"
            placeholder="Type or pick, e.g. IN or Indiana"
            autoComplete="address-level1"
            list="state-options"
            value={address.state}
            error={errors.state}
            onChange={(event) => changeField('state', event.target.value)}
            onBlur={handleStateBlur}
          />
          {/* Numbers only, so anything else is taken out as they type */}
          <AddressField
            field="zip"
            label="ZIP"
            placeholder="47722"
            autoComplete="postal-code"
            inputMode="numeric"
            maxLength={5}
            value={address.zip}
            error={errors.zip}
            onChange={(event) => changeField('zip', event.target.value.replace(/\D/g, '').slice(0, 5))}
          />
        </div>
        <datalist id="state-options">
          {states.map((state) => (
            <option key={state.code} value={state.code + ' - ' + state.name} />
          ))}
        </datalist>

        {/* We only ship inside the US for now */}
        <AddressField field="country" label="Country" value={address.country} error={errors.country} readOnly />

        {/* Price breakdown */}
        <div className="summary-box">
          <SummaryRow label="Subtotal" value={formatPrice(subtotal)} />
          <SummaryRow label="Shipping" value={shipping === 0 ? 'Free' : formatPrice(shipping)} />
          <SummaryRow label="Tax (7%)" value={formatPrice(tax)} />
          <SummaryRow label="Total" value={formatPrice(total)} isTotal />
        </div>

        {/* Errors from the server, like "Only 2 left" */}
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
