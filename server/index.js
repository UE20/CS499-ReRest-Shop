// Starts the ReRest Shop server. Run it with "npm run server".
// The routes and error messages are in app.js.

import app from './app.js';
import pool from './db.js';
import settings from './settings.js';

if (!settings.databaseUrl) {
  console.error('DATABASE_URL is missing. Copy server/.env.example to server/.env first.');
  process.exit(1);
}

// Check the database once, then start listening.
try {
  await pool.query('SELECT 1 FROM migrations LIMIT 1');
} catch (error) {
  console.error('The database is not ready. Check DATABASE_URL in server/.env, then run "npm run db:migrate".');
  console.error(error.message);
  process.exit(1);
}

app.listen(settings.port, (error) => {
  // Express also calls this when it could not start, for example when the port is taken.
  if (error) {
    console.error('The server could not start: ' + error.message);
    process.exit(1);
  }
  console.log('Server running at http://localhost:' + settings.port);
});
