import express from 'express';
import pool from './db.js';
import { text } from './validate.js';

const router = express.Router();

async function isLabelMember(labelId, userId) {
    const [rows] = await pool.execute('SELECT 1 FROM Label JOIN User_Group ON User_Group.group_id = Label.group_id WHERE Label.label_id = ? AND User_Group.user_id = ?', [labelId, userId]);
    return rows.length > 0;
}

// PATCH /api/labels/:id  { name, color }  -> { label }   (409 on a duplicate name)
router.patch('/:id', async (req, res) => {
    const id = Number(req.params.id);
    const name = text(req.body.name);
    const color = text(req.body.color);

    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid label id' });
    if (!color || !name || color.length !== 7) return res.status(400).json({ error: 'Invalid color or name' });

    try {
        if (!(await isLabelMember(id, req.userId))) return res.status(403).json({ error: 'Forbidden' });
        const [result] = await pool.execute(
            'UPDATE Label SET name = ?, color = ? WHERE label_id = ?',
            [name, color, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Label not found' });
        }

        res.json({ label: { name: name, color: color } });
    } catch (err) {
        console.log(err);
        if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'A label with this name already exists' });
        res.status(500).json({ error: 'Database error' });
    }
});

// DELETE /api/labels/:id   (Task_Label rows go with it via ON DELETE CASCADE)
router.delete('/:id', async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid label id' });

    try {
        if (!(await isLabelMember(id, req.userId))) return res.status(403).json({ error: 'Forbidden' });
        const [result] = await pool.execute(
            'DELETE FROM Label WHERE label_id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Label not found' });
        }

        res.json({ message: 'Label deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
})

export default router;