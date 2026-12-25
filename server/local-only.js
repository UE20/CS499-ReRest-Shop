// Safety check for scripts that make test or demo data.
// They may only run on a database on this computer, never on Neon or any other server.

import pg from 'pg';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

// true if the address points to this computer.
// We ask pg which host it would really use, because "?host=..." at the end
// of an address can quietly replace the host at the start.
export function isLocalDatabase(databaseUrl) {
  if (!databaseUrl) {
    return false;
  }
  try {
    // "sslmode" does not change the host, and pg prints a long warning about it, so leave it out.
    const host = new pg.Client({ connectionString: databaseUrl.replace(/([?&])sslmode=[^&]*/, '$1') }).host;
    // A path like /tmp is a socket file, which only works on this computer.
    return LOCAL_HOSTS.includes(host) || host.startsWith('/');
  } catch {
    return false; // not a real address
  }
}

// Stops with a clear message if the database is not on this computer.
// The message never shows the address, because it has the password in it.
export function requireLocalDatabase(databaseUrl, what) {
  if (!isLocalDatabase(databaseUrl)) {
    throw new Error(
      what + ' only runs on a database on this computer (localhost). ' +
        'DATABASE_URL is missing or points somewhere else, so nothing was changed.',
    );
  }
}
