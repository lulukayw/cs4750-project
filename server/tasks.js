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


// GET /api/groups/:id/members  -> users in the group (for the assignee picker)
router.get('/:id/members', async (req, res) => {
    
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
export async function listGroupMembers(groupId) {
  return (await api(`/groups/${groupId}/members`)).members;
}
*/


// POST /api/tasks  { name, description, groupId, dueDate, assignees }  (Task row + one User_Task row per assignee)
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

export default router;