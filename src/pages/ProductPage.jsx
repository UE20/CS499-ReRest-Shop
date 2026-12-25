// Product details: photo, price, stock, quantity and "Add to bag".
// The product id comes from the link (/product/3) and the product from GET /api/products/3.
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import QuantityStepper from '../components/QuantityStepper';
import { formatPrice } from '../../shared/money';
import { getProduct } from '../api';
import { imageUrl } from '../utils/imageUrl';

export default function ProductPage({ onNavigate, onAddToBag }) {
  const { id } = useParams();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // How many the customer wants. Starts at 1.
  const [quantity, setQuantity] = useState(1);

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

  function goBack() {
    onNavigate('/shop');
  }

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
        <button className="btn btn-primary" onClick={goBack}>
          Browse products
        </button>
      </section>
    );
  }

  // true if there is at least one left
  const inStock = product.stock > 0;

  return (
    <section className="container section">
      <button className="link-button back-link" onClick={goBack}>
        ← All products
      </button>

      <div className="product-detail">
        <div className="product-detail-photo">
          {product.image ? (
            <img src={imageUrl(product.image)} alt={product.name} />
          ) : (
            <span className="no-photo">No photo yet</span>
          )}
        </div>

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
              <button
                className="btn btn-primary btn-full"
                onClick={() => onAddToBag(product.id, quantity)}
              >
                Add to bag
              </button>
              <p className="small muted">Shipping and any tax are shown before payment.</p>
            </>
          ) : (
            <>
              <p className="stock out-of-stock">Out of stock</p>
              <button className="btn btn-full" disabled>
                Out of stock
              </button>
              <button className="btn btn-secondary btn-full" onClick={goBack}>
                Browse other products
              </button>
              <p className="small muted">Back in stock soon.</p>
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
