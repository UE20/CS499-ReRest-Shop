// The database commands from package.json:
//   npm run db:setup     tables + products + demo data (only on this computer)
//   npm run db:migrate   makes or updates the tables (also for Neon)
//   npm run db:seed      adds the starting products if there are none (also for Neon)
//   npm run db:admin -- name@example.com    makes an account an admin (also for Neon)

import settings from '../settings.js';
import pool from '../db.js';
import { requireLocalDatabase } from '../local-only.js';
import { migrate, seedProducts, addDemoData, makeAdmin } from './database.js';

async function runMigrations() {
  const files = await migrate();
  console.log(files.length > 0 ? 'Ran ' + files.join(', ') : 'The tables are already up to date.');
}

async function runSeed() {
  const added = await seedProducts();
  console.log(added ? 'Added the starting products.' : 'There are products already, so nothing was changed.');
}

const command = process.argv[2];

try {
  if (!settings.databaseUrl) {
    throw new Error('DATABASE_URL is missing. Copy server/.env.example to server/.env first.');
  }
  if (command === 'setup') {
    requireLocalDatabase(settings.databaseUrl, 'db:setup');
    await runMigrations();
    await runSeed();
    await addDemoData();
    console.log('Demo accounts are ready. The database is ready.');
  } else if (command === 'migrate') {
    await runMigrations();
  } else if (command === 'seed') {
    await runSeed();
  } else if (command === 'admin') {
    const found = await makeAdmin(process.argv[3]);
    if (!found) {
      throw new Error('No account has this email. Sign up on the site first, then run this again.');
    }
    console.log('This account is an admin now.');
  } else {
    throw new Error('Unknown command.');
  }
} catch (error) {
  console.error('Stopped: ' + error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
