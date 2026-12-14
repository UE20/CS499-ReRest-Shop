// Starts the ReRest Shop server. Run it with "npm run server".
// The routes and error messages are in app.js.

import app from './app.js';
import pool from './db.js';

const PORT = process.env.PORT || 3001;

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
