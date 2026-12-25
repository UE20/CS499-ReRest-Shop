// One product in a grid. Clicking the photo or the name opens the product page.
import AddToBagButton from './AddToBagButton';
import { formatPrice } from '../../shared/money';
import { imageUrl } from '../utils/imageUrl';

export default function ProductCard({ product, onOpen, onAddToBag }) {
  return (
    <article className="product-card">
      <button
        className="product-card-photo"
        onClick={() => onOpen(product.id)}
        aria-label={'View ' + product.name}
      >
        {/* Placeholder if the product has no photo */}
        {product.image ? (
          <img src={imageUrl(product.image)} alt={product.name} />
        ) : (
          <span className="no-photo">No photo yet</span>
        )}
      </button>

      <div className="product-card-top">
        <h3>
          <button className="text-button" onClick={() => onOpen(product.id)}>
            {product.name}
          </button>
        </h3>
        <span>{formatPrice(product.priceCents)}</span>
      </div>

      <p className="product-card-summary">{product.summary}</p>

      <AddToBagButton product={product} quantity={1} look="btn-secondary" onAddToBag={onAddToBag} />
    </article>
  );
}
