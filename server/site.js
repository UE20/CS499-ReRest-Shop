// Sends the built site (the files from "npm run build") to the browser.
// While developing, "npm run dev" does this and this file is not used.

import path from 'path';
import express from 'express';
import { ShopError } from './errors.js';

const DIST = path.join(import.meta.dirname, '..', 'dist');

const site = express.Router();

// These files get a new name whenever they change, so browsers may keep them.
site.use('/assets', express.static(path.join(DIST, 'assets'), { index: false, immutable: true, maxAge: '365d' }));
// Logo and photos of the site
site.use(express.static(DIST, { index: false, maxAge: '1h' }));

// Every other link, like /shop/bag, is a page of the React app. React then shows the right one.
// "no-cache" makes the browser ask if there is a newer version each time.
site.get('/{*page}', (req, res, next) => {
  if (path.extname(req.path) !== '') {
    throw new ShopError(404, 'File not found.');
  }
  res.set('Cache-Control', 'no-cache');
  res.sendFile('index.html', { root: DIST, cacheControl: false }, (error) => {
    if (error && !res.headersSent) {
      next(new ShopError(404, 'The site is not built yet. Run "npm run build", or open the "npm run dev" address.'));
    }
  });
});

export default site;
