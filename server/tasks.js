import express from 'express';
import pool from './db.js';

const router = express.Router();

// GET /api/tasks?userId=  -> every task in the user's groups, with group_name and assignees (user ids)
/*
export async function listMyTasks(user) {
  return (await api(`/tasks?userId=${user.user_id}`)).tasks;
}
*/
router.get('/', async (req, res) => {
    const userId = req.userId;
    
    const conn = await pool.getConnection();

    try {
        const [tasks] = await pool.execute('SELECT task_id, Task.name, description, Task.group_id, due_date, is_complete, `Group`.name AS group_name FROM Task JOIN `Group` ON Task.group_id = `Group`.group_id JOIN User_Group ON `Group`.group_id = User_Group.group_id WHERE user_id = ?;', [userId]);

        // for each task
        for (let i = 0; i < tasks.length; i++) {
            // get assignees
            const [assignees] = await pool.execute('SELECT user_id FROM User_Task WHERE task_id = ?;', [tasks[i].task_id]);
            // get labels
            const [lables] = await pool.execute('SELECT label_id, name, color FROM Task_Label NATURAL JOIN Label WHERE task_id = ?;', tasks[i].task_id);
            // get cycle
            const [cycle] = await pool.execute('SELECT cycle_id, frequency, current_position FROM Cycle NATURAL JOIN Task_Cycle WHERE task_id = ?;', tasks[i].task_id);
            // get rotations
            if (cycle) {
                const [rotations] = pool.execute('SELECT user_id FROM User_Cycle WHERE cycle_id = ? ORDER BY user_position;', cycle.cycle_id);
                cycle.rotations = rotations;
            } else {
                cycle = null;
            }

            tasks[i].assignees = assignees;
            tasks[i].lables = lables;
            tasks[i].cycle = cycle;
        }

        res.json({ tasks });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Internal server error' });
    } finally {
        conn.release()
    }
});

/*
// POST /api/tasks  { name, description, groupId, dueDate, assignees, labelIds, repeat }  -> { task_id }
export async function createTask(fields) {
  return api('/tasks', { method: 'POST', body: fields });
}
*/
router.post('/', async (req, res) => {

    try {
        const [rows] = await pool.execute();

        res.json({ response });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

// PATCH /api/tasks/:id  { is_complete }
/*
export async function setTaskComplete(taskId, isComplete) {
  return api(`/tasks/${taskId}`, { method: 'PATCH', body: { is_complete: isComplete } });
}
*/
router.patch('/:id', async (req, res) => {

    try {
        const [result] = await pool.execute();

        res.json({ response });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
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

    try {
        const [rows] = await pool.execute();

        res.json({ response });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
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

    try {
        const [rows] = await pool.execute();

        res.json({ response });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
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
    
    try {
        const [result] = await pool.execute();

        res.json({ response });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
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

    try {
        const [rows] = await pool.execute();

        res.json({ response });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});


export default router;