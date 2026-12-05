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

    try {
        const [rows] = await pool.execute();

        const response = rows
            .map((row) => ({}));

        res.json({ response });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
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