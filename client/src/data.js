// Every page loads and saves data through these functions.
// Each one calls the API route named in its comment.
import { api } from './api.js';

// ---------- Groups ----------

// GET /api/groups?userId=  -> groups the user belongs to (User_Group join Group)
export async function listMyGroups(user) {
  return (await api(`/groups?userId=${user.user_id}`)).groups;
}

// GET /api/groups/:id  -> { group, members, tasks, invites }
export async function getGroup(groupId) {
  return api(`/groups/${groupId}`);
}

// POST /api/groups  { name, createdBy }  -> { group_id }
// The trg_group_add_creator trigger adds the creator to User_Group, so no second insert is needed.
export async function createGroup(name, user) {
  return api('/groups', { method: 'POST', body: { name, createdBy: user.user_id } });
}

// PATCH /api/groups/:id  { name }
export async function renameGroup(groupId, name) {
  return api(`/groups/${groupId}`, { method: 'PATCH', body: { name } });
}

// DELETE /api/groups/:id
export async function deleteGroup(groupId) {
  return api(`/groups/${groupId}`, { method: 'DELETE' });
}

// DELETE /api/groups/:id/members/:userId  (leave group)
export async function leaveGroup(groupId, user) {
  return api(`/groups/${groupId}/members/${user.user_id}`, { method: 'DELETE' });
}

// PATCH /api/tasks/:id  { is_complete }
export async function setTaskComplete(taskId, isComplete) {
  return api(`/tasks/${taskId}`, { method: 'PATCH', body: { is_complete: isComplete } });
}

// ---------- Tasks ----------

// GET /api/tasks?userId=  -> every task in the user's groups, with group_name and assignees (user ids)
export async function listMyTasks(user) {
  return (await api(`/tasks?userId=${user.user_id}`)).tasks;
}

// GET /api/groups/:id/members  -> users in the group (for the assignee picker)
export async function listGroupMembers(groupId) {
  return (await api(`/groups/${groupId}/members`)).members;
}

// POST /api/tasks  { name, description, groupId, dueDate, assignees, labelIds, repeat }  -> { task_id }
// One transaction: Task row, one User_Task row per assignee, one Task_Label row per label.
// repeat is null or { frequency, rotation: [user_id, ...] }. When set, the server also makes the
// Cycle, its User_Cycle rows (user_position = index in rotation) and the Task_Cycle row, and
// assigns the task to rotation[0] instead of `assignees`.
export async function createTask(fields) {
  return api('/tasks', { method: 'POST', body: fields });
}

// Every task object from GET /api/tasks and GET /api/groups/:id is expected to carry:
//   labels: [{ label_id, name, color }]                         (Task_Label join Label)
//   cycle:  null | { cycle_id, frequency, current_position,     (Task_Cycle join Cycle)
//                    rotation: [user_id, ...] }                 (User_Cycle ordered by user_position)

// Check a task off. A recurring task is never marked complete: it rotates to the next person instead.
export async function completeTask(task) {
  if (task.cycle && !task.is_complete) return advanceRecurringTask(task.task_id);
  return setTaskComplete(task.task_id, !task.is_complete);
}

// ---------- Labels ----------

// GET /api/groups/:id/labels  -> { labels: [{ label_id, name, color, group_id }] }
export async function listGroupLabels(groupId) {
  return (await api(`/groups/${groupId}/labels`)).labels;
}

// POST /api/groups/:id/labels  { name, color }  -> { label }   (409 if the group already has that name)
export async function createLabel(groupId, { name, color }) {
  return (await api(`/groups/${groupId}/labels`, { method: 'POST', body: { name, color } })).label;
}

// PATCH /api/labels/:id  { name, color }  -> { label }   (409 on a duplicate name)
export async function updateLabel(labelId, { name, color }) {
  return (await api(`/labels/${labelId}`, { method: 'PATCH', body: { name, color } })).label;
}

