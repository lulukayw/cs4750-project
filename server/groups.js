import express from 'express'
import pool from './db.js'
import { text } from './validate.js';

const router = express.Router()

const isMember = async (conn, groupId, userId) => {
    const [rows] = await conn.execute('SELECT 1 FROM User_Group WHERE group_id = ? AND user_id = ?;', [groupId, userId]);
    return rows.length > 0;
}

router.get('/', async (req, res) => {
    const userId = req.userId;
    const conn = await pool.getConnection();
    try {
        const [result] = await conn.execute('SELECT `Group`.name, `Group`.group_id FROM User_Group JOIN `Group` ON User_Group.group_id = `Group`.group_id WHERE User_Group.user_id = ?;', [userId]);

        return res.status(200).json({ groups: result });
    } catch (err) {
        if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
            return res.status(400).json({
                error: 'Some fields are invalid'
            });
        }
        console.error(err);
        return res.status(500).json({ error: 'Internal server error' });
    } finally {
        await conn.release();
    }
})

router.get('/:groupId', async (req, res) => {
    const groupId = req.params.groupId
    if (!groupId) {
        return res.status(404).json({ error: 'No groupId supplied in parameters' });
    }
    const conn = await pool.getConnection();
    try {
        if (!(await isMember(conn, groupId, req.userId))) {
            return res.status(403).json({error: 'Forbidden'});
        }
        const body = {};
        const [group] = await conn.execute('SELECT * FROM `Group` WHERE `Group`.group_id = ?;', [groupId]);
        if (group.length != 1) {
            return res.status(404).json({ error: 'Could not find group for group id' })
        }
        body.group = group[0];

        const [members] = await conn.execute('SELECT `User`.user_id, `User`.first_name, `User`.last_name, `User`.email FROM User_Group JOIN `User` ON User_Group.user_id = `User`.user_id WHERE User_Group.group_id = ?;', [groupId]);
        body.members = members;

        const [tasks] = await conn.execute('SELECT * FROM Task WHERE Task.group_id = ?;', [groupId]);
        body.tasks = await Promise.all(tasks.map(async (task) => {
            const [assignees] = await conn.execute('SELECT User_Task.user_id FROM User_Task WHERE User_Task.task_id = ?;', [task.task_id]);
            const [labels] = await conn.execute('SELECT Label.label_id, Label.name, Label.color FROM Task_Label JOIN Label ON Task_Label.label_id = Label.label_id WHERE Task_Label.task_id = ?;', [task.task_id]);
            const [cycles] = await conn.execute('SELECT Cycle.cycle_id, Cycle.frequency, Cycle.current_position FROM Cycle JOIN Task_Cycle ON Cycle.cycle_id = Task_Cycle.cycle_id WHERE Task_Cycle.task_id = ?;', [task.task_id]);
            let cycle = null;
            if (cycles[0]) {
                const [rotation] = await conn.execute('SELECT user_id FROM User_Cycle WHERE cycle_id = ? ORDER BY user_position ASC;', [cycles[0].cycle_id]);
                cycle = { ...cycles[0], rotation: rotation.map(r => r.user_id) };
            }
            return { ...task, assignees: assignees.map(a => a.user_id), labels, cycle }
        }));

        const [invites] = await conn.execute('SELECT * FROM Invite WHERE Invite.group_id = ? AND Invite.has_accepted = FALSE AND Invite.is_cancelled = FALSE;', [groupId]);
        body.invites = invites;

        return res.status(200).json(body);
    } catch (err) {
        console.log(err)
        return res.status(500).json({ error: 'Internal server error' });
    } finally {
        await conn.release();
    }
})

router.post('/', async (req, res) => {
    const name = text(req.body.name);
    const createdBy = req.userId;
    if (!name) {
        return res.status(400).json({error: 'Invalid parameters'});
    }
    const conn = await pool.getConnection();

    try {
        await conn.beginTransaction();
        const [result] = await conn.execute('INSERT INTO `Group` (name, created_by) VALUES (?, ?);', [name, createdBy]);

        await conn.commit();
        return res.status(201).json({ group_id: result.insertId });
    } catch (err) {
        await conn.rollback();
        console.log(err);
        return res.status(500).json({ error: 'Internal server error' });
    } finally {
        await conn.release()
    }
})

router.patch('/:groupId', async (req, res) => {
    const name = text(req.body.name);
    const { groupId } = req.params;
    if (!name || !groupId) {
        return res.status(400).json({ error: 'Invalid parameters' });
    }
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        if (!(await isMember(conn, groupId, req.userId))) {
            await conn.rollback();
            return res.status(403).json({error: 'Forbidden'});
        }
        const [result] = await conn.execute('UPDATE `Group` SET name=? WHERE `Group`.group_id = ?;', [name, groupId]);
        if (result.affectedRows == 0) {
            await conn.rollback();
            return res.status(404).json({ error: 'Could not find group' })
        }
        await conn.commit()
        return res.status(200).json(result);
    } catch (err) {
        await conn.rollback();
        console.log(err);
        return res.status(500).json({ error: 'Internal server error' });
    } finally {
        await conn.release();
    }
})

router.delete('/:groupId', async (req, res) => {
    const { groupId } = req.params;
    const userId = req.userId;
    if (!groupId) {
        return res.status(404).json({error: 'No groupId included in params'});
    }
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        const [createdBy] = await conn.execute('SELECT created_by FROM `Group` WHERE `Group`.group_id = ?;', [groupId]);
        if (createdBy.length != 1 || createdBy[0].created_by !== Number(userId)) {
            await conn.rollback();
            return res.status(403).json({error: 'Forbidden'});
        }
        const [result] = await conn.execute('DELETE FROM `Group` WHERE group_id = ?;', [groupId]);
        if (result.affectedRows == 0) {
            await conn.rollback();
            return res.status(404).json({ error: 'Not found' })
        }
        await conn.commit();
        return res.status(200).json({ ok: true });
    } catch (err) {
        await conn.rollback();
        console.log(err);
        return res.status(500).json({ error: 'Internal server error' });
    } finally {
        await conn.release();
    }
})

