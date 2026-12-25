// Admin: the list of products with Add, Edit and Delete.
// Delete calls DELETE /api/products/:id. The list itself is loaded by App.
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import Modal from '../../components/Modal';
import { formatPrice } from '../../../shared/money';
import { deleteProduct } from '../../api';
import { imageUrl } from '../../utils/imageUrl';

export default function AdminProductsPage({ products, loading, error, onNavigate, onDeleted }) {
  // "Product saved." comes here from the form page after a save.
  const location = useLocation();
  const savedMessage = location.state ? location.state.message : '';

  // The product waiting for a "Delete?" answer. null means no pop-up.
  const [productToDelete, setProductToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deletedMessage, setDeletedMessage] = useState('');

  // Runs when the admin clicks "Delete product" in the pop-up.
  async function handleConfirmDelete() {
    setIsDeleting(true);
    setDeleteError('');
    try {
      await deleteProduct(productToDelete.id);
      onDeleted(productToDelete.id);
      setDeletedMessage(productToDelete.name + ' was deleted.');
      setProductToDelete(null);
    } catch (err) {
      setDeleteError(err.message);
    }
    setIsDeleting(false);
  }

  function openDeletePopup(product) {
    setDeleteError('');
    setDeletedMessage('');
    setProductToDelete(product);
  }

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

      {/* Success and error messages */}
      {deletedMessage && <p className="saved-message">{deletedMessage}</p>}
      {!deletedMessage && savedMessage && <p className="saved-message">{savedMessage}</p>}
      {loading && <p className="muted">Loading...</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {/* One row per product */}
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
                <td>
                  <div className="table-product">
                    {product.image ? <img src={imageUrl(product.image)} alt={product.name} /> : <span className="table-no-photo" />}
                    <span>{product.name}</span>
                  </div>
                </td>
                <td>{product.category}</td>
                <td>{formatPrice(product.priceCents)}</td>
                <td>
                  {product.stock === 0 ? <span className="status status-out">Out of stock</span> : product.stock}
                </td>
                <td>
                  <div className="table-actions">
                    <button className="link-button" onClick={() => onNavigate('/admin/products/' + product.id + '/edit')}>
                      Edit
                    </button>
                    <button className="link-button link-danger" onClick={() => openDeletePopup(product)}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!loading && !error && products.length === 0 && <p className="muted empty-note">No products yet. Add your first product.</p>}

      {/* Ask before deleting */}
      {productToDelete && (
        <Modal title={'Delete ' + productToDelete.name + '?'} onClose={() => setProductToDelete(null)}>
          <p className="muted">Past orders keep their item details.</p>
          {deleteError && (
            <p className="form-error" role="alert">
              {deleteError}
            </p>
          )}
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={() => setProductToDelete(null)}>
              Keep product
            </button>
            <button className="btn btn-danger" onClick={handleConfirmDelete} disabled={isDeleting}>
              {isDeleting ? 'Deleting...' : 'Delete product'}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
