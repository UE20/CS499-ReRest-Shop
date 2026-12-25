// The safety check that keeps tests and demo data away from the real store.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLocalDatabase, requireLocalDatabase } from '../local-only.js';

test('databases on this computer are allowed', () => {
  assert.equal(isLocalDatabase('postgresql://me:pw@localhost:5432/rerest_shop'), true);
  assert.equal(isLocalDatabase('postgresql://me:pw@127.0.0.1:5432/rerest_shop'), true);
  assert.equal(isLocalDatabase('postgresql://me:pw@[::1]:5432/rerest_shop'), true);
});

test('Neon and every other server are refused', () => {
  const refused = [
    'postgresql://me:pw@ep-cool-name-123.us-east-2.aws.neon.tech/shop?sslmode=require',
    'postgresql://me:pw@db.example.com:5432/shop',
    'postgresql://me:pw@localhost.example.com/shop', // only looks local
    'postgresql://me:pw@192.168.1.20/shop',
    'postgresql://localhost/shop?host=ep-cool-name-123.neon.tech', // says localhost, connects to Neon
    'not an address',
    '',
    undefined,
  ];
  for (const url of refused) {
    assert.equal(isLocalDatabase(url), false, 'should refuse ' + url);
  }
});

test('the message does not show the password', () => {
  assert.throws(
    () => requireLocalDatabase('postgresql://me:secret-pw@db.example.com/shop', 'npm test'),
    (error) => /only runs on a database on this computer/.test(error.message) && !error.message.includes('secret-pw'),
  );
});
