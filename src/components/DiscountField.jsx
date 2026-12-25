// "Have a discount code?" in the checkout. The server decides if a code works, this only asks and shows the answer.
import { useState } from 'react';
import { applyDiscount } from '../api';
import { formatPrice } from '../../shared/money';

// discount is { code, kind, value } or null. savedCents is what it takes off this bag.
export default function DiscountField({ lines, discount, savedCents, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [codeText, setCodeText] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState('');

  async function handleApply() {
    if (codeText.trim() === '') {
      setError('Please enter a code.');
      return;
    }
    setIsChecking(true);
    setError('');
    try {
      onChange(await applyDiscount(codeText, lines));
      setCodeText('');
      setIsOpen(false);
    } catch (err) {
      setError(err.message);
    }
    setIsChecking(false);
  }

  // Enter in this box applies the code. Without this it would press the Pay button.
  function handleKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleApply();
    }
  }

  if (discount) {
    return (
      <div className="discount" role="status">
        <div className="summary-row">
          <span>
            Code <strong>{discount.code}</strong>
          </span>
          <span>−{formatPrice(savedCents)}</span>
        </div>
        <div className="summary-row discount-saved">
          <span className="free-shipping">You save {formatPrice(savedCents)}</span>
          <button className="link-button" type="button" onClick={() => onChange(null)} aria-label={'Remove code ' + discount.code}>
            Remove
          </button>
        </div>
      </div>
    );
  }

  if (!isOpen) {
    return (
      <button className="link-button discount-link" type="button" onClick={() => setIsOpen(true)}>
        Have a discount code?
      </button>
    );
  }

  return (
    <div className="field">
      <label htmlFor="discount-code">Discount code</label>
      <div className="discount-row">
        <input
          id="discount-code"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck="false"
          maxLength={20}
          autoFocus
          value={codeText}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? 'discount-error' : undefined}
          onChange={(event) => {
            setCodeText(event.target.value);
            setError('');
          }}
          onKeyDown={handleKeyDown}
        />
        <button className="btn btn-secondary" type="button" onClick={handleApply} disabled={isChecking}>
          {isChecking ? 'Checking...' : 'Apply'}
        </button>
      </div>
      {error && (
        <p className="field-error" id="discount-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
