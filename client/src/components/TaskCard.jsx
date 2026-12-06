import { Check, Repeat } from 'lucide-react';
import { LabelPill } from './TaskOptions.jsx';
import { FREQUENCIES } from '../taskRules.js';

// The task card from the Figma: round checkbox, task name, one line of detail underneath,
// then the task's labels. Recurring tasks get a repeat icon. Pass onOpen to make the text clickable.
export default function TaskCard({ task, detail, onToggle, onOpen }) {
  const labels = task.labels ?? [];
  const body = (
    <>
      <span className="task-name">
        {task.name}
        {task.cycle && (
          <Repeat size={12} className="task-repeat" aria-label={FREQUENCIES[task.cycle.frequency] ?? 'Repeats'} />
        )}
      </span>
      {detail && <span className="task-group">{detail}</span>}
      {labels.length > 0 && (
        <span className="task-labels">
          {labels.map((l) => <LabelPill key={l.label_id} label={l} />)}
        </span>
      )}
    </>
  );
  const checkLabel = task.is_complete
    ? `Mark "${task.name}" not done`
    : task.cycle ? `Mark "${task.name}" done and pass it on` : `Mark "${task.name}" done`;
  return (
    <li className={`task-card${task.is_complete ? ' done' : ''}`}>
      <button
        type="button"
        className={`task-check${task.is_complete ? ' done' : ''}`}
        onClick={() => onToggle?.(task)}
        aria-label={checkLabel}
      >
        {/* is_complete comes back from MySQL as 0/1, and React renders a bare 0, so test it as a boolean */}
        {!!task.is_complete && <Check size={11} strokeWidth={3} />}
      </button>
      {onOpen ? (
        <button type="button" className="task-body" onClick={() => onOpen(task)}>{body}</button>
      ) : (
        <div className="task-body">{body}</div>
      )}
    </li>
  );
}
