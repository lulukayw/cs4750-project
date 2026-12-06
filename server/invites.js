import express from 'express';
import pool from './db.js';

const router = express.Router();

// GET /api/invites  -> pending invites for the authenticated user's email, with group name and inviter name
router.get('/', async (req, res) => {
    try {
        const [users] = await pool.execute('SELECT email FROM `User` WHERE user_id = ?', [req.userId]);
        if (users.length === 0) return res.status(404).json({ error: 'User not found' });
        const email = users[0].email;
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

// POST /api/invites/:id/accept  (marks accepted + adds User_Group row)
router.post('/:id/accept', async (req, res) => {
    const id = Number(req.params.id);
    const userId = req.userId;

    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid invite id' });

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
            return res.status(403).json({ error: 'Not authorized' });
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
        console.error(err);
        res.status(500).json({ error: 'Could not accept invite' });
    } finally {
        conn.release();
    }
});

// POST /api/invites/:id/cancel  (used both to decline an invite and to cancel one you sent)
router.post('/:id/cancel', async (req, res) => {
    const id = Number(req.params.id);
    const user_id = req.userId;

    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid invite id' });

    try {
        const [rows] = await pool.execute(
            'SELECT `User`.user_id AS invitee_id, EXISTS (SELECT 1 FROM User_Group WHERE User_Group.group_id = Invite.group_id AND User_Group.user_id = ?) AS is_member FROM Invite LEFT JOIN `User` ON Invite.invitee = `User`.email WHERE Invite.invite_id = ? AND has_accepted = FALSE AND is_cancelled = FALSE',
            [user_id, id]
        );

        if (rows.length === 0) return res.status(404).json({ error: 'Invite not found' });
        if (rows[0].invitee_id !== user_id && !rows[0].is_member) return res.status(403).json({ error: 'Not authorized' });

        const [result] = await pool.execute(
            'UPDATE Invite SET is_cancelled = TRUE WHERE invite_id = ? AND has_accepted = FALSE AND is_cancelled = FALSE',
            [id]
        );
        if (result.affectedRows === 0) return res.status(409).json({ error: 'Invite is no longer pending' });

        res.json({ message: 'Invite canceled' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

export default router;