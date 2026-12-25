// Shop home: a short welcome and the hygiene kits.
// The products come from App, which loads them from the API.
import { Link } from 'react-router-dom';
import LoadError from '../components/LoadError';
import ProductCard from '../components/ProductCard';
import { imageUrl } from '../utils/imageUrl';
import { usePageInfo } from '../utils/usePageInfo';

export default function HomePage({ products, loading, error, onRetry, onAddToBag }) {
  usePageInfo('');

  // The home page shows up to 3 kits. The full list is on the catalog page.
  const kits = products.filter((product) => product.category === 'Hygiene kits').slice(0, 3);

  return (
    <>
      {/* Top part: title, button and a big photo */}
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-text">
            <span className="gold-line" />
            <h1>Travel with confidence.</h1>
            <p>
              Small essentials. More comfortable days.
              <br />
              Hygiene kits for wherever life takes you.
            </p>
            <Link className="btn btn-primary" to="/products">
              Explore the collection
            </Link>
          </div>
          <img
            className="hero-photo"
            src={imageUrl('images/products/travelers-essential.jpg')}
            alt="A navy travel pouch with wipes, a sanitizer bottle and seat covers"
          />
        </div>
      </section>

      <section className="container section">
        <h2 className="page-title">Everyday essentials</h2>
        <p className="page-subtitle">A small collection, thoughtfully put together.</p>

        {/* While the products load, or if the server could not be reached */}
        {loading && <p className="muted">Loading...</p>}
        {error && <LoadError message={error} onRetry={onRetry} />}
        {!loading && !error && products.length === 0 && <p className="muted">There are no products in the shop right now.</p>}

        {/* The kits as cards */}
        <div className="product-grid">
          {kits.map((product) => (
            <ProductCard key={product.id} product={product} onAddToBag={onAddToBag} />
          ))}
        </div>

        {products.length > 0 && (
          <Link className="link-button" to="/products">
            Shop all {products.length} products →
          </Link>
        )}
      </section>
    </>
  );
}
