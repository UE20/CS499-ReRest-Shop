// The Express app for ReRest Shop: the API routes and the JSON error messages.
// index.js starts it. The tests import it without starting the server.

import express from 'express';
import { BASE_PATH } from '../shared/shop-config.js';
import productRoutes from './routes/products.js';
import orderRoutes from './routes/orders.js';
import authRoutes from './routes/auth.js';

const app = express();

// The API lives under the shop's path, like example.com/shop/api
const API = BASE_PATH + '/api';

// Read JSON bodies into req.body
app.use(express.json());

// Quick check that the server is up.
app.get(API, (req, res) => {
  res.json({ message: 'ReRest Shop API is running.' });
});

app.use(API + '/products', productRoutes);
app.use(API + '/orders', orderRoutes);
app.use(API + '/auth', authRoutes);

// No route matched
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

// Any error passed with next(error) ends up here.
// Express needs all 4 parameters to know this is the error handler.
// The details only go to the terminal. The browser just gets a short message, never the stack trace.
app.use((error, req, res, _next) => {
  // Bad JSON in the request body
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'The request body is not valid JSON.' });
  }
  console.error(error);
  res.status(500).json({ message: 'Something went wrong on the server.' });
});

export default app;
