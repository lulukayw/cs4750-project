import { useState } from 'react';
import DayColumn from '../components/DayColumn.jsx';
import { TaskSettingsLoader } from '../components/TaskSettingsModal.jsx';
import { dayHeading, useMyDatedTasks } from '../myTasks.js';

// Your tasks due today, with anything overdue in its own column to the left
export default function Today() {
  const { loading, error, overdue, dueOn, toggleTask, reload } = useMyDatedTasks();
  const [openTask, setOpenTask] = useState(null); // task whose details popup is open
  const today = new Date();

  return (
    <>
      <header className="main-header"><h1>Today</h1></header>
      {error && <div className="form-error" role="alert">{error}</div>}
      {loading ? (
        <p className="empty-state">Loading…</p>
      ) : (
        <div className="day-columns">
          {overdue.length > 0 && <DayColumn heading="Overdue" tasks={overdue} onToggle={toggleTask} onOpen={setOpenTask} overdue />}
          <DayColumn heading={dayHeading(today, 'Today')} tasks={dueOn(today)} onToggle={toggleTask} onOpen={setOpenTask} empty="No tasks due today." />
        </div>
      )}
      {openTask && (
        <TaskSettingsLoader task={openTask} onClose={() => setOpenTask(null)} onSaved={() => { setOpenTask(null); reload(); }} />
      )}
    </>
  );
}
