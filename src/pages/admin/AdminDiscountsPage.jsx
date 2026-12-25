// Admin: discount codes. Make a new one, turn it on or off, and see how often it was used.
import { useState, useEffect } from 'react';
import DiscountForm from './DiscountForm';
import Modal from '../../components/Modal';
import { formatPrice } from '../../../shared/money';
import { getDiscounts, setDiscountActive } from '../../api';
import { usePageInfo } from '../../utils/usePageInfo';

const formatDate = (text) => new Date(text).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

// The rules of a code as one short line, like "Orders from $20.00 · Once per customer".
function describeRules(code) {
  const rules = [];
  if (code.minSpendCents > 0) {
    rules.push('Orders from ' + formatPrice(code.minSpendCents));
  }
  if (code.oncePerCustomer) {
    rules.push('Once per customer');
  }
  if (code.startsAt) {
    rules.push('From ' + formatDate(code.startsAt));
  }
  if (code.endsAt) {
    rules.push('Until ' + formatDate(code.endsAt));
  }
  return rules.length > 0 ? rules.join(' · ') : 'No limits';
}

// What a customer would get right now.
function describeStatus(code) {
  if (!code.isActive) {
    return { text: 'Off', color: 'canceled' };
  }
  if (code.endsAt && new Date(code.endsAt) <= new Date()) {
    return { text: 'Expired', color: 'canceled' };
  }
  if (code.maxUses !== null && code.used + code.waiting >= code.maxUses) {
    return { text: 'Used up', color: 'canceled' };
  }
  if (code.startsAt && new Date(code.startsAt) > new Date()) {
    return { text: 'Not started', color: 'pending' };
  }
  return { text: 'On', color: 'paid' };
}

export default function AdminDiscountsPage() {
  usePageInfo('Discount codes (admin)', { isPrivate: true });

  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);

  useEffect(() => {
    getDiscounts()
      .then((data) => setCodes(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleToggle(code) {
    setError('');
    setMessage('');
    try {
      setCodes(await setDiscountActive(code.id, !code.isActive));
      setMessage(code.code + (code.isActive ? ' is off now.' : ' is on now.'));
    } catch (err) {
      setError(err.message);
    }
  }

  function handleCreated(newCodes) {
    setCodes(newCodes);
    setMessage('Code created.');
    setIsFormOpen(false);
  }

  return (
    <>
      <div className="admin-header">
        <div>
          <h1 className="page-title">Discount codes</h1>
          <p className="page-subtitle">The shop never shows these codes. Only people you tell can use them.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsFormOpen(true)}>
          New code
        </button>
      </div>

      <div role="status">{message && <p className="saved-message">{message}</p>}</div>
      {loading && <p className="muted">Loading...</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {!loading && codes.length === 0 && !error && <p className="muted empty-note">No codes yet.</p>}
      {codes.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Rules</th>
                <th>Used</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {codes.map((code) => {
                const status = describeStatus(code);
                return (
                  <tr key={code.id}>
                    <td data-label="Code">
                      <strong>{code.code}</strong>
                    </td>
                    <td data-label="Discount">{code.kind === 'percent' ? code.value + '%' : formatPrice(code.value)}</td>
                    <td data-label="Rules">{describeRules(code)}</td>
                    <td data-label="Used">
                      {code.used}
                      {code.maxUses !== null && ' of ' + code.maxUses}
                      {code.waiting > 0 && ' (+' + code.waiting + ' paying now)'}
                    </td>
                    <td data-label="Status">
                      <span className={'status status-' + status.color}>{status.text}</span>
                    </td>
                    <td data-label="Action">
                      <button
                        className="link-button"
                        onClick={() => handleToggle(code)}
                        aria-label={(code.isActive ? 'Turn off ' : 'Turn on ') + code.code}
                      >
                        {code.isActive ? 'Turn off' : 'Turn on'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="small muted empty-note">
        A code cannot be changed after it is made, so old orders stay clear. Turn it off and make a new one instead.
      </p>

      {isFormOpen && (
        <Modal title="New discount code" onClose={() => setIsFormOpen(false)} wide>
          <DiscountForm onCreated={handleCreated} onCancel={() => setIsFormOpen(false)} />
        </Modal>
      )}
    </>
  );
}