router.delete('/:groupId/members/:userId', async (req, res) => {
    const {groupId, userId} = req.params;
    if (Number(userId) !== Number(req.userId)) {
        return res.status(403).json({error: 'Forbidden'});
    }
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        const [resGroup] = await conn.execute('DELETE FROM User_Group WHERE user_id = ? AND group_id = ?;', [userId, groupId]);
        if (resGroup.affectedRows == 0) {
            await conn.rollback();
            return res.status(404).json({ error: 'Not found' })
        }
        const [resTask] = await conn.execute(`DELETE FROM User_Task WHERE user_id = ? and task_id IN (
            SELECT task_id FROM Task WHERE group_id = ?
        );`, [userId, groupId]);
        await conn.execute(`DELETE FROM User_Cycle WHERE user_id = ? AND cycle_id IN (
            SELECT Task_Cycle.cycle_id FROM Task_Cycle JOIN Task ON Task.task_id = Task_Cycle.task_id WHERE Task.group_id = ?
        );`, [userId, groupId]);
        await conn.commit();
        return res.status(200).json({ ok: true })
    } catch (err) {
        await conn.rollback();
        console.log(err);
        return res.status(500).json({ error: 'Internal server error' });
    } finally {
        await conn.release();
    }
})

router.post('/:groupId/invites', async (req, res) => {
    const { groupId } = req.params;
    const invitee = text(req.body.invitee).toLowerCase();
    const invitedBy = req.userId;
    if (!invitee || !groupId) {
        return res.status(400).json({error: 'Invalid parameters'});
    }
    const conn = await pool.getConnection();

    try {
        await conn.beginTransaction();
        if (!(await isMember(conn, groupId, invitedBy))) {
            await conn.rollback();
            return res.status(403).json({error: 'Forbidden'});
        }
        const [existing] = await conn.execute(
            'SELECT 1 FROM User_Group JOIN `User` ON `User`.user_id = User_Group.user_id WHERE User_Group.group_id = ? AND `User`.email = ? UNION SELECT 1 FROM Invite WHERE group_id = ? AND invitee = ? AND has_accepted = FALSE AND is_cancelled = FALSE;',
            [groupId, invitee, groupId, invitee]
        );
        if (existing.length > 0) {
            await conn.rollback();
            return res.status(409).json({ error: 'That person is already a member or has a pending invite' });
        }
        const [result] = await conn.execute('INSERT INTO Invite (invitee, invited_by, group_id) VALUES (?, ?, ?);', [invitee, invitedBy, groupId]);
        await conn.commit();
        return res.status(201).json({invite_id: result.insertId});
    } catch (err) {
        await conn.rollback();
        if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
            return res.status(400).json({error: 'Enter a valid email address'});
        }
        console.log(err);
        return res.status(500).json({error: 'Internal server error'});
    } finally {
        await conn.release();
    }
})

// GET /api/groups/:id/labels  -> { labels: [{ label_id, name, color, group_id }] }
router.get('/:id/labels', async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid group id' });

    try {
        const [member] = await pool.execute(
            'SELECT 1 FROM User_Group WHERE group_id = ? AND user_id = ?',
            [id, req.userId]
        );
        if (member.length === 0) return res.status(403).json({ error: 'Forbidden' });

        const [rows] = await pool.execute(
            'SELECT label_id, name, color, group_id FROM Label WHERE group_id = ? ORDER BY name',
            [id]
        );

        res.json({ labels: rows });
    } catch (err) {
        console.log(err);
        return res.status(500).json({ error: 'Database error' });
    }
});

// POST /api/groups/:id/labels  { name, color }  -> { label }   (409 if the group already has that name)
router.post('/:id/labels', async (req, res) => {
    const id = Number(req.params.id);
    const name = text(req.body.name);
    const color = text(req.body.color);

    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid group id' });
    if (!color || !name || color.length !== 7) return res.status(400).json({ error: 'Invalid color or name' });

    try {
        const [check] = await pool.execute(
            'SELECT 1 FROM User_Group WHERE group_id = ? AND user_id = ?',
            [id, req.userId]
        );

        if (check.length === 0) return res.status(403).json({ error: 'Forbidden' });

        const [result] = await pool.execute(
            'INSERT INTO Label (name, color, group_id) VALUES (?, ?, ?);',
            [name, color, id]
        );

        res.json({ label: { label_id: result.insertId, name, color, group_id: id } });
    } catch (err) {
        console.log(err);
        if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'A label with this name already exists' });
        return res.status(500).json({ error: 'Database error' });
    }
});

router.get('/:id/members', async (req, res) => {
    const userId = req.userId;
    const groupId = Number(req.params.id);
    if (!Number.isInteger(groupId) || groupId < 1) {
        return res.status(400).json({error: 'Invalid group id'})
    }

    const conn = await pool.getConnection();

    try {
        if (!(await isMember(conn, groupId, userId))) {
            return res.status(403).json({error: 'Forbidden'})
        }

        const [members] = await conn.execute('SELECT `User`.user_id, `User`.first_name, `User`.last_name, `User`.email FROM User_Group NATURAL JOIN `User` WHERE group_id = ?;', [groupId]);

        return res.status(200).json({members: members})
    } catch (err) {
        console.log(err);
        return res.status(500).json({error: 'Internal server error'})
    } finally {
        await conn.release();
    }
})

export default router;