import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import * as data from '../data.js';
import Modal from './Modal.jsx';
import { LabelPicker, RepeatPicker } from './TaskOptions.jsx';
import { repeatError } from '../taskRules.js';

const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// For pages that list tasks from many groups (Today, Upcoming): loads the task's group members
// and labels, then shows the settings popup
export function TaskSettingsLoader({ task, onClose, onSaved }) {
  const [groupInfo, setGroupInfo] = useState(null); // { members, labels }
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    Promise.all([data.listGroupMembers(task.group_id), data.listGroupLabels(task.group_id)])
      .then(([members, labels]) => current && setGroupInfo({ members, labels }))
      .catch((err) => current && setError(err.message));
    return () => { current = false; };
  }, [task.group_id]);

  if (!groupInfo) {
    return (
      <Modal title={task.name} onClose={onClose} width={560}>
        {error ? <p className="form-error" role="alert">{error}</p> : <p className="empty-state">Loading…</p>}
      </Modal>
    );
  }
  return <TaskSettingsModal task={task} members={groupInfo.members} labels={groupInfo.labels} onClose={onClose} onSaved={onSaved} />;
}

// Change an existing task's name, description, labels and whether/how it repeats.
// Click the title to rename the task.
export default function TaskSettingsModal({ task, members, labels, onClose, onSaved }) {
  const { user } = useAuth();
  const startLabels = (task.labels ?? []).map((l) => l.label_id);
  const startRepeat = task.cycle ? { frequency: task.cycle.frequency, rotation: task.cycle.rotation ?? [] } : null;

  const startName = task.name;
  const startDescription = task.description ?? '';

  const [name, setName] = useState(startName);
  const [description, setDescription] = useState(startDescription);
  const [labelIds, setLabelIds] = useState(startLabels);
  const [repeat, setRepeat] = useState(startRepeat);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const detailsChanged = name.trim() !== startName || description.trim() !== startDescription.trim();
  const labelsChanged = !sameList([...labelIds].sort(), [...startLabels].sort());
  const repeatChanged = !startRepeat !== !repeat
    || (repeat && (repeat.frequency !== startRepeat.frequency || !sameList(repeat.rotation, startRepeat.rotation)));

  async function save() {
    if (!name.trim()) return setError('Give the task a name');
    const problem = repeatError(repeat, task.due_date);
    if (problem) return setError(problem);
    setBusy(true);
    try {
      // PUT /api/tasks/:id replaces name, description, due date and assignees together,
      // so the current due date and assignees are sent back unchanged.
      // Runs first so it can't overwrite assignees that a repeat change sets.
      if (detailsChanged) {
        await data.updateTask(task.task_id, {
          name: name.trim(),
          description: description.trim(),
          dueDate: task.due_date ?? null,
          assignees: task.assignees ?? [],
        });
      }
      if (labelsChanged) await data.setTaskLabels(task.task_id, labelIds);
      if (repeatChanged) {
        if (repeat) await data.setTaskRepeat(task.task_id, repeat);
        else await data.stopTaskRepeat(task.task_id);
      }
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await data.deleteTask(task.task_id);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (confirmDelete) {
    return (
      <Modal
        title="Delete task?"
        onClose={onClose}
        width={420}
        footer={
          <>
            <button type="button" className="btn" onClick={() => { setConfirmDelete(false); setError(''); }}>Back</button>
            <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>
              {busy ? 'Working…' : 'Delete task'}
            </button>
          </>
        }
      >
        <p className="modal-text">
          "{task.name}" will be deleted for everyone in the group{task.cycle ? ', and it will stop repeating' : ''}. This can't be undone.
        </p>
        {error && <span className="field-error">{error}</span>}
      </Modal>
    );
  }

  const changed = detailsChanged || labelsChanged || repeatChanged;

  return (
    <Modal
      title={
        <input
          className="modal-title-input"
          value={name}
          onChange={(e) => { setName(e.target.value); setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
          placeholder="Task name"
          aria-label="Task name"
          title="Click to rename"
          maxLength={255}
        />
      }
      label={name.trim() || task.name}
      onClose={onClose}
      width={560}
      footer={
        <>
          <button type="button" className="btn btn-danger-outline footer-start" onClick={() => { setConfirmDelete(true); setError(''); }}>
            Delete
          </button>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={busy || !changed}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <div className="quick-add">
        <textarea
          className="task-desc-input"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Add a description"
          aria-label="Description"
          rows={3}
        />
        <LabelPicker labels={labels} selected={labelIds} onChange={setLabelIds} />
        <RepeatPicker
          members={members}
          value={repeat}
          onChange={(r) => { setRepeat(r); setError(''); }}
          currentUserId={user.user_id}
        />
        {task.cycle && !repeat && (
          <p className="hint">The task will stop repeating. Whoever has it now keeps it.</p>
        )}
        {error && <span className="field-error">{error}</span>}
      </div>
    </Modal>
  );
}
