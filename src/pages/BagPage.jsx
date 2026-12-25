// "Your bag": the items in the bag and the order summary.
import { Link } from 'react-router-dom';
import BagLine from '../components/BagLine';
import LoadError from '../components/LoadError';
import SummaryRow from '../components/SummaryRow';
import { formatPrice, calculateSubtotal, amountLeftForFreeShipping } from '../../shared/money';
import { usePageInfo } from '../utils/usePageInfo';

// loading and error are about the products. removedCount: how many bag items are not in the shop any more.
export default function BagPage({
  lines,
  removedCount,
  loading,
  error,
  onRetry,
  user,
  onChangeQuantity,
  onRemove,
  onCheckout,
}) {
  usePageInfo('Your bag', { isPrivate: true });

  // Without the products we cannot say what is in the bag, so do not call it empty.
  if (loading || error) {
    return (
      <section className="container section">
        <h1 className="page-title">Your bag</h1>
        {loading && <p className="muted">Loading...</p>}
        {error && <LoadError message={error} onRetry={onRetry} />}
      </section>
    );
  }

  const removedNote = removedCount > 0 && (
    <p className="bag-line-note" role="status">
      {removedCount === 1 ? 'One item in your bag is' : removedCount + ' items in your bag are'} not sold any more, so we left {removedCount === 1 ? 'it' : 'them'} out.
    </p>
  );

  // Empty bag: show a message and a button to the products.
  if (lines.length === 0) {
    return (
      <section className="container section">
        <h1 className="page-title">Your bag</h1>
        <p className="page-subtitle">Your bag is empty. Explore the collection to find your essentials.</p>
        {removedNote}
        <Link className="btn btn-primary" to="/products">
          Browse products
        </Link>
      </section>
    );
  }

  // Count all items (2 wipes + 1 kit = 3 items).
  let itemCount = 0;
  lines.forEach((line) => {
    itemCount += line.quantity;
  });
  const itemText = itemCount === 1 ? '1 item' : itemCount + ' items';

  // Something is sold out, or there is less than the customer wants.
  const hasStockProblem = lines.some((line) => line.quantity > line.stock);

  // Money for the summary box.
  const subtotal = calculateSubtotal(lines);
  const leftForFreeShipping = amountLeftForFreeShipping(subtotal);

  return (
    <section className="container section">
      <h1 className="page-title">Your bag</h1>
      <p className="page-subtitle">{itemText}, ready for your next trip.</p>
      {removedNote}

      <div className="two-columns">
        <div>
          {/* One row for each product in the bag */}
          {lines.map((line) => (
            <BagLine
              key={line.productId}
              line={line}
              onChangeQuantity={onChangeQuantity}
              onRemove={onRemove}
            />
          ))}

          <Link className="link-button" to="/products">
            ← Continue shopping
          </Link>
        </div>

        <aside className="summary-box">
          <h2>Order summary</h2>
          <SummaryRow label={'Subtotal (' + itemText + ')'} value={formatPrice(subtotal)} />

          {/* Free shipping message ($75 or more) */}
          {leftForFreeShipping > 0 ? (
            <p className="small muted">
              You’re {formatPrice(leftForFreeShipping)} away from free standard shipping.
            </p>
          ) : (
            <p className="small free-shipping">Your order ships free.</p>
          )}

          {/* Guests sign in first. Signed-in users go to payment. */}
          {user ? (
            <>
              <button className="btn btn-primary btn-full" onClick={onCheckout} disabled={hasStockProblem}>
                Continue to secure payment
              </button>
              <p className="small muted">
                {hasStockProblem ? 'Please fix the items marked in red first.' : 'Shipping and tax are added at checkout.'}
              </p>
            </>
          ) : (
            <>
              <button className="btn btn-primary btn-full" onClick={onCheckout}>
                Sign in to check out
              </button>
              <p className="small muted">Your bag stays with you when you sign in.</p>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
