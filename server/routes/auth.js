// Sign in and sign up. Passwords are saved as bcrypt hashes, never as plain text.

import express from 'express';
import bcrypt from 'bcryptjs';
import pool from '../db.js';
import { checkLogIn, checkSignUp, clean } from '../../shared/validate.js';

const router = express.Router();

// The user info we send back to React (no password hash).
function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  const body = req.body || {}; // req.body is undefined when no JSON was sent
  const problem = checkLogIn(body.email, body.password);
  if (problem) {
    return res.status(400).json({ message: problem });
  }
  const email = clean(body.email).toLowerCase();
  const password = body.password;

  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];

    // Same message for a wrong email or a wrong password.
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(400).json({ message: 'Email or password is not correct.' });
    }
    res.json(publicUser(user));
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/signup (new accounts are always customers)
router.post('/signup', async (req, res, next) => {
  const body = req.body || {};
  const problem = checkSignUp(body.name, body.email, body.password);
  if (problem) {
    return res.status(400).json({ message: problem });
  }
  const name = clean(body.name);
  const email = clean(body.email).toLowerCase();
  const password = body.password;

  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ message: 'An account with this email already exists. Please sign in.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'customer')
       RETURNING *`,
      [name, email, passwordHash],
    );
    res.status(201).json(publicUser(result.rows[0]));
  } catch (error) {
    next(error);
  }
});

export default router;
