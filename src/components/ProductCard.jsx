// One product in a grid. The photo and the name are links to the product page.
import { Link } from 'react-router-dom';
import AddToBagButton from './AddToBagButton';
import CardPhoto from './CardPhoto';
import { formatPrice } from '../../shared/money';

export default function ProductCard({ product, onAddToBag }) {
  const path = '/product/' + product.id;
  return (
    <article className="product-card">
      {/* The keyboard and screen readers use the name below, so they do not get the same link twice */}
      <Link className="product-card-photo" to={path} tabIndex={-1} aria-hidden="true">
        <CardPhoto product={product} />
      </Link>

      <div className="product-card-top">
        <h3>
          <Link className="text-button" to={path}>
            {product.name}
          </Link>
        </h3>
        <span>{formatPrice(product.priceCents)}</span>
      </div>

      <p className="product-card-summary">{product.summary}</p>

      <AddToBagButton product={product} quantity={1} look="btn-secondary" onAddToBag={onAddToBag} />
    </article>
  );
}
