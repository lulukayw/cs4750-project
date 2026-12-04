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

// DELETE /api/groups/:id?userId=  (only the group's creator may delete it)
export async function deleteGroup(groupId, user) {
  return api(`/groups/${groupId}?userId=${user.user_id}`, { method: 'DELETE' });
}

// DELETE /api/groups/:id/members/:userId  (leave group)
export async function leaveGroup(groupId, user) {
  return api(`/groups/${groupId}/members/${user.user_id}`, { method: 'DELETE' });
}


// GET /api/groups/:id/members  -> users in the group (for the assignee picker)
export async function listGroupMembers(groupId) {
  return (await api(`/groups/${groupId}/members`)).members;
}

// ---------- Tasks ----------

// PATCH /api/tasks/:id  { is_complete }
export async function setTaskComplete(taskId, isComplete) {
  return api(`/tasks/${taskId}`, { method: 'PATCH', body: { is_complete: isComplete } });
}

// GET /api/tasks?userId=  -> every task in the user's groups, with group_name and assignees (user ids)
export async function listMyTasks(user) {
  return (await api(`/tasks?userId=${user.user_id}`)).tasks;
}

// POST /api/tasks  { name, description, groupId, dueDate, assignees }  (Task row + one User_Task row per assignee)
export async function createTask(fields) {
  return api('/tasks', { method: 'POST', body: fields });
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

// POST /api/invites/:id/cancel  (used both to decline an invite and to cancel one you sent)
export async function cancelInvite(inviteId) {
  return api(`/invites/${inviteId}/cancel`, { method: 'POST' });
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