// DELETE /api/labels/:id   (Task_Label rows go with it via ON DELETE CASCADE)
export async function deleteLabel(labelId) {
  return api(`/labels/${labelId}`, { method: 'DELETE' });
}

// PUT /api/tasks/:id/labels  { labelIds }   Replaces the task's labels with exactly this set.
// Every label must belong to the task's group (400 otherwise).
export async function setTaskLabels(taskId, labelIds) {
  return api(`/tasks/${taskId}/labels`, { method: 'PUT', body: { labelIds } });
}

// ---------- Recurring tasks (cycles) ----------

// PUT /api/tasks/:id/cycle  { frequency, rotation: [user_id, ...] }
// Makes the task recurring, or changes how it recurs. Rebuilds the cycle's User_Cycle rows from
// `rotation`, keeps current_position in range, and reassigns User_Task to whoever is up now.
// Every user in rotation must be a member of the task's group.
export async function setTaskRepeat(taskId, { frequency, rotation }) {
  return api(`/tasks/${taskId}/cycle`, { method: 'PUT', body: { frequency, rotation } });
}

// DELETE /api/tasks/:id/cycle   Stops the task repeating. Removes its Task_Cycle row (and the Cycle,
// if no other task uses it). Whoever is assigned now stays assigned.
export async function stopTaskRepeat(taskId) {
  return api(`/tasks/${taskId}/cycle`, { method: 'DELETE' });
}

// POST /api/tasks/:id/cycle/advance  -> { task }
// "Done" for a recurring task: current_position moves to the next slot (wrapping to 0), User_Task
// moves to that person, due_date moves forward one period (daily +1 day, weekly +7, biweekly +14,
// monthly +1 month), and is_complete stays FALSE.
export async function advanceRecurringTask(taskId) {
  return api(`/tasks/${taskId}/cycle/advance`, { method: 'POST' });
}

// ---------- Invites ----------

// POST /api/groups/:id/invites  { invitee, invitedBy }
export async function inviteToGroup(groupId, invitee, user) {
  return api(`/groups/${groupId}/invites`, { method: 'POST', body: { invitee, invitedBy: user.user_id } });
}

// GET /api/invites?email=  -> pending invites for this email, with group name and inviter name
export async function listMyInvites(user) {
  return (await api(`/invites?email=${encodeURIComponent(user.email)}`)).invites;
}

// POST /api/invites/:id/accept  { userId }  (marks accepted + adds User_Group row)
export async function acceptInvite(inviteId, user) {
  return api(`/invites/${inviteId}/accept`, { method: 'POST', body: { userId: user.user_id } });
}

// POST /api/invites/:id/cancel  { user_id }  (used both to decline an invite and to cancel one you sent)
export async function cancelInvite(inviteId, user) {
  return api(`/invites/${inviteId}/cancel`, { method: 'POST', body: { user_id: user.user_id } });
}

// ---------- Profile ----------

// GET /api/users/:id/phones
export async function listPhones(user) {
  return (await api(`/users/${user.user_id}/phones`)).phones;
}

// POST /api/users/:id/phones  { phone }
export async function addPhone(user, phone) {
  return api(`/users/${user.user_id}/phones`, { method: 'POST', body: { phone } });
}

// DELETE /api/users/:id/phones/:phone
export async function removePhone(user, phone) {
  return api(`/users/${user.user_id}/phones/${encodeURIComponent(phone)}`, { method: 'DELETE' });
}

// PATCH /api/users/:id  { email, firstName, lastName }  -> { user }
export async function updateProfile(user, fields) {
  return (await api(`/users/${user.user_id}`, { method: 'PATCH', body: fields })).user;
}

// PUT /api/users/:id/password  { currentPassword, newPassword }
export async function changePassword(user, currentPassword, newPassword) {
  return api(`/users/${user.user_id}/password`, { method: 'PUT', body: { currentPassword, newPassword } });
}

// DELETE /api/users/:id
export async function deleteAccount(user) {
  return api(`/users/${user.user_id}`, { method: 'DELETE' });
}
