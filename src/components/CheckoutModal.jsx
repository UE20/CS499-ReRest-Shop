// Checkout: the customer types the delivery address and then goes to Stripe's page to pay.
// There is no card field here, so card data never touches our site.
import { useState, useEffect } from 'react';
import Modal from './Modal';
import SummaryRow from './SummaryRow';
import DiscountField from './DiscountField';
import { formatPrice, calculateTotals } from '../../shared/money';
import { checkAddressFields, cleanAddress, findStateCode } from '../../shared/validate';
import { states } from '../../shared/states';
import { getPayments, applyDiscount } from '../api';
import { FREE_SHIPPING_MIN_CENTS } from '../../shared/shop-config';

// A random key for one try. If the button is clicked twice, the server sees
// the same key and makes only one order.
function makeCheckoutKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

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

// onPay goes to Stripe. onRefresh loads the prices and the stock again.
export default function CheckoutModal({ lines, user, onPay, onRefresh, onCancel }) {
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
  const [checkoutKey, setCheckoutKey] = useState(makeCheckoutKey);

  // 'off' (no Stripe keys yet), 'test' or 'live'. Empty until the server answers.
  const [payments, setPayments] = useState('');
  useEffect(() => {
    getPayments()
      .then((data) => setPayments(data.payments))
      .catch((err) => setError(err.message));
  }, []);

  // The code the server accepted: { code, kind, value }, or null.
  const [discount, setDiscount] = useState(null);

  // Work out the money to show it. The server works it out again from the database, with the same rules
  // from shared/money.js, and stops if its total is different from this one.
  const totals = calculateTotals(lines, findStateCode(address.state), discount);
  const lostFreeShipping = totals.subtotalCents >= FREE_SHIPPING_MIN_CENTS && totals.shippingCents > 0;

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
      // If it works, the browser leaves for Stripe's page.
      await onPay({
        address: cleanAddress(address),
        checkoutKey: checkoutKey,
        discountCode: discount ? discount.code : undefined,
        shownTotalCents: totals.totalCents,
      });
    } catch (err) {
      setError(err.message);
      setIsPaying(false);
      setCheckoutKey(makeCheckoutKey()); // the next try is a new one
      // Show what is true now: new prices, and no code that stopped working.
      onRefresh();
      if (discount) {
        applyDiscount(discount.code, lines)
          .then(setDiscount)
          .catch(() => setDiscount(null));
      }
    }
  }

  return (
    <Modal title="Secure checkout" onClose={onCancel} wide>
      {payments === 'off' ? (
        <p className="form-error" role="alert">
          Payments are not set up yet.
        </p>
      ) : (
        <p className="muted">
          You pay on Stripe’s secure page. We never see your card.
          {payments === 'test' && ' Test mode: no real money is charged.'}
        </p>
      )}

      <form className="form" onSubmit={handleSubmit} noValidate>
        <AddressField
          field="name"
          label="Full name"
          placeholder="First and last name"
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
          <SummaryRow label="Subtotal" value={formatPrice(totals.subtotalCents)} />
          <SummaryRow label="Shipping" value={totals.shippingCents === 0 ? 'Free' : formatPrice(totals.shippingCents)} />
          {lostFreeShipping && (
            <p className="small muted">
              With the code your products are under {formatPrice(FREE_SHIPPING_MIN_CENTS)}, so shipping is not free.
            </p>
          )}
          <SummaryRow label="Tax" value={formatPrice(totals.taxCents)} />
          <DiscountField lines={lines} discount={discount} savedCents={totals.discountCents} onChange={setDiscount} />
          <SummaryRow label="Total" value={formatPrice(totals.totalCents)} isTotal />
        </div>

        {/* Errors from the server, like "Only 2 left" */}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="modal-actions">
          <button className="btn btn-primary" type="submit" disabled={isPaying || payments === 'off'}>
            {isPaying ? 'Opening the payment page...' : 'Pay ' + formatPrice(totals.totalCents)}
          </button>
          <button className="btn btn-secondary" type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
