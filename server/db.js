// Connects to the PostgreSQL database with a pg Pool.
// The routes import "pool" and use pool.query() to run SQL.

import dotenv from 'dotenv';
import pg from 'pg';

// Load DATABASE_URL and PORT from server/.env (this runs before index.js reads PORT).
dotenv.config({ path: import.meta.dirname + '/.env', quiet: true });

// pg gives NUMERIC columns back as text (like "18.00"), so turn them into numbers.
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (value) => Number(value));

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

export default pool;
