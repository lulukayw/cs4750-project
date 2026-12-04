import { useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import * as data from '../data.js';
import Modal from './Modal.jsx';
import { LabelPicker, RepeatPicker } from './TaskOptions.jsx';
import { repeatError } from '../taskRules.js';

const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// Change an existing task's labels and whether/how it repeats
export default function TaskSettingsModal({ task, members, labels, onClose, onSaved }) {
  const { user } = useAuth();
  const startLabels = (task.labels ?? []).map((l) => l.label_id);
  const startRepeat = task.cycle ? { frequency: task.cycle.frequency, rotation: task.cycle.rotation ?? [] } : null;

  const [labelIds, setLabelIds] = useState(startLabels);
  const [repeat, setRepeat] = useState(startRepeat);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const labelsChanged = !sameList([...labelIds].sort(), [...startLabels].sort());
  const repeatChanged = !startRepeat !== !repeat
    || (repeat && (repeat.frequency !== startRepeat.frequency || !sameList(repeat.rotation, startRepeat.rotation)));

  async function save() {
    const problem = repeatError(repeat, task.due_date);
    if (problem) return setError(problem);
    setBusy(true);
    try {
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

  return (
    <Modal
      title={task.name}
      onClose={onClose}
      width={560}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={busy || (!labelsChanged && !repeatChanged)}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <div className="quick-add">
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
