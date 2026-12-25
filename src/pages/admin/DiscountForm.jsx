// Admin: the form for a new discount code.
import { useState } from 'react';
import { createDiscount } from '../../api';
import { dollarsToCents } from '../../../shared/money';
import { checkNewCode } from '../../../shared/validate';

// The date box gives "2026-12-31". The code starts at 0:00 and ends at the very end of the day,
// in the time of the admin's computer.
function toTime(date, time) {
  return date === '' ? null : new Date(date + 'T' + time).toISOString();
}

export default function DiscountForm({ onCreated, onCancel }) {
  const [code, setCode] = useState('');
  const [kind, setKind] = useState('percent');
  const [value, setValue] = useState('');
  const [minSpend, setMinSpend] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [maxUses, setMaxUses] = useState('');
  const [oncePerCustomer, setOncePerCustomer] = useState(true);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const values = {
      code: code,
      kind: kind,
      value: kind === 'percent' ? Number(value) : dollarsToCents(value),
      minSpendCents: minSpend === '' ? 0 : dollarsToCents(minSpend),
      startsAt: toTime(startDate, '00:00:00'),
      endsAt: toTime(endDate, '23:59:59'),
      maxUses: maxUses === '' ? null : Number(maxUses),
      oncePerCustomer: oncePerCustomer,
    };
    const problem = checkNewCode(values);
    setError(problem);
    if (problem) {
      return;
    }

    setIsSaving(true);
    try {
      onCreated(await createDiscount(values));
    } catch (err) {
      setError(err.message);
      setIsSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="code-name">Code</label>
        <input
          id="code-name"
          type="text"
          autoComplete="off"
          maxLength={20}
          placeholder="For example SAVE10"
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
        />
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="code-kind">Type</label>
          <select id="code-kind" value={kind} onChange={(event) => setKind(event.target.value)}>
            <option value="percent">Percent (%)</option>
            <option value="amount">Dollars ($)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="code-value">{kind === 'percent' ? 'Percent off' : 'Dollars off'}</label>
          <input
            id="code-value"
            type="text"
            inputMode="decimal"
            placeholder={kind === 'percent' ? '10' : '5.00'}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="code-start">Start date (optional)</label>
          <input id="code-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="code-end">End date (optional)</label>
          <input id="code-end" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="code-min">Minimum spend in $ (optional)</label>
          <input
            id="code-min"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={minSpend}
            onChange={(event) => setMinSpend(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="code-max">Maximum uses (optional)</label>
          <input
            id="code-max"
            type="text"
            inputMode="numeric"
            placeholder="No limit"
            value={maxUses}
            onChange={(event) => setMaxUses(event.target.value)}
          />
        </div>
      </div>

      <label className="checkbox">
        <input type="checkbox" checked={oncePerCustomer} onChange={(event) => setOncePerCustomer(event.target.checked)} />
        Each customer can use it once
      </label>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button className="btn btn-primary" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Create code'}
        </button>
        <button className="btn btn-secondary" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
