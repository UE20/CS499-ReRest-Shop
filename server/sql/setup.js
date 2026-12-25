// Sets up the database for "npm run db:setup".
// It reads DATABASE_URL from server/.env, then runs schema.sql and seed.sql.

import fs from 'fs';
import dotenv from 'dotenv';
import pg from 'pg';
import { requireLocalDatabase } from '../local-only.js';

// server/.env is one folder up from this file.
dotenv.config({ path: import.meta.dirname + '/../.env', quiet: true });

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is missing. Copy server/.env.example to server/.env first.');
  process.exit(1);
}

// schema.sql deletes the old tables, so this must never run on the real store.
try {
  requireLocalDatabase(process.env.DATABASE_URL, 'db:setup');
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

try {
  await client.connect();

  // Run the two files in order. Each file can have many SQL statements.
  for (const fileName of ['schema.sql', 'seed.sql']) {
    const sql = fs.readFileSync(import.meta.dirname + '/' + fileName, 'utf8');
    await client.query(sql);
    console.log('Ran ' + fileName);
  }

  console.log('Database is ready.');
} catch (error) {
  console.error('Database setup failed: ' + error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
