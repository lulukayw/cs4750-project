import { useEffect, useState } from 'react';
import { CalendarDays, Users } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import * as data from '../data.js';
import { combineDateTime, toDateInput } from '../dates.js';
import Avatar from './Avatar.jsx';
import Modal from './Modal.jsx';
import { LabelPicker, RepeatPicker } from './TaskOptions.jsx';
import { repeatError } from '../taskRules.js';

function addDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toDateInput(d);
}

// Todoist-style quick add: name, description, due date, group, labels, repeat, assignees
export default function AddTaskModal({ groups, defaultGroupId, onClose, onCreated }) {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [groupId, setGroupId] = useState(defaultGroupId ?? groups[0]?.group_id ?? null);
  const [members, setMembers] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [labels, setLabels] = useState([]); // the chosen group's labels
  const [labelIds, setLabelIds] = useState([]);
  const [repeat, setRepeat] = useState(null); // null or { frequency, rotation }
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Load the chosen group's members and labels for the pickers.
  // Loaded separately so one failing request doesn't hide the other list.
  useEffect(() => {
    if (!groupId) return;
    let current = true;
    const fail = (err) => current && setError(err.message);
    data.listGroupMembers(groupId).then((m) => current && setMembers(m)).catch(fail);
    data.listGroupLabels(groupId).then((l) => current && setLabels(l)).catch(fail);
    return () => { current = false; };
  }, [groupId]);

  function changeGroup(id) {
    setGroupId(id);
    setMembers([]);
    setLabels([]);
    // assignees, rotation and labels all have to belong to the task's group
    setAssignees([]);
    setLabelIds([]);
    setRepeat(repeat && { ...repeat, rotation: [] });
  }

  function toggleAssignee(id) {
    setAssignees(assignees.includes(id) ? assignees.filter((a) => a !== id) : [...assignees, id]);
  }

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return setError('Give the task a name');
    if (!groupId) return setError('Choose a group');
    const dueDate = combineDateTime(date, time);
    const problem = repeatError(repeat, dueDate);
    if (problem) return setError(problem);
    setBusy(true);
    try {
      await data.createTask({
        name: name.trim(),
        description: description.trim(),
        groupId,
        dueDate,
        assignees: repeat ? [repeat.rotation[0]] : assignees,
        labelIds,
        repeat,
      });
      onCreated(groupId);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (!groups.length) {
    return (
      <Modal title="Add task" onClose={onClose}>
        <p className="empty-state">Create or join a group first. Every task belongs to a group.</p>
      </Modal>
    );
  }

  const today = addDays(0);
  const tomorrow = addDays(1);

  return (
    <Modal
      label="Add task"
      onClose={onClose}
      width={560}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form="add-task-form" className="btn btn-primary" disabled={busy || !name.trim()}>
            {busy ? 'Adding…' : 'Add task'}
          </button>
        </>
      }
    >
      <form id="add-task-form" className="quick-add" onSubmit={submit} noValidate>
        <input
          className="quick-add-name"
          value={name}
          onChange={(e) => { setName(e.target.value); setError(''); }}
          placeholder="Task name"
          aria-label="Task name"
          maxLength={255}
          autoFocus
        />
        <textarea
          className="quick-add-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description"
          aria-label="Description"
          rows={2}
        />

        <div className="option-row">
          <CalendarDays size={16} className="option-icon" aria-hidden="true" />
          <button type="button" className={`chip${date === today ? ' selected' : ''}`} onClick={() => setDate(today)}>Today</button>
          <button type="button" className={`chip${date === tomorrow ? ' selected' : ''}`} onClick={() => setDate(tomorrow)}>Tomorrow</button>
          <input type="date" className="input-sm" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Due date" />
          {date && (
            <>
              <input type="time" className="input-sm" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Due time (optional)" />
              <button type="button" className="btn-link" onClick={() => { setDate(''); setTime(''); }}>Clear</button>
            </>
          )}
        </div>

        <div className="option-row">
          <label className="option-label" htmlFor="add-task-group">Group</label>
          <select id="add-task-group" value={groupId ?? ''} onChange={(e) => changeGroup(Number(e.target.value))}>
            {groups.map((g) => <option key={g.group_id} value={g.group_id}>{g.name}</option>)}
          </select>
        </div>

        <LabelPicker labels={labels} selected={labelIds} onChange={setLabelIds} />

        <RepeatPicker
          members={members}
          value={repeat}
          onChange={(r) => { setRepeat(r); setError(''); }}
          currentUserId={user.user_id}
        />

        {/* A repeating task is assigned by its rotation, so the assignee picker only shows for one-off tasks */}
        {!repeat && (
          <div className="option-row">
            <Users size={16} className="option-icon" aria-hidden="true" />
            <span className="option-label">Assign to</span>
            {members.map((m) => (
              <button
                key={m.user_id}
                type="button"
                className={`chip${assignees.includes(m.user_id) ? ' selected' : ''}`}
                aria-pressed={assignees.includes(m.user_id)}
                onClick={() => toggleAssignee(m.user_id)}
              >
                <Avatar user={m} small /> {m.user_id === user.user_id ? 'Me' : m.first_name}
              </button>
            ))}
          </div>
        )}

        {error && <span className="field-error">{error}</span>}
      </form>
    </Modal>
  );
}
