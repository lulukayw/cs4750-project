import express from 'express';
import pool from './db.js';

const router = express.Router();

const isId = (v) => Number.isInteger(Number(v)) && Number(v) >= 1;
const FREQUENCIES = ['daily', 'weekly', 'biweekly', 'monthly'];
const INTERVALS = { daily: 'INTERVAL 1 DAY', weekly: 'INTERVAL 7 DAY', biweekly: 'INTERVAL 14 DAY', monthly: 'INTERVAL 1 MONTH', };

// Call inside a transaction, after the task or its Task_Cycle row is deleted
async function deleteCycleIfUnused(conn, cycleId) {
    const [usage] = await conn.execute('SELECT COUNT(*) AS count FROM Task_Cycle WHERE cycle_id = ?;', [cycleId]);
    if (usage[0].count === 0) {
        await conn.execute('DELETE FROM Cycle WHERE cycle_id = ?;', [cycleId]);
    }
}

// GET /api/tasks?userId=  -> every task in the user's groups, with group_name and assignees (user ids)
/*
export async function listMyTasks(user) {
  return (await api(`/tasks?userId=${user.user_id}`)).tasks;
}
*/
router.get('/', async (req, res) => {
    const userId = req.userId;

    try {
        const [tasks] = await pool.execute(
            'SELECT task_id, Task.name, description, Task.group_id, due_date, is_complete, `Group`.name AS group_name FROM Task JOIN `Group` ON Task.group_id = `Group`.group_id JOIN User_Group ON `Group`.group_id = User_Group.group_id WHERE user_id = ?;',
            [userId]
        );

        // for each task
        for (let i = 0; i < tasks.length; i++) {
            // get assignees
            const [assignees] = await pool.execute(
                'SELECT user_id FROM User_Task WHERE task_id = ?;',
                [tasks[i].task_id]
            );
            // get labels
            const [labels] = await pool.execute(
                'SELECT label_id, name, color FROM Task_Label NATURAL JOIN Label WHERE task_id = ?;',
                [tasks[i].task_id]
            );
            // get cycle
            const [cycleRows] = await pool.execute(
                'SELECT cycle_id, frequency, current_position FROM Cycle NATURAL JOIN Task_Cycle WHERE task_id = ?;',
                [tasks[i].task_id]
            );
            const cycle = cycleRows[0] ?? null;

            // get rotations
            if (cycle) {
                const [rotation] = await pool.execute(
                    'SELECT user_id FROM User_Cycle WHERE cycle_id = ? ORDER BY user_position;',
                    [cycle.cycle_id]
                );
                cycle.rotation = rotation.map(r => r.user_id);
            }

            tasks[i].assignees = assignees.map(a => a.user_id);
            tasks[i].labels = labels;
            tasks[i].cycle = cycle;
        }

        res.json({ tasks });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/*
// POST /api/tasks  { name, description, groupId, dueDate, assignees, labelIds, repeat }  -> { task_id }
export async function createTask(fields) {
  return api('/tasks', { method: 'POST', body: fields });
}
*/
router.post('/', async (req, res) => {
    const userId = req.userId;
    const name = String(req.body.name ?? '').trim();
    const description = String(req.body.description ?? '').trim() || null;
    const groupId = Number(req.body.groupId);
    const dueDate = req.body.dueDate ? String(req.body.dueDate).trim() : null;
    const assignees = req.body.assignees ?? [];
    const labelIds = req.body.labelIds ?? [];
    const repeat = req.body.repeat ?? null;

    if (!name) return res.status(400).json({ error: 'Task name is required' });
    if (!Number.isInteger(groupId) || groupId < 1) return res.status(400).json({ error: 'Invalid group id' });
    if (dueDate !== null && Number.isNaN(Date.parse(dueDate))) return res.status(400).json({ error: 'Invalid due date' });
    if (!Array.isArray(assignees) || !assignees.every(isId)) return res.status(400).json({ error: 'Assignees must be an array of valid user ids' });
    if (!Array.isArray(labelIds) || !labelIds.every(isId)) return res.status(400).json({ error: 'Label ids must be an array of valid label ids' });

    const parsedLabelIds = labelIds.map(l => Number(l));

    let parsedRepeat = null;

    if (repeat !== null) {
        if (typeof repeat !== 'object') return res.status(400).json({ error: 'Invalid repeat settings' });
        const frequency = String(repeat.frequency ?? '').trim();
        if (!FREQUENCIES.includes(frequency)) return res.status(400).json({ error: 'Frequency must be daily, weekly, biweekly, or monthly' });
        const rotation = repeat.rotation ?? [];

        if (!Array.isArray(rotation) || rotation.length === 0 || !rotation.every(isId)) return res.status(400).json({ error: 'Repeat rotation must be an array of valid user ids' });
        if (!dueDate) return res.status(400).json({ error: 'A repeating task needs a due date' });

        const rotationIds = rotation.map(r => Number(r));
        if (new Set(rotationIds).size !== rotationIds.length) return res.status(400).json({ error: 'Each person can appear only once in the rotation' });

        parsedRepeat = {
            frequency,
            rotationIds,
        };
    }

    // A repeating task goes to whoever is first in the rotation, so the client's assignees are ignored
    const assigneeIds = parsedRepeat ? [parsedRepeat.rotationIds[0]] : assignees.map(a => Number(a));

    const conn = await pool.getConnection();
    try {
        // Creator and everyone assigned must be in the group
        const [memberRows] = await conn.execute('SELECT user_id FROM User_Group WHERE group_id = ?;', [groupId]);
        const members = new Set(memberRows.map(r => r.user_id));
        if (!members.has(userId)) return res.status(403).json({ error: 'You are not a member of this group' });

        const people = parsedRepeat ? parsedRepeat.rotationIds : assigneeIds;
        if (!people.every(id => members.has(id))) return res.status(400).json({ error: 'Everyone assigned must be a member of the group' });

        const [labelRows] = await conn.execute('SELECT label_id FROM Label WHERE group_id = ?;', [groupId]);
        const groupLabels = new Set(labelRows.map(l => l.label_id));
        if (!parsedLabelIds.every(id => groupLabels.has(id))) return res.status(400).json({ error: 'Label does not belong to this group' });

        await conn.beginTransaction();

        const [rows1] = await conn.execute(
            'INSERT INTO Task (name, description, group_id, due_date) VALUES (?, ?, ?, ?);',
            [name, description, groupId, dueDate]
        );

        const taskId = rows1.insertId;

        for (const id of assigneeIds) {
            await conn.execute(
                'INSERT INTO User_Task (user_id, task_id) VALUES (?, ?);',
                [id, taskId]
            );
        }

        for (const id of parsedLabelIds) {
            await conn.execute(
                'INSERT INTO Task_Label (task_id, label_id) VALUES (?, ?);',
                [taskId, id]
            );
        }

        if (parsedRepeat) {
            const [rows4] = await conn.execute(
                'INSERT INTO Cycle (frequency, current_position) VALUES (?, ?);',
                [parsedRepeat.frequency, 0]
            );

            const cycleId = rows4.insertId;

            await conn.execute(
                'INSERT INTO Task_Cycle (task_id, cycle_id) VALUES (?, ?);',
                [taskId, cycleId]
            );

            // user_position follows the order of the rotation array
            for (let i = 0; i < parsedRepeat.rotationIds.length; i++) {
                await conn.execute(
                    'INSERT INTO User_Cycle (user_id, cycle_id, user_position) VALUES (?, ?, ?);',
                    [parsedRepeat.rotationIds[i], cycleId, i]
                );
            }
        }

        await conn.commit();
        res.status(201).json({ task_id: taskId });
    } catch (err) {
        await conn.rollback();
        if (err.code === 'ER_SIGNAL_EXCEPTION') return res.status(400).json({ error: err.sqlMessage });
        if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ error: 'Referenced group, user, or label does not exist' });
        if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Duplicate task entry' });
        if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED' || err.code === 'ER_DATA_TOO_LONG' || err.code === 'ER_TRUNCATED_WRONG_VALUE') return res.status(400).json({ error: 'Some fields are invalid' });
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        conn.release();
    }
});

// PATCH /api/tasks/:id  { is_complete }
/*
export async function setTaskComplete(taskId, isComplete) {
  return api(`/tasks/${taskId}`, { method: 'PATCH', body: { is_complete: isComplete } });
}
*/
router.patch('/:id', async (req, res) => {
    const userId = req.userId;
    const id = Number(req.params.id);
    const complete = req.body.is_complete;

    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid task id' });
    if (typeof complete !== 'boolean') return res.status(400).json({ error: 'is_complete must be either true or false' });

    try {
        const [group] = await pool.execute('SELECT group_id FROM Task WHERE task_id = ?;', [id]);

        if (group.length === 0) return res.status(400).json({ error: 'Invalid task id' });

        const groupId = group[0].group_id;

        const [memberRows] = await pool.execute('SELECT user_id FROM User_Group WHERE group_id = ?;', [groupId]);
        const members = new Set(memberRows.map(r => r.user_id));

        if (!members.has(userId)) return res.status(403).json({ error: 'You are not a member of this group' });

        if (complete) {
            const [cycles] = await pool.execute('SELECT 1 FROM Task_Cycle WHERE task_id = ?;', [id]);
            if (cycles.length > 0) return res.status(400).json({ error: 'A repeating task moves to the next person instead' });
        }

        await pool.execute(
            'UPDATE Task SET is_complete = ? WHERE task_id = ?;',
            [complete, id]
        );

        res.json({ message: 'Update successful' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// PUT /api/tasks/:id  { name, description, dueDate, assignees }
router.put('/:id', async (req, res) => {
    const userId = req.userId;
    const taskId = Number(req.params.id);
    const name = String(req.body.name ?? '').trim();
    const description = String(req.body.description ?? '').trim() || null;
    const dueDate = req.body.dueDate ? String(req.body.dueDate).trim() : null;
    const assignees = req.body.assignees;

    if (!isId(taskId)) return res.status(400).json({ error: 'Invalid task id' });
    if (!name) return res.status(400).json({ error: 'Task name is required' });
    if (!Array.isArray(assignees) || !assignees.every(isId)) return res.status(400).json({ error: 'Invalid assignees' });
    const conn = await pool.getConnection();
    try {
        const [rows] = await conn.execute(
            'SELECT Task_Cycle.cycle_id FROM Task JOIN User_Group ON User_Group.group_id = Task.group_id LEFT JOIN Task_Cycle ON Task_Cycle.task_id = Task.task_id WHERE Task.task_id = ? AND User_Group.user_id = ?;',
            [taskId, req.userId]
        );
        if (rows.length === 0) return res.status(404).json({ error: 'Task not found' });

        const repeats = rows[0].cycle_id !== null;
        if (repeats && !dueDate) return res.status(400).json({ error: 'A repeating task needs a due date' });

        await conn.beginTransaction();

        await conn.execute(
            'UPDATE Task SET name = ?, description = ?, due_date = ? WHERE task_id = ?;',
            [name, description, dueDate, taskId]
        );

        if (!repeats) {
            await conn.execute('DELETE FROM User_Task WHERE task_id = ?;', [taskId]);
            for (const id of new Set(assignees.map(Number))) {
                await conn.execute('INSERT INTO User_Task (user_id, task_id) VALUES (?, ?);', [id, taskId]);
            }
        }

        await conn.commit();
        res.json({ message: 'Update successful' });
    } catch (err) {
        await conn.rollback();
        if (err.code === 'ER_SIGNAL_EXCEPTION') return res.status(400).json({ error: err.sqlMessage });
        if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED' || err.code === 'ER_DATA_TOO_LONG' || err.code === 'ER_TRUNCATED_WRONG_VALUE') return res.status(400).json({ error: 'Some fields are invalid' });
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        conn.release();
    }
});

// PUT /api/tasks/:id/labels  { labelIds }   Replaces the task's labels with exactly this set.
// Every label must belong to the task's group (400 otherwise).
/*
export async function setTaskLabels(taskId, labelIds) {
  return api(`/tasks/${taskId}/labels`, { method: 'PUT', body: { labelIds } });
}
*/
router.put('/:id/labels', async (req, res) => {
    const userId = req.userId;
    const taskId = Number(req.params.id);
    const labelIds = req.body.labelIds ?? [];

    if (!Number.isInteger(taskId) || taskId < 1) return res.status(400).json({ error: 'Invalid task id' });
    if (!Array.isArray(labelIds) || !labelIds.every(isId)) return res.status(400).json({ error: 'Label ids must be an array of valid label ids' });

    const processedLabels = [...new Set(labelIds.map(l => Number(l)))];

    const conn = await pool.getConnection();
    try {
        const [taskRows] = await conn.execute('SELECT group_id FROM Task WHERE task_id = ?;', [taskId]);
        if (taskRows.length === 0) return res.status(404).json({ error: 'Task not found' });

        const groupId = taskRows[0].group_id;

        const [memberRows] = await conn.execute('SELECT user_id FROM User_Group WHERE group_id = ?;', [groupId]);
        const members = new Set(memberRows.map(r => r.user_id));

        if (!members.has(userId)) return res.status(403).json({ error: 'You are not a member of this group' });

        const [labelRows] = await conn.execute('SELECT label_id FROM Label WHERE group_id = ?', [groupId]);
        const labels = new Set(labelRows.map(l => l.label_id));

        if (!processedLabels.every(label => labels.has(label))) {
            return res.status(400).json({ error: 'Label does not belong to this group' });
        }

        await conn.beginTransaction();

        await conn.execute(
            'DELETE FROM Task_Label WHERE task_id = ?',
            [taskId]
        );

        for (let i = 0; i < processedLabels.length; i++) {
            await conn.execute(
                'INSERT INTO Task_Label (task_id, label_id) VALUES (?, ?);',
                [taskId, processedLabels[i]]
            );
        }

        await conn.commit();
        res.json({ message: 'Update successful' });
    } catch (err) {
        await conn.rollback();
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        conn.release();
    }
});

// PUT /api/tasks/:id/cycle  { frequency, rotation: [user_id, ...] }
// Makes the task recurring, or changes how it recurs. Rebuilds the cycle's User_Cycle rows from
// `rotation`, keeps current_position in range, and reassigns User_Task to whoever is up now.
// Every user in rotation must be a member of the task's group.
/*
export async function setTaskRepeat(taskId, { frequency, rotation }) {
  return api(`/tasks/${taskId}/cycle`, { method: 'PUT', body: { frequency, rotation } });
}
*/
router.put('/:id/cycle', async (req, res) => {
    const userId = req.userId;
    const taskId = Number(req.params.id);
    const frequency = String(req.body.frequency ?? '').trim();
    const rotation = req.body.rotation ?? [];

    if (!Number.isInteger(taskId) || taskId < 1) return res.status(400).json({ error: 'Invalid task id' });
    if (!FREQUENCIES.includes(frequency)) return res.status(400).json({ error: 'Frequency must be daily, weekly, biweekly, or monthly' });
    if (!Array.isArray(rotation) || rotation.length === 0 || !rotation.every(isId)) return res.status(400).json({ error: 'Rotation must be an array of valid user ids' });

    const rotationIds = rotation.map(r => Number(r));
    if (new Set(rotationIds).size !== rotationIds.length) return res.status(400).json({ error: 'Each person can appear only once in the rotation' });

    const conn = await pool.getConnection();
    try {
        const [taskRows] = await conn.execute('SELECT group_id, due_date FROM Task WHERE task_id = ?;', [taskId]);
        if (taskRows.length === 0) return res.status(404).json({ error: 'Task not found' });

        const groupId = taskRows[0].group_id;
        if (!taskRows[0].due_date) return res.status(400).json({ error: 'A repeating task needs a due date' });

        const [memberRows] = await conn.execute('SELECT user_id FROM User_Group WHERE group_id = ?;', [groupId]);
        const members = new Set(memberRows.map(r => r.user_id));
        if (!members.has(userId)) return res.status(403).json({ error: 'You are not a member of this group' });
        if (!rotationIds.every(id => members.has(id))) return res.status(400).json({ error: 'Everyone in the rotation must be a member of the group' });

        const [cycleRows] = await conn.execute(
            'SELECT cycle_id, current_position FROM Task_Cycle NATURAL JOIN Cycle WHERE task_id = ?;',
            [taskId]
        );

        await conn.beginTransaction();

        let cycleId;
        let position = 0;

        if (cycleRows.length === 0) {
            const [result] = await conn.execute(
                'INSERT INTO Cycle (frequency, current_position) VALUES (?, ?);',
                [frequency, 0]
            );
            cycleId = result.insertId;

            await conn.execute(
                'INSERT INTO Task_Cycle (task_id, cycle_id) VALUES (?, ?);',
                [taskId, cycleId]
            );
        } else {
            cycleId = cycleRows[0].cycle_id;
            position = cycleRows[0].current_position < rotationIds.length ? cycleRows[0].current_position : 0;

            await conn.execute(
                'UPDATE Cycle SET frequency = ?, current_position = ? WHERE cycle_id = ?;',
                [frequency, position, cycleId]
            );

            await conn.execute('DELETE FROM User_Cycle WHERE cycle_id = ?;', [cycleId]);
        }

        for (let i = 0; i < rotationIds.length; i++) {
            await conn.execute(
                'INSERT INTO User_Cycle (user_id, cycle_id, user_position) VALUES (?, ?, ?);',
                [rotationIds[i], cycleId, i]
            );
        }

        await conn.execute('DELETE FROM User_Task WHERE task_id = ?;', [taskId]);
        await conn.execute(
            'INSERT INTO User_Task (user_id, task_id) VALUES (?, ?);',
            [rotationIds[position], taskId]
        );

        await conn.commit();
        res.json({ message: 'Update successful' });
    } catch (err) {
        await conn.rollback();
        if (err.code === 'ER_SIGNAL_EXCEPTION') return res.status(400).json({ error: err.sqlMessage });
        if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ error: 'Referenced user does not exist' });
        if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') return res.status(400).json({ error: 'Some fields are invalid' });
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        conn.release();
    }
});


// DELETE /api/tasks/:id/cycle   Stops the task repeating. Removes its Task_Cycle row (and the Cycle,
// if no other task uses it). Whoever is assigned now stays assigned.
/*
export async function stopTaskRepeat(taskId) {
  return api(`/tasks/${taskId}/cycle`, { method: 'DELETE' });
}
*/
router.delete('/:id/cycle', async (req, res) => {
    const userId = req.userId;
    const taskId = Number(req.params.id);

    if (!Number.isInteger(taskId) || taskId < 1) return res.status(400).json({ error: 'Invalid task id' });

    const conn = await pool.getConnection();
    try {
        const [taskRows] = await conn.execute('SELECT group_id FROM Task WHERE task_id = ?;', [taskId]);
        if (taskRows.length === 0) return res.status(404).json({ error: 'Task not found' });

        const groupId = taskRows[0].group_id;

        const [memberRows] = await conn.execute('SELECT user_id FROM User_Group WHERE group_id = ?;', [groupId]);
        const members = new Set(memberRows.map(r => r.user_id));
        if (!members.has(userId)) return res.status(403).json({ error: 'You are not a member of this group' });

        const [cycleRows] = await conn.execute('SELECT cycle_id FROM Task_Cycle WHERE task_id = ?;', [taskId]);
        if (cycleRows.length === 0) return res.status(404).json({ error: 'This task does not repeat' });

        const cycleId = cycleRows[0].cycle_id;

        await conn.beginTransaction();

        await conn.execute('DELETE FROM Task_Cycle WHERE task_id = ?;', [taskId]);

        await deleteCycleIfUnused(conn, cycleId);

        await conn.commit();
        res.json({ message: 'Task no longer repeats' });
    } catch (err) {
        await conn.rollback();
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        conn.release();
    }
});


// POST /api/tasks/:id/cycle/advance  -> { task }
// "Done" for a recurring task: current_position moves to the next slot (wrapping to 0), User_Task
// moves to that person, due_date moves forward one period (daily +1 day, weekly +7, biweekly +14,
// monthly +1 month), and is_complete stays FALSE.
/*
export async function advanceRecurringTask(taskId) {
  return api(`/tasks/${taskId}/cycle/advance`, { method: 'POST' });
}
*/
router.post('/:id/cycle/advance', async (req, res) => {
    const userId = req.userId;
    const taskId = Number(req.params.id);

    if (!Number.isInteger(taskId) || taskId < 1) return res.status(400).json({ error: 'Invalid task id' });

    const conn = await pool.getConnection();
    try {
        const [taskRows] = await conn.execute('SELECT group_id FROM Task WHERE task_id = ?;', [taskId]);
        if (taskRows.length === 0) return res.status(404).json({ error: 'Task not found' });

        const [memberRows] = await conn.execute('SELECT user_id FROM User_Group WHERE group_id = ?;', [taskRows[0].group_id]);
        const members = new Set(memberRows.map(r => r.user_id));
        if (!members.has(userId)) return res.status(403).json({ error: 'You are not a member of this group' });

        await conn.beginTransaction();

        const [cycleRows] = await conn.execute(
            'SELECT cycle_id, frequency, current_position FROM Task_Cycle NATURAL JOIN Cycle WHERE task_id = ? FOR UPDATE;',
            [taskId]
        );
        if (cycleRows.length === 0) {
            await conn.rollback();
            return res.status(404).json({ error: 'This task does not repeat' });
        }
        const cycle = cycleRows[0];

        const [rotationRows] = await conn.execute(
            'SELECT user_id FROM User_Cycle WHERE cycle_id = ? ORDER BY user_position;',
            [cycle.cycle_id]
        );
        const rotation = rotationRows.map(r => r.user_id);
        if (rotation.length === 0) {
            await conn.rollback();
            return res.status(400).json({ error: "No one is left in this task's rotation" });
        }

        const [assigned] = await conn.execute('SELECT user_id FROM User_Task WHERE task_id = ?;', [taskId]);
        const turn = rotation.indexOf(assigned[0]?.user_id);
        const nextPosition = (turn === -1 ? cycle.current_position : turn + 1) % rotation.length;
        const nextUserId = rotation[nextPosition];

        await conn.execute('UPDATE Cycle SET current_position = ? WHERE cycle_id = ?;', [nextPosition, cycle.cycle_id]);

        await conn.execute(
            'DELETE FROM User_Task WHERE task_id IN (SELECT task_id FROM Task_Cycle WHERE cycle_id = ?);',
            [cycle.cycle_id]
        );
        await conn.execute(
            'INSERT INTO User_Task (user_id, task_id) SELECT ?, task_id FROM Task_Cycle WHERE cycle_id = ?;',
            [nextUserId, cycle.cycle_id]
        );

        await conn.execute(
            `UPDATE Task SET due_date = DATE_ADD(due_date, ${INTERVALS[cycle.frequency]}), is_complete = FALSE WHERE task_id = ?;`,
            [taskId]
        );

        await conn.commit();

        const [updated] = await conn.execute(
            'SELECT task_id, name, description, group_id, due_date, is_complete FROM Task WHERE task_id = ?;',
            [taskId]
        );
        const task = {
            ...updated[0],
            assignees: [nextUserId],
            cycle: { cycle_id: cycle.cycle_id, frequency: cycle.frequency, current_position: nextPosition, rotation },
        };

        res.json({ task });
    } catch (err) {
        await conn.rollback();
        if (err.code === 'ER_SIGNAL_EXCEPTION') return res.status(400).json({ error: err.sqlMessage });
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        conn.release();
    }
});

// DELETE /api/tasks/:id   Deletes the task for the whole group. Any caller in the task's group may
router.delete('/:id', async (req, res) => {
    const userId = req.userId;
    const taskId = Number(req.params.id);

    if (!Number.isInteger(taskId) || taskId < 1) return res.status(400).json({ error: 'Invalid task id' });

    const conn = await pool.getConnection();
    try {
        const [taskRows] = await conn.execute('SELECT group_id FROM Task WHERE task_id = ?;', [taskId]);
        if (taskRows.length === 0) return res.status(404).json({ error: 'Task not found' });

        const groupId = taskRows[0].group_id;

        const [memberRows] = await conn.execute('SELECT user_id FROM User_Group WHERE group_id = ?;', [groupId]);
        const members = new Set(memberRows.map(r => r.user_id));
        if (!members.has(userId)) return res.status(403).json({ error: 'You are not a member of this group' });

        await conn.beginTransaction();

        const [cycleRows] = await conn.execute('SELECT cycle_id FROM Task_Cycle WHERE task_id = ?;', [taskId]);

        await conn.execute('DELETE FROM Task WHERE task_id = ?;', [taskId]);

        if (cycleRows.length > 0) await deleteCycleIfUnused(conn, cycleRows[0].cycle_id);

        await conn.commit();
        res.json({ message: 'Task deleted' });
    } catch (err) {
        await conn.rollback();
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        conn.release();
    }
});

export default router;