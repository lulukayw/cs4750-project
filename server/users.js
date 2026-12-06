import express from 'express';
import pool from './db.js';
import bcrypt from 'bcryptjs';
import { text } from './validate.js';

const router = express.Router();

const EMAIL_RE = /^[^@ ]+@[^@ ]+[.][^@ ]+$/;
const PHONE_RE = /^[+]?[0-9 ().-]{7,20}$/;

const BCRYPT_ROUNDS = 10;

// Users may only touch their own account
router.param('id', (req, res, next, id) => {
    if (Number(id) !== req.userId) return res.status(403).json({ error: 'Forbidden' });
    next();
});

// GET /api/users/:id/phones
router.get('/:id/phones', async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid id.' });

    try {
        const [rows] = await pool.execute(
            'SELECT phone_number FROM User_Phone WHERE user_id = ?',
            [id]
        );

        const phones = rows.map(row => row.phone_number);
        res.json({ phones });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// POST /api/users/:id/phones  { phone }
router.post('/:id/phones', async (req, res) => {
    const id = Number(req.params.id);
    const num = text(req.body.phone);

    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid id.' });

    if (!num) return res.status(400).json({ error: 'Phone number required.' });

    if (!PHONE_RE.test(num)) return res.status(400).json({ error: 'Enter a valid phone number' });

    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        const [result] = await conn.execute(
            'INSERT INTO User_Phone (user_id, phone_number) VALUES (?, ?);',
            [id, num]
        );

        await conn.commit();

        res.status(201).json({ phone: num });
    } catch (err) {
        await conn.rollback();
        if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Phone number already added' });
        if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') return res.status(400).json({ error: 'Some fields are invalid' });
        console.error(err);
        res.status(500).json({ error: 'Could not add phone' });
    } finally {
        conn.release();
    }
});

// DELETE /api/users/:id/phones/:phone
router.delete('/:id/phones/:phone', async (req, res) => {
    const id = Number(req.params.id);
    const phone = (req.params.phone ?? '').trim();
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid id.' });
    if (!phone) return res.status(400).json({ error: 'Phone number required.' });

    try {
        const [result] = await pool.execute(
            'DELETE FROM User_Phone WHERE user_id = ? AND phone_number = ?',
            [id, phone]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Phone not found for this user' });
        }

        res.json({ message: 'Phone deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// PATCH /api/users/:id  { email, firstName, lastName }  -> { user }
router.patch('/:id', async (req, res) => {
    const id = Number(req.params.id);
    const firstName = text(req.body.firstName);
    const lastName = text(req.body.lastName);
    const email = text(req.body.email).toLowerCase();
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid id.' });
    if (!email || !firstName || !lastName) {
        return res.status(400).json({ error: 'Email, first name, and last name are required' });
    }

    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Enter a valid email address' });

    try {
        const [result] = await pool.execute(
            'UPDATE `User` SET email = ?, first_name = ?, last_name = ? WHERE user_id = ?',
            [email, firstName, lastName, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json({ user: { user_id: id, email, first_name: firstName, last_name: lastName } });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Email is already in use' });
        }
        if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') return res.status(400).json({ error: 'Some fields are invalid' });
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// PUT /api/users/:id/password  { currentPassword, newPassword }
router.put('/:id/password', async (req, res) => {
    const id = Number(req.params.id);
    const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid id.' });
    if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Current and new password required' });
    if (newPassword.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

    try {
        const [rows] = await pool.execute(
            'SELECT password_hash FROM `User` WHERE user_id = ?',
            [id]
        );

        if (rows.length === 0) return res.status(404).json({ error: 'User not found' });

        const dbHash = rows[0].password_hash;

        if (!dbHash || !(await bcrypt.compare(currentPassword, dbHash))) {
            return res.status(403).json({ error: 'Incorrect password' });
        }

        const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

        const [result] = await pool.execute(
            'UPDATE `User` SET password_hash=? WHERE user_id = ?',
            [passwordHash, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json({ message: 'Password updated' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Could not update password' });
    }
});

// DELETE /api/users/:id
router.delete('/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid id.' });
    try {
        const [result] = await pool.execute(
            'DELETE FROM `User` WHERE user_id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json({ message: 'User deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});


export default router;
