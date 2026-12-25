// Admin: the list of products, also the hidden ones, with Edit and Hide.
// Products are never deleted, so old orders and photos stay complete.
import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Photo from '../../components/Photo';
import { formatPrice } from '../../../shared/money';
import { LOW_STOCK } from '../../../shared/shop-config';
import { getAdminProducts, setProductHidden } from '../../api';

function StockText({ stock }) {
  if (stock === 0) {
    return <span className="status status-out">Out of stock</span>;
  }
  if (stock <= LOW_STOCK) {
    return <span className="status status-pending">Low: {stock} left</span>;
  }
  return stock;
}

// onProductsChanged tells App to load the shop's own list again.
export default function AdminProductsPage({ onProductsChanged, onNavigate }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // "Product saved." comes here from the form page after a save.
  const location = useLocation();
  const [message, setMessage] = useState(location.state ? location.state.message : '');

  useEffect(() => {
    getAdminProducts()
      .then((data) => setProducts(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleHideClick(product) {
    setError('');
    setMessage('');
    try {
      const changed = await setProductHidden(product.id, !product.isHidden);
      setProducts(products.map((item) => (item.id === changed.id ? changed : item)));
      setMessage(changed.name + (changed.isHidden ? ' is hidden from the shop now.' : ' is in the shop again.'));
      onProductsChanged();
    } catch (err) {
      setError(err.message);
    }
  }

  // Hidden products are not sold, so they need no warning.
  const lowProducts = products.filter((product) => !product.isHidden && product.stock <= LOW_STOCK);

  return (
    <>
      <div className="admin-header">
        <div>
          <h1 className="page-title">Products</h1>
          <p className="page-subtitle">Manage your small collection.</p>
        </div>
        <button className="btn btn-primary" onClick={() => onNavigate('/admin/products/new')}>
          Add product
        </button>
      </div>

      <div role="status">{message && <p className="saved-message">{message}</p>}</div>
      {loading && <p className="muted">Loading...</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {lowProducts.length > 0 && (
        <p className="stock-warning">
          <strong>Low stock:</strong>{' '}
          {lowProducts.map((product) => product.name + ' (' + product.stock + ')').join(', ')}
        </p>
      )}

      {/* One row per product */}
      {products.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td data-label="Product">
                    <div className="table-product">
                      {product.photos[0] ? <Photo photo={product.photos[0]} alt="" sizes="40px" /> : <span className="table-no-photo" />}
                      <span>
                        {product.name}
                        {product.isHidden && <span className="table-note">Hidden from the shop</span>}
                      </span>
                    </div>
                  </td>
                  <td data-label="Category">{product.category}</td>
                  <td data-label="Price">{formatPrice(product.priceCents)}</td>
                  <td data-label="Stock">
                    <StockText stock={product.stock} />
                  </td>
                  <td data-label="Actions">
                    <div className="table-actions">
                      <button
                        className="link-button"
                        onClick={() => onNavigate('/admin/products/' + product.id + '/edit')}
                        aria-label={'Edit ' + product.name}
                      >
                        Edit
                      </button>
                      <button
                        className="link-button"
                        onClick={() => handleHideClick(product)}
                        aria-label={(product.isHidden ? 'Show ' : 'Hide ') + product.name}
                      >
                        {product.isHidden ? 'Show' : 'Hide'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !error && products.length === 0 && <p className="muted empty-note">No products yet. Add your first product.</p>}
    </>
  );
}
