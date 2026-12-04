import express from 'express';
import pool from './db.js';
import { use } from 'react';

const router = express.Router();

// GET /api/invites?email=  -> pending invites for this email, with group name and inviter name
router.get('/', async (req, res) => {
    const email = (req.query.email ?? '').trim().toLowerCase();

    if (!email) return res.status(400).json({ error: 'Email is required' });

    try {
        const [rows] = await pool.execute(
            'SELECT * FROM (Invite JOIN `Group` ON Invite.group_id=`Group`.group_id) LEFT JOIN `User` ON Invite.invited_by=`User`.user_id WHERE invitee = ? AND has_accepted=FALSE AND is_cancelled=FALSE ORDER BY Invite.invited_at DESC',
            [email]
        );

        const invites = rows
            .map((row) => ({
                invite_id: row.invite_id,
                group_id: row.group_id,
                group_name: row.name,
                inviter_name: (row.user_id ? row.first_name + ' ' + row.last_name : null),
                invited_at: row.invited_at,
            }));

        res.json({ invites });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// POST /api/invites/:id/accept  { userId }  (marks accepted + adds User_Group row)
router.post('/:id/accept', async (req, res) => {
    const id = Number(req.params.id);
    const userId = Number(req.body.userId);

    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid invite id' });
    if (!Number.isInteger(userId) || userId < 1) return res.status(400).json({ error: 'Invalid user id' });

    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [rows] = await conn.execute(
            'SELECT user_id, group_id FROM `User` JOIN Invite ON User.email = Invite.invitee WHERE invite_id = ?',
            [id]
        );

        if (rows.length === 0) {
            await conn.rollback();
            return res.status(404).json({ error: 'Invite not found' });
        };

        if (rows[0].user_id !== userId) {
            await conn.rollback();
            return res.status(400).json({ error: 'Id mismatch' });
        }

        const [result1] = await conn.execute(
            'UPDATE Invite SET has_accepted = TRUE, accepted_at = NOW() WHERE invite_id = ? AND has_accepted = FALSE AND is_cancelled = FALSE',
            [id]
        );

        if (result1.affectedRows === 0) {
            await conn.rollback();
            return res.status(404).json({ error: 'Pending invite not found' });
        }

        const [result2] = await conn.execute(
            'INSERT INTO User_Group (user_id, group_id) VALUES (?, ?)',
            [userId, rows[0].group_id]
        );

        await conn.commit();

        res.json({ message: 'Invite accepted' });
    } catch (err) {
        await conn.rollback();
        if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'User already in group' });
        res.status(500).json({ error: 'Could not accept invite' });
    } finally {
        conn.release();
    }
});

// POST /api/invites/:id/cancel { userId }  (used both to decline an invite and to cancel one you sent)
router.post('/:id/cancel', async (req, res) => {
    const id = Number(req.params.id);
    const user_id = Number(req.body.user_id);

    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid invite id' });
    if (!Number.isInteger(user_id) || user_id < 1) return res.status(400).json({ error: 'Invalid user id' });

    try {
        const [rows] = await pool.execute(
            'SELECT user_id, invited_by FROM Invite LEFT JOIN `User` ON Invite.invitee = `User`.email WHERE Invite.invite_id = ? AND has_accepted = FALSE AND is_cancelled = FALSE',
            [id]
        );

        if (rows.length === 0) return res.status(404).json({ error: 'Invite not found' });
        if (rows[0].user_id !== user_id && rows[0].invited_by !== user_id) return res.status(403).json({ error: 'Not authorized' });

        const [result] = await pool.execute(
            'UPDATE Invite SET is_cancelled = TRUE WHERE invite_id = ?',
            [id]
        );

        res.json({ message: 'Invite canceled' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

export default router;