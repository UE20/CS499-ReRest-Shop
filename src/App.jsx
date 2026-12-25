// ReRest Shop: the main component.
// App loads the products from the API, keeps the bag and the signed-in user,
// and uses React Router to pick the page for the current link.

import { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';

import ShippingBar from './components/ShippingBar';
import Header from './components/Header';
import Footer from './components/Footer';
import AdminLayout from './components/AdminLayout';
import CheckoutModal from './components/CheckoutModal';

import HomePage from './pages/HomePage';
import CatalogPage from './pages/CatalogPage';
import ProductPage from './pages/ProductPage';
import BagPage from './pages/BagPage';
import SignInPage from './pages/SignInPage';
import ConfirmationPage from './pages/ConfirmationPage';
import CheckoutCanceledPage from './pages/CheckoutCanceledPage';
import MyOrdersPage from './pages/MyOrdersPage';
import OrderDetailsPage from './pages/OrderDetailsPage';
import AccessDeniedPage from './pages/AccessDeniedPage';
import NotFoundPage from './pages/NotFoundPage';
import AdminProductsPage from './pages/admin/AdminProductsPage';
import ProductFormPage from './pages/admin/ProductFormPage';
import AdminOrdersPage from './pages/admin/AdminOrdersPage';
import AdminOrderPage from './pages/admin/AdminOrderPage';
import AdminDiscountsPage from './pages/admin/AdminDiscountsPage';

import { getProducts, getMe, logOut, getMyOrder, startCheckout } from './api';
import { wasPaid } from './utils/orderHelpers';
import { loadBag, saveBag, loadWaitingOrder, saveWaitingOrder, withoutOrderedItems } from './utils/savedBag';

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();

  // ---------- State ----------

  // Products come from the database through the API.
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');

  // Each bag line looks like { productId: 1, quantity: 2 }. It starts with the bag saved in the browser.
  const [bag, setBag] = useState(loadBag);

  // The signed-in account, or null when nobody is signed in.
  // userLoading is true until the server has told us who it is.
  const [user, setUser] = useState(null);
  const [userLoading, setUserLoading] = useState(true);

  // Where to go after signing in, for example back to the bag.
  const [pathAfterSignIn, setPathAfterSignIn] = useState('/');

  const [signOutError, setSignOutError] = useState('');

  // Goes up by 1 each time something is added. The header uses it for the small note and the soft animation.
  const [addedCount, setAddedCount] = useState(0);

  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  // ---------- Loading the products ----------

  // We call it again after the products change.
  function loadProducts() {
    getProducts()
      .then((data) => {
        setProducts(data);
        setProductsError('');
      })
      .catch((error) => setProductsError(error.message))
      .finally(() => setProductsLoading(false));
  }

  // When the site opens: load the products and ask the server who is signed in.
  useEffect(() => {
    loadProducts();
    getMe()
      .then((data) => {
        setUser(data.user);
        // The customer may have paid and closed the page before it came back here.
        const waitingOrder = loadWaitingOrder();
        if (data.user && waitingOrder) {
          getMyOrder(waitingOrder)
            .then(removePaidItems)
            .catch(() => {});
        }
      })
      .catch(() => {}) // the shop still works for guests
      .finally(() => setUserLoading(false));
  }, []);

  // Save the bag every time it changes.
  useEffect(() => {
    saveBag(bag);
  }, [bag]);

  // The browser's Back button on Stripe's page can bring this page back exactly as it was,
  // with the checkout still saying "Opening...". Close it and get fresh stock numbers.
  useEffect(() => {
    function handlePageShow(event) {
      if (event.persisted) {
        setIsCheckoutOpen(false);
        loadProducts();
      }
    }
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  // ---------- Values worked out from the state ----------

  const isAdmin = user !== null && user.role === 'admin';

  // Bag lines plus the product details the bag page needs.
  // A line is skipped if its product is not loaded (or was deleted).
  const bagLines = [];
  bag.forEach((line) => {
    const product = products.find((item) => item.id === line.productId);
    if (product) {
      bagLines.push({
        productId: line.productId,
        quantity: line.quantity,
        name: product.name,
        priceCents: product.priceCents,
        photo: product.photos[0],
        stock: product.stock,
      });
    }
  });

  // Total number of items, for "Bag (3)" in the header.
  let bagCount = 0;
  bagLines.forEach((line) => {
    bagCount += line.quantity;
  });

  // ---------- Moving between pages ----------

  function goTo(path) {
    navigate(path);
    window.scrollTo(0, 0); // start every page at the top
  }

  // ---------- Bag ----------

  // Returns '' when it worked, or a message like "Only 2 left." for the button to show.
  function addToBag(product, quantity) {
    const lineInBag = bag.find((line) => line.productId === product.id);
    const inBag = lineInBag ? lineInBag.quantity : 0;
    if (inBag + quantity > product.stock) {
      return 'Only ' + product.stock + ' left' + (inBag > 0 ? ', and you have ' + inBag + ' in your bag.' : '.');
    }

    if (lineInBag) {
      setBag(bag.map((line) => (line === lineInBag ? { ...line, quantity: inBag + quantity } : line)));
    } else {
      setBag([...bag, { productId: product.id, quantity: quantity }]);
    }
    setAddedCount(addedCount + 1);
    return '';
  }

  // The − and + buttons in the bag.
  function changeQuantity(productId, quantity) {
    setBag(bag.map((line) => (line.productId === productId ? { ...line, quantity: quantity } : line)));
  }

  // The Remove link in the bag.
  function removeFromBag(productId) {
    setBag(bag.filter((line) => line.productId !== productId));
  }

  // ---------- Signing in and out ----------

  function openSignIn() {
    // Come back to this page after signing in.
    setPathAfterSignIn(location.pathname === '/signin' ? '/' : location.pathname);
    goTo('/signin');
  }

  function signIn(account) {
    setUser(account);
    goTo(pathAfterSignIn);
  }

  async function signOut() {
    try {
      await logOut();
      setUser(null);
      goTo('/');
    } catch (error) {
      setSignOutError(error.message); // still signed in, so say it
    }
  }

  // ---------- Checkout ----------

  function openCheckout() {
    if (user === null) {
      // Guests sign in first. The bag is saved, so nothing is lost.
      setPathAfterSignIn('/bag');
      goTo('/signin');
    } else {
      setIsCheckoutOpen(true);
    }
  }

  // Saves the order as pending and opens Stripe's payment page.
  // The bag stays as it is until the order is paid.
  // If it fails, the error goes back to the checkout pop-up to show.
  // details is { address, checkoutKey, discountCode, shownTotalCents }.
  async function goToPayment(details) {
    const items = bagLines.map((line) => ({ productId: line.productId, quantity: line.quantity }));
    const checkout = await startCheckout({ ...details, items: items });
    saveWaitingOrder(checkout.orderId);
    window.location.assign(checkout.url);
  }

  // When the order we were waiting for is paid, its items leave the bag. This happens once.
  function removePaidItems(order) {
    if (order.id === loadWaitingOrder() && wasPaid(order)) {
      saveWaitingOrder(null);
      setBag((oldBag) => withoutOrderedItems(oldBag, order.items));
      loadProducts(); // the stock went down, so get the new numbers
    }
  }

  // ---------- Admin ----------

  // After the admin adds or edits a product. A new product goes on to its photos.
  function handleProductSaved(product, isNew) {
    loadProducts();
    if (isNew) {
      navigate('/admin/products/' + product.id + '/edit', { state: { message: 'Product saved. Now you can add photos.' } });
    } else {
      navigate('/admin/products', { state: { message: 'Product saved.' } });
    }
  }

  // After the admin deletes a product. Also take it out of the bag.
  function handleProductDeleted(productId) {
    setProducts(products.filter((product) => product.id !== productId));
    setBag(bag.filter((line) => line.productId !== productId));
  }

  // ---------- What to show ----------

  const isAdminPage = location.pathname.startsWith('/admin');
  const showAdmin = isAdminPage && isAdmin;
  const adminSection = location.pathname.split('/')[2]; // 'products', 'orders' or 'discounts'
  const signInMessage = pathAfterSignIn === '/bag' ? 'Sign in to check out. Your bag is saved.' : '';

  return (
    <>
      {/* Customer pages: header, the current page and the footer */}
      {!showAdmin && (
        <>
          <ShippingBar />
          <Header
            user={user}
            bagCount={bagCount}
            addedCount={addedCount}
            onNavigate={goTo}
            onLoginClick={openSignIn}
            onSignOut={signOut}
          />

          <main>
            {signOutError && (
              <p className="form-error container" role="alert">
                {signOutError}
              </p>
            )}
            <Routes>
              <Route
                path="/"
                element={
                  <HomePage
                    products={products}
                    loading={productsLoading}
                    error={productsError}
                    onAddToBag={addToBag}
                    onNavigate={goTo}
                  />
                }
              />
              <Route
                path="/shop"
                element={
                  <CatalogPage
                    products={products}
                    loading={productsLoading}
                    error={productsError}
                    onAddToBag={addToBag}
                    onNavigate={goTo}
                  />
                }
              />
              <Route path="/product/:id" element={<ProductPage onNavigate={goTo} onAddToBag={addToBag} />} />
              <Route
                path="/bag"
                element={
                  <BagPage
                    lines={bagLines}
                    user={user}
                    onChangeQuantity={changeQuantity}
                    onRemove={removeFromBag}
                    onCheckout={openCheckout}
                    onNavigate={goTo}
                  />
                }
              />
              <Route path="/signin" element={<SignInPage message={signInMessage} onSignIn={signIn} />} />
              {/* Stripe sends the customer back to one of these two */}
              <Route
                path="/order-done/:id"
                element={
                  <ConfirmationPage
                    user={user}
                    userLoading={userLoading}
                    onOrderLoaded={removePaidItems}
                    onNavigate={goTo}
                    onLoginClick={openSignIn}
                  />
                }
              />
              <Route
                path="/checkout-canceled/:id"
                element={
                  <CheckoutCanceledPage user={user} userLoading={userLoading} onCanceled={loadProducts} onNavigate={goTo} />
                }
              />
              <Route
                path="/orders"
                element={<MyOrdersPage user={user} userLoading={userLoading} onNavigate={goTo} onLoginClick={openSignIn} />}
              />
              <Route
                path="/orders/:id"
                element={
                  <OrderDetailsPage
                    user={user}
                    userLoading={userLoading}
                    products={products}
                    onNavigate={goTo}
                    onLoginClick={openSignIn}
                  />
                }
              />
              {/* Someone who is not an admin tried to open an admin page */}
              <Route path="/admin/*" element={<AccessDeniedPage user={user} userLoading={userLoading} onNavigate={goTo} onLoginClick={openSignIn} />} />
              <Route path="*" element={<NotFoundPage onNavigate={goTo} />} />
            </Routes>
          </main>

          <Footer onNavigate={goTo} />
        </>
      )}

      {/* Admin pages: sidebar layout, no shop header */}
      {showAdmin && (
        <AdminLayout activeSection={adminSection} onNavigate={goTo}>
          <Routes>
            <Route path="/admin" element={<Navigate to="/admin/products" replace />} />
            <Route
              path="/admin/products"
              element={
                <AdminProductsPage
                  products={products}
                  loading={productsLoading}
                  error={productsError}
                  onNavigate={goTo}
                  onDeleted={handleProductDeleted}
                />
              }
            />
            <Route
              path="/admin/products/new"
              element={<ProductFormPage onSaved={handleProductSaved} onPhotosChanged={loadProducts} onNavigate={goTo} />}
            />
            <Route
              path="/admin/products/:id/edit"
              element={<ProductFormPage onSaved={handleProductSaved} onPhotosChanged={loadProducts} onNavigate={goTo} />}
            />
            <Route path="/admin/orders" element={<AdminOrdersPage onNavigate={goTo} />} />
            <Route path="/admin/orders/:id" element={<AdminOrderPage onNavigate={goTo} />} />
            <Route path="/admin/discounts" element={<AdminDiscountsPage />} />
            <Route path="*" element={<NotFoundPage onNavigate={goTo} />} />
          </Routes>
        </AdminLayout>
      )}

      {/* Checkout shows on top of the page */}
      {isCheckoutOpen && (
        <CheckoutModal
          lines={bagLines}
          user={user}
          onPay={goToPayment}
          onRefresh={loadProducts}
          onCancel={() => setIsCheckoutOpen(false)}
        />
      )}
    </>
  );
}
