// Checks the database and starts listening. Every minute it closes old checkouts and sends emails that are still missing.
// Used by index.js (the real server) and fake-stripe/run.js.

import pool from './db.js';
import settings from './settings.js';
import { closeOldCheckouts } from './payments/checkout.js';
import { sendWaitingEmails } from './emails/index.js';

export async function startServer(app, stripe) {
  if (!settings.databaseUrl) {
    console.error('DATABASE_URL is missing. Copy server/.env.example to server/.env first.');
    process.exit(1);
  }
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

  if (stripe) {
    setInterval(() => {
      closeOldCheckouts(stripe).catch((error) => console.error('Could not close old checkouts: ' + error.message));
    }, 60 * 1000);
  }
  setInterval(sendWaitingEmails, 60 * 1000);
}
