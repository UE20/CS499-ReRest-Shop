// The Express server for ReRest Shop. Run it with "npm run server".
// It sets up the API routes and sends back JSON errors.

import express from 'express';
import cors from 'cors';
import pool from './db.js';
import productRoutes from './routes/products.js';
import orderRoutes from './routes/orders.js';
import authRoutes from './routes/auth.js';

const app = express();
const PORT = process.env.PORT || 3001;

// cors lets the React site (another port or GitHub Pages) call this API.
app.use(cors());
// Read JSON bodies into req.body
app.use(express.json());

// Quick check that the server is up.
app.get('/api', (req, res) => {
  res.json({ message: 'ReRest Shop API is running.' });
});

app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/auth', authRoutes);

// No route matched
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

// Any error passed with next(error) ends up here.
// Express needs all 4 parameters to know this is the error handler.
app.use((error, req, res, _next) => {
  // Bad JSON in the request body
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'The request body is not valid JSON.' });
  }
  console.error(error);
  res.status(500).json({ message: 'Something went wrong on the server.' });
});

// Check the database once, then start listening.
pool
  .query('SELECT 1')
  .then(() => {
    app.listen(PORT, () => {
      console.log('Server running at http://localhost:' + PORT);
    });
  })
  .catch((error) => {
    console.error('Could not connect to the database. Check DATABASE_URL in server/.env');
    console.error(error.message);
    process.exit(1);
  });
