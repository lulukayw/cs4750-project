import { Check } from 'lucide-react';

// The task card from the Figma: round checkbox, task name, one line of detail underneath.
// Pass onOpen to make the text clickable.
export default function TaskCard({ task, detail, onToggle, onOpen }) {
  const body = (
    <>
      <span className="task-name">{task.name}</span>
      {detail && <span className="task-group">{detail}</span>}
    </>
  );
  return (
    <li className={`task-card${task.is_complete ? ' done' : ''}`}>
      <button
        type="button"
        className={`task-check${task.is_complete ? ' done' : ''}`}
        onClick={() => onToggle?.(task)}
        aria-label={task.is_complete ? `Mark "${task.name}" not done` : `Mark "${task.name}" done`}
      >
        {task.is_complete && <Check size={11} strokeWidth={3} />}
      </button>
      {onOpen ? (
        <button type="button" className="task-body" onClick={() => onOpen(task)}>{body}</button>
      ) : (
        <div className="task-body">{body}</div>
      )}
    </li>
  );
}
