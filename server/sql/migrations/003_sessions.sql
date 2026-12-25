-- Who is signed in. The browser has a secret code in a cookie, and we only save its hash,
-- so someone who reads this table cannot sign in as anybody.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);
CREATE INDEX sessions_expires_idx ON sessions (expires_at);

-- Ready for summer: a ReRest customer has their ReRest id here and no password in the shop.
ALTER TABLE users ADD COLUMN rerest_user_id TEXT UNIQUE;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ADD CONSTRAINT users_sign_in_check CHECK (password_hash IS NOT NULL OR rerest_user_id IS NOT NULL);

-- One shop account per email. ReRest looks after the emails of its own accounts.
ALTER TABLE users DROP CONSTRAINT users_email_key;
CREATE UNIQUE INDEX users_email_key ON users (email) WHERE rerest_user_id IS NULL;
