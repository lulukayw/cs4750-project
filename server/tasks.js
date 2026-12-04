import express from 'express';
import pool from './db.js';

const router = express.Router();

// GET /api/tasks?userId=  -> every task in the user's groups, with group_name and assignees (user ids)
router.get('/', async (req, res) => {
    
    // GET AND ENFORCE PARAMS

    try {
        // ADD SQL
        const [rows] = await pool.execute();

        // MAP ROWS TO RETURN OBJECT
        const return_value = rows
            .map((row) => ({
                invite_id: row.invite_id,
                group_id: row.group_id,
                group_name: row.name,
                inviter_name: (row.user_id ? row.first_name + ' ' + row.last_name : null),
                invited_at: row.invited_at,
            }));

        // ADD RESPONSE
        res.json({  });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});
/*
export async function listMyTasks(user) {
  return (await api(`/tasks?userId=${user.user_id}`)).tasks;
}
*/


// POST /api/tasks  { name, description, groupId, dueDate, assignees, labelIds, repeat }  -> { task_id }
// One transaction: Task row, one User_Task row per assignee, one Task_Label row per label.
// repeat is null or { frequency, rotation: [user_id, ...] }. When set, the server also makes the
// Cycle, its User_Cycle rows (user_position = index in rotation) and the Task_Cycle row, and
// assigns the task to rotation[0] instead of `assignees`.
router.post('/tasks', async (req, res) => {

    try {
        // ADD SQL
        const [rows] = await pool.execute();

        res.json({ message: '' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});
/*
export async function createTask(fields) {
  return api('/tasks', { method: 'POST', body: fields });
}
*/

// Every task object from GET /api/tasks and GET /api/groups/:id is expected to carry:
//   labels: [{ label_id, name, color }]                         (Task_Label join Label)
//   cycle:  null | { cycle_id, frequency, current_position,     (Task_Cycle join Cycle)
//                    rotation: [user_id, ...] }                 (User_Cycle ordered by user_position)

// Check a task off. A recurring task is never marked complete: it rotates to the next person instead.

router.post('/tasks', async (req, res) => {

    try {
        // ADD SQL
        const [rows] = await pool.execute();

        res.json({ message: '' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

/*
export async function completeTask(task) {
  if (task.cycle && !task.is_complete) return advanceRecurringTask(task.task_id);
  return setTaskComplete(task.task_id, !task.is_complete);
}
*/

export default router;