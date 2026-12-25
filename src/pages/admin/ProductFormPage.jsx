// Admin: one form for both "Add product" and "Edit product".
import { useState, useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import PhotoEditor from './PhotoEditor';
import { categories } from '../../../shared/categories';
import { getAdminProduct, createProduct, updateProduct } from '../../api';
import { dollarsToCents } from '../../../shared/money';
import { checkProduct } from '../../../shared/validate';
import { usePageInfo } from '../../utils/usePageInfo';

// The page: on /admin/products/3/edit it loads product 3 first,
// on /admin/products/new it shows an empty form right away.
export default function ProductFormPage({ onSaved, onPhotosChanged }) {
  const { id } = useParams();
  usePageInfo(id ? 'Edit product (admin)' : 'Add product (admin)', { isPrivate: true });

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(id !== undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    if (id === undefined) {
      return;
    }
    getAdminProduct(id)
      .then((data) => setProduct(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <p className="muted">Loading...</p>;
  }
  if (error) {
    return (
      <>
        <p className="form-error" role="alert">
          {error}
        </p>
        <Link className="btn btn-secondary" to="/admin/products">
          Back to products
        </Link>
      </>
    );
  }

  return (
    <ProductForm
      key={id || 'new'}
      product={product}
      onSaved={onSaved}
      onPhotosChanged={(changed) => {
        setProduct(changed);
        onPhotosChanged(); // the shop pages show the new photos too
      }}
    />
  );
}

// The form itself. product is null when adding a new product.
function ProductForm({ product, onSaved, onPhotosChanged }) {
  const isEditing = product !== null;
  // "Product saved. Now you can add photos." comes here right after adding a product.
  const location = useLocation();
  const savedMessage = location.state ? location.state.message : '';

  // Every input is "controlled": its value comes from state, and typing
  // updates the state. Editing starts with the product's current values.
  const [name, setName] = useState(isEditing ? product.name : '');
  const [summary, setSummary] = useState(isEditing ? product.summary : '');
  const [description, setDescription] = useState(isEditing ? product.description : '');
  const [category, setCategory] = useState(isEditing ? product.category : '');
  const [price, setPrice] = useState(isEditing ? (product.priceCents / 100).toFixed(2) : '');
  // startStock is the number the form began with. Only the difference is sent (see the server).
  const [startStock, setStartStock] = useState(isEditing ? product.stock : 0);
  const [stock, setStock] = useState(isEditing ? String(product.stock) : '');
  const [isHidden, setIsHidden] = useState(isEditing ? product.isHidden : false);
  const [includesText, setIncludesText] = useState(isEditing ? product.includes.join('\n') : '');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // The "Included items" box only shows for kits.
  const isKit = category === 'Hygiene kits';

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    // Turn the text box into a list: one item per line, empty lines skipped.
    const includes = includesText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '');

    const productData = {
      name: name.trim(),
      summary: summary.trim(),
      description: description.trim(),
      category: category,
      priceCents: dollarsToCents(price), // "18.50" becomes 1850, a wrong price becomes null
      stockChange: stock.trim() === '' || Number(stock) < 0 ? null : Number(stock) - startStock, // inputs give us text
      includes: isKit ? includes : [],
      isHidden: isHidden,
    };

    // Check the form before saving. The server checks it again.
    const problem = checkProduct(productData);
    if (problem) {
      setError(problem);
      return;
    }

    // Send it to the server. The database gives new products an id.
    setIsSaving(true);
    try {
      const saved = isEditing ? await updateProduct(product.id, productData) : await createProduct(productData);
      onSaved(saved, !isEditing); // App reloads the products and shows "Product saved."
    } catch (err) {
      setError(err.message);
      setIsSaving(false);
      // Maybe someone just bought it. Show the stock of this moment, so the admin can correct it.
      if (isEditing && productData.stockChange !== 0) {
        getAdminProduct(product.id)
          .then((fresh) => {
            setStartStock(fresh.stock);
            setStock(String(fresh.stock));
          })
          .catch(() => {});
      }
    }
  }

  return (
    <>
      <h1 className="page-title">{isEditing ? 'Edit product' : 'Add product'}</h1>
      <p className="page-subtitle">Product information appears in your shop.</p>
      {savedMessage && <p className="saved-message">{savedMessage}</p>}

      <div className="form-layout">
        <form className="form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="product-name">Product name</label>
            <input
              id="product-name"
              type="text"
              placeholder="Enter a product name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="product-summary">Short line for the product card</label>
            <input
              id="product-summary"
              type="text"
              placeholder="For example: Wipes, sanitizer & seat covers"
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="product-description">Description</label>
            <textarea
              id="product-description"
              rows="3"
              placeholder="Describe what is included, quantities and intended use."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="product-category">Category</label>
            <select
              id="product-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              required
            >
              <option value="">Choose category</option>
              {categories.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="product-price">Price (USD)</label>
              <input
                id="product-price"
                type="number"
                min="0"
                max="1000"
                step="0.01"
                placeholder="0.00"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="product-stock">Stock</label>
              <input
                id="product-stock"
                type="number"
                min="0"
                max="10000"
                step="1"
                placeholder="0"
                value={stock}
                onChange={(event) => setStock(event.target.value)}
                required
              />
            </div>
          </div>

          {/* Only kits have a list of what is inside */}
          {isKit && (
            <div className="field">
              <label htmlFor="product-includes">Included items (kits only)</label>
              <p className="field-help">One item and its quantity per line.</p>
              <textarea
                id="product-includes"
                rows="4"
                placeholder={'e.g. 1 travel pouch\n6 pocket wipes'}
                value={includesText}
                onChange={(event) => setIncludesText(event.target.value)}
              />
            </div>
          )}

          <label className="checkbox">
            <input type="checkbox" checked={!isHidden} onChange={(event) => setIsHidden(!event.target.checked)} />
            Show in the shop
          </label>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <div className="form-actions">
            <button className="btn btn-primary" type="submit" disabled={isSaving}>
              {isSaving && 'Saving...'}
              {!isSaving && (isEditing ? 'Save changes' : 'Create product')}
            </button>
            <Link className="btn btn-secondary" to="/admin/products">
              Cancel
            </Link>
          </div>
        </form>

        {isEditing ? (
          <PhotoEditor product={product} onChange={onPhotosChanged} />
        ) : (
          <p className="muted">Save the product first. Then you can add photos here.</p>
        )}
      </div>
    </>
  );
}
