// Connects to the PostgreSQL database with a pg Pool.
// The same code works with Postgres on this computer and with Neon.
// The routes import "pool" and use pool.query() to run SQL.

import pg from 'pg';
import settings from './settings.js';
import { isLocalDatabase } from './local-only.js';

// Neon needs an encrypted connection (SSL). Postgres on this computer does not.
export function databaseOptions(databaseUrl) {
  const options = {
    connectionString: databaseUrl,
    connectionTimeoutMillis: 15000, // Neon sleeps when nobody uses it and needs a few seconds to wake up
  };
  if (!databaseUrl || isLocalDatabase(databaseUrl)) {
    return options;
  }
  // Neon's address ends with "sslmode=require". We take it out and always ask for the
  // strictest check ourselves: encrypted, and really Neon on the other side.
  const url = new URL(databaseUrl);
  url.searchParams.delete('sslmode');
  return { ...options, connectionString: url.toString(), ssl: { rejectUnauthorized: true } };
}

const pool = new pg.Pool(databaseOptions(settings.databaseUrl));

// Neon closes connections that are not used. Without this line, that would stop the server.
pool.on('error', (error) => console.error('A database connection closed: ' + error.message));

export default pool;

// Runs "work" inside one transaction: everything is saved, or nothing is.
export async function inTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {}); // the connection may already be gone
    throw error;
  } finally {
    client.release();
  }
}
