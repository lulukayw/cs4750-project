import { formatShortDate } from '../dates.js';
import TaskCard from './TaskCard.jsx';

function timeOf(iso) {
  const d = new Date(iso);
  // 11:59 PM is what a due date without a time gets, so don't show it
  if (d.getHours() === 23 && d.getMinutes() === 59) return null;
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

// One column: a heading and its task cards
export default function DayColumn({ heading, tasks, onToggle, onOpen, empty = 'No tasks', overdue = false }) {
  return (
    <section className={`day-column${overdue ? ' overdue-column' : ''}`}>
      <h2 className="day-heading">
        {heading} {tasks.length > 0 && <span className="count">{tasks.length}</span>}
      </h2>
      {tasks.length ? (
        <ul className="task-list">
          {tasks.map((t) => {
            const when = overdue ? formatShortDate(t.due_date) : timeOf(t.due_date);
            const detail = [when, t.group_name].filter(Boolean).join(' · ');
            return (
              <TaskCard
                key={t.task_id}
                task={t}
                detail={overdue ? <span className="overdue">{detail}</span> : detail}
                onToggle={onToggle}
                onOpen={onOpen}
              />
            );
          })}
        </ul>
      ) : (
        <p className="empty-state">{empty}</p>
      )}
    </section>
  );
}
