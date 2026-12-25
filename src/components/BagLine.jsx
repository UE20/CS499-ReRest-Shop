// One product in the bag. It says clearly when the price or the stock changed since it was added.
import { Link } from 'react-router-dom';
import Photo from './Photo';
import QuantityStepper from './QuantityStepper';
import { formatPrice } from '../../shared/money';

export default function BagLine({ line, onChangeQuantity, onRemove }) {
  const path = '/product/' + line.productId;
  const priceChanged = line.seenPriceCents !== null && line.seenPriceCents !== line.priceCents;

  return (
    <div className="bag-line">
      {/* The name is the same link, so the keyboard skips the photo */}
      <Link className="bag-line-photo" to={path} tabIndex={-1} aria-hidden="true">
        {line.photo ? <Photo photo={line.photo} alt={line.name} name={line.name} sizes="180px" /> : <span className="no-photo">No photo</span>}
      </Link>

      <div className="bag-line-info">
        <Link className="text-button bag-line-name" to={path}>
          {line.name}
        </Link>
        <p className="small muted">{formatPrice(line.priceCents)} each</p>
        {priceChanged && (
          <p className="small bag-line-note">
            The price changed from {formatPrice(line.seenPriceCents)} to {formatPrice(line.priceCents)}.
          </p>
        )}

        {line.stock === 0 ? (
          <p className="field-error">Out of stock now. Please remove it to check out.</p>
        ) : (
          <QuantityStepper
            value={line.quantity}
            max={line.stock}
            onChange={(newQuantity) => onChangeQuantity(line.productId, newQuantity)}
          />
        )}
        {line.stock > 0 && line.quantity > line.stock && (
          <p className="field-error">
            Only {line.stock} left.{' '}
            <button className="link-button" onClick={() => onChangeQuantity(line.productId, line.stock)}>
              Change to {line.stock}
            </button>
          </p>
        )}
      </div>

      <div className="bag-line-end">
        <p className="bag-line-total">{formatPrice(line.priceCents * line.quantity)}</p>
        <button className="link-button" onClick={() => onRemove(line.productId)} aria-label={'Remove ' + line.name}>
          Remove
        </button>
      </div>
    </div>
  );
}
