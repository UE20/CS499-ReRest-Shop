// The "Add to bag" button. After a click it says "Added ✓" for a moment.
// If it did not work, the reason shows right under it.
import { useState, useEffect } from 'react';

const ADDED_MS = 1500;

// look is the button style: "btn-primary" or "btn-secondary".
export default function AddToBagButton({ product, quantity, look, onAddToBag }) {
  // 0 = normal. Each click counts one up, so a second click starts the 1.5 seconds again.
  const [added, setAdded] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (added === 0) {
      return;
    }
    const timer = setTimeout(() => setAdded(0), ADDED_MS);
    return () => clearTimeout(timer);
  }, [added]);

  // An old message is wrong after the quantity changed.
  useEffect(() => {
    setError('');
  }, [quantity]);

  if (product.stock === 0) {
    return (
      <div className="add-to-bag">
        <button className="btn btn-full" disabled>
          Out of stock
        </button>
      </div>
    );
  }

  function handleClick() {
    const problem = onAddToBag(product, quantity);
    setError(problem);
    setAdded(problem ? 0 : added + 1);
  }

  return (
    <div className="add-to-bag">
      <button className={'btn btn-full ' + look} onClick={handleClick}>
        {added > 0 ? 'Added ✓' : 'Add to bag'}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
