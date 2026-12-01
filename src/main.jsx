// The starting file. It loads the styles and shows the App component on the page.
// HashRouter keeps the page path after a # in the link, so GitHub Pages can load every page.

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import './index.css';
import App from './App.jsx';

// Start of the app: put the App component inside <div id="root"> in index.html.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
