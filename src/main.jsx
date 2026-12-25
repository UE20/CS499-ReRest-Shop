// The starting file. It loads the styles and shows the App component on the page.

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './theme.css';
import './index.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

// Links used to look like /shop/#/bag. Old ones still work: they go to /shop/bag.
if (window.location.hash.startsWith('#/')) {
  const oldPath = window.location.hash.slice(2);
  window.history.replaceState(null, '', import.meta.env.BASE_URL + (oldPath === 'shop' ? 'products' : oldPath));
}

// Start of the app: put the App component inside <div id="root"> in index.html.
// The shop lives under /shop, so every link starts with it.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
