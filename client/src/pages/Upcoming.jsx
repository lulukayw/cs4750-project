import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import DayColumn from '../components/DayColumn.jsx';
import { TaskSettingsLoader } from '../components/TaskSettingsModal.jsx';
import { dayHeading, useMyDatedTasks } from '../myTasks.js';

const NOTES = { 0: 'Today', 1: 'Tomorrow' };

// Seven days of your tasks at a time, starting today. The arrows page a week forward or back;
// you can't page back past the current week. Overdue tasks show to the left on the first week only.
export default function Upcoming() {
  const { loading, error, overdue, dueOn, toggleTask, reload } = useMyDatedTasks();
  const [week, setWeek] = useState(0); // 0 = the 7 days starting today
  const [openTask, setOpenTask] = useState(null); // task whose details popup is open

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + week * 7 + i);
    return { date: d, offset: week * 7 + i };
  });
  const short = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const range = `${short(days[0].date)} – ${short(days[6].date)}`;

  return (
    <>
      <header className="main-header">
        <h1>Upcoming</h1>
        <div className="header-actions week-nav">
          {week > 0 && (
            <button type="button" className="btn" onClick={() => setWeek(0)}>This week</button>
          )}
          <button
            type="button"
            className="btn-icon"
            onClick={() => setWeek(week - 1)}
            disabled={week === 0}
            aria-label="Previous week"
            title="Previous week"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="week-range">{range}</span>
          <button type="button" className="btn-icon" onClick={() => setWeek(week + 1)} aria-label="Next week" title="Next week">
            <ChevronRight size={18} />
          </button>
        </div>
      </header>
      {error && <div className="form-error" role="alert">{error}</div>}
      {loading ? (
        <p className="empty-state">Loading…</p>
      ) : (
        <div className="day-columns">
          {week === 0 && overdue.length > 0 && (
            <DayColumn heading="Overdue" tasks={overdue} onToggle={toggleTask} onOpen={setOpenTask} overdue />
          )}
          {days.map(({ date, offset }) => (
            <DayColumn
              key={date.toDateString()}
              heading={dayHeading(date, NOTES[offset])}
              tasks={dueOn(date)}
              onToggle={toggleTask} onOpen={setOpenTask}
            />
          ))}
        </div>
      )}
      {openTask && (
        <TaskSettingsLoader task={openTask} onClose={() => setOpenTask(null)} onSaved={() => { setOpenTask(null); reload(); }} />
      )}
    </>
  );
}
