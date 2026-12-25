// Admin: four small boxes with the sales. Refunds are already taken off.
import { useState, useEffect } from 'react';
import { formatPrice } from '../../../shared/money';
import { getSales } from '../../api';

const boxes = [
  { key: 'day', label: 'Last 24 hours' },
  { key: 'week', label: 'Last 7 days' },
  { key: 'month', label: 'Last 30 days' },
  { key: 'all', label: 'All time' },
];

export default function SalesTotals() {
  const [sales, setSales] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getSales()
      .then((data) => setSales(data))
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <p className="form-error" role="alert">
        The sales totals could not be loaded. {error}
      </p>
    );
  }

  return (
    <dl className="sales">
      {boxes.map((box) => (
        <div className="sales-box" key={box.key}>
          <dt>{box.label}</dt>
          <dd>
            {sales ? formatPrice(sales[box.key].cents) : '…'}
            <span className="table-note">
              {sales ? sales[box.key].orders + (sales[box.key].orders === 1 ? ' order' : ' orders') : 'Loading'}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
