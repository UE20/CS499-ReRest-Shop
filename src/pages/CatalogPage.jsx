// "The collection": every product with search, category filter and sort.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import ProductCard from '../components/ProductCard';
import CategoryFilter from '../components/CategoryFilter';
import { categories } from '../../shared/categories';
import { usePageInfo } from '../utils/usePageInfo';

const ALL = 'All products';

export default function CatalogPage({ products, loading, error, onRetry, onAddToBag }) {
  usePageInfo('All products');

  // The link remembers what was picked, like /products?category=Wipes.
  // So it is still there after opening a product and coming back.
  const [params, setParams] = useSearchParams();
  const [searchText, setSearchText] = useState(params.get('search') || '');
  const [category, setCategory] = useState(categories.includes(params.get('category')) ? params.get('category') : ALL);
  const [sortBy, setSortBy] = useState(params.get('sort') || 'featured');

  useEffect(() => {
    const next = new URLSearchParams();
    if (searchText !== '') {
      next.set('search', searchText);
    }
    if (category !== ALL) {
      next.set('category', category);
    }
    if (sortBy !== 'featured') {
      next.set('sort', sortBy);
    }
    if (next.toString() !== params.toString()) {
      setParams(next, { replace: true }); // replace: the Back button does not step through every letter
    }
  }, [searchText, category, sortBy, params, setParams]);

  // 1. Keep the products that match the search and the category.
  const search = searchText.trim().toLowerCase();
  let visibleProducts = products.filter((product) => {
    const matchesSearch = product.name.toLowerCase().includes(search);
    const matchesCategory = category === ALL || product.category === category;
    return matchesSearch && matchesCategory;
  });

  // 2. Sort them. sort() changes the array it is called on,
  // so we copy the array first with [...visibleProducts].
  if (sortBy === 'price-low') {
    visibleProducts = [...visibleProducts].sort((a, b) => a.priceCents - b.priceCents);
  } else if (sortBy === 'price-high') {
    visibleProducts = [...visibleProducts].sort((a, b) => b.priceCents - a.priceCents);
  }

  // true when the products are loaded and there was no error
  const isReady = !loading && !error;

  // Used by the "Clear filters" button when nothing matches.
  function clearFilters() {
    setSearchText('');
    setCategory(ALL);
    setSortBy('featured');
  }

  return (
    <section className="container section">
      <h1 className="page-title">The collection</h1>
      <p className="page-subtitle">Simple essentials for your next stop.</p>

      {/* Search box and sort menu */}
      <div className="toolbar">
        <label className="visually-hidden" htmlFor="search">
          Search products by name
        </label>
        <input
          id="search"
          className="search-input"
          type="search"
          placeholder="Search products by name"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />

        <div className="sort">
          <label htmlFor="sort">Sort:</label>
          <select id="sort" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
            <option value="featured">Featured</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
          </select>
        </div>
      </div>

      <CategoryFilter categories={categories} selected={category} onSelect={setCategory} />

      {/* Loading message, error message, or the products */}
      {loading && <p className="muted empty-note">Loading...</p>}
      {error && <LoadError message={error} onRetry={onRetry} />}

      {isReady && (
        <p className="result-count" role="status">
          {visibleProducts.length} {visibleProducts.length === 1 ? 'product' : 'products'}
        </p>
      )}

      {/* Show the grid, or a message if nothing matches */}
      {isReady && visibleProducts.length > 0 && <h2 className="visually-hidden">Products</h2>}
      {isReady && visibleProducts.length > 0 && (
        <div className="product-grid">
          {visibleProducts.map((product) => (
            <ProductCard key={product.id} product={product} onAddToBag={onAddToBag} />
          ))}
        </div>
      )}
      {isReady && visibleProducts.length === 0 && (
        <div className="empty-state">
          <h2>No products found</h2>
          <p className="muted">Try a different name or category.</p>
          <button className="btn btn-primary" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
