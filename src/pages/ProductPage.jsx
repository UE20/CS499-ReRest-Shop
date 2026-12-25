// Product details: photo, price, stock, quantity and "Add to bag".
// The product id comes from the link (/product/3).
import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import AddToBagButton from '../components/AddToBagButton';
import PhotoGallery from '../components/PhotoGallery';
import ProductData from '../components/ProductData';
import QuantityStepper from '../components/QuantityStepper';
import { formatPrice } from '../../shared/money';
import { getProduct } from '../api';
import { usePageInfo } from '../utils/usePageInfo';

export default function ProductPage({ onAddToBag }) {
  const { id } = useParams();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // How many the customer wants. Starts at 1.
  const [quantity, setQuantity] = useState(1);

  usePageInfo(product && !error ? product.name : 'Product', {
    description: product ? product.description || product.summary : undefined,
    isPrivate: error !== '', // a product that is gone should leave Google too
  });

  // Load the product each time the id in the link changes.
  useEffect(() => {
    setLoading(true);
    setError('');
    setQuantity(1);
    getProduct(id)
      .then((data) => setProduct(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <section className="container section">
        <p className="muted">Loading...</p>
      </section>
    );
  }

  // Not found (maybe the admin deleted it) or the server is down.
  if (error) {
    return (
      <section className="container section">
        <h1 className="page-title">This product is not available</h1>
        <p className="form-error" role="alert">
          {error}
        </p>
        <Link className="btn btn-primary" to="/products">
          Browse products
        </Link>
      </section>
    );
  }

  // true if there is at least one left
  const inStock = product.stock > 0;

  return (
    <section className="container section">
      <ProductData product={product} />
      <Link className="link-button back-link" to="/products">
        ← All products
      </Link>

      <div className="product-detail">
        <PhotoGallery key={product.id} product={product} />

        <div className="product-detail-info">
          <p className="eyebrow">{product.category}</p>
          <h1 className="product-title">{product.name}</h1>
          <p className="product-price">{formatPrice(product.priceCents)}</p>
          <p className="muted">{product.description}</p>

          {/* In stock: quantity and Add to bag. Out of stock: disabled button */}
          {inStock ? (
            <>
              <p className="stock in-stock">In stock · {product.stock} available</p>
              <p className="field-label">Quantity</p>
              <QuantityStepper value={quantity} max={product.stock} onChange={setQuantity} />
              <AddToBagButton product={product} quantity={quantity} look="btn-primary" onAddToBag={onAddToBag} />
              <p className="small muted">Shipping and any tax are shown before payment.</p>
            </>
          ) : (
            <>
              <p className="stock out-of-stock">Out of stock</p>
              <AddToBagButton product={product} />
              <Link className="btn btn-secondary btn-full" to="/products">
                Browse other products
              </Link>
            </>
          )}

          {/* Only kits have a list of what is inside */}
          {product.includes.length > 0 && (
            <div className="includes">
              <h2>Inside your kit</h2>
              <ul>
                {product.includes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
