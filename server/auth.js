import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from './db.js';
import { text } from './validate.js';

const router = express.Router();

const TOKEN_TTL = '7d';
const signToken = (userId) => jwt.sign({ user_id: userId }, process.env.JWT_SECRET, { expiresIn: TOKEN_TTL });

const BCRYPT_ROUNDS = 10; // matches the $2b$10$ hashes in seed.sql

const EMAIL_RE = /^[^@ ]+@[^@ ]+[.][^@ ]+$/; // same as chk_user_email
const PHONE_RE = /^[+]?[0-9 ().-]{7,20}$/; // same as chk_user_phone_format

// POST /api/auth/signup  { firstName, lastName, email, password, phones?: string[] }
router.post('/signup', async (req, res) => {
  const firstName = text(req.body.firstName);
  const lastName = text(req.body.lastName);
  const email = text(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const phones = (Array.isArray(req.body.phones) ? req.body.phones : []).map(text).filter(Boolean);

  if (!firstName || !lastName) return res.status(400).json({ error: 'First and last name are required' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Enter a valid email address' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  const badPhone = phones.find((p) => !PHONE_RE.test(p));
  if (badPhone) return res.status(400).json({ error: `"${badPhone}" is not a valid phone number` });

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.execute(
      'INSERT INTO `User` (password_hash, email, first_name, last_name) VALUES (?, ?, ?, ?)',
      [passwordHash, email, firstName, lastName]
    );
    const userId = result.insertId;
    for (const phone of new Set(phones)) {
      await conn.execute('INSERT INTO User_Phone (user_id, phone_number) VALUES (?, ?)', [userId, phone]);
    }
    await conn.commit();

    res.status(201).json({
      user: { user_id: userId, email, first_name: firstName, last_name: lastName },
      token: signToken(userId),
    });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'An account with that email already exists' });
    if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') return res.status(400).json({ error: 'Some fields are invalid' });
    console.error(err);
    res.status(500).json({ error: 'Could not create account' });
  } finally {
    conn.release();
  }
});

// POST /api/auth/login  { email, password }
router.post('/login', async (req, res) => {
  const email = text(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

  try {
    const [rows] = await pool.execute(
      'SELECT user_id, password_hash, first_name, last_name FROM `User` WHERE email = ?',
      [email]
    );
    const user = rows[0];
    // Same message whether the email or the password is wrong
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Incorrect email or password' });
    }

    res.json({
      user: { user_id: user.user_id, email, first_name: user.first_name, last_name: user.last_name },
      token: signToken(user.user_id),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not log in' });
  }
});

export default router;
