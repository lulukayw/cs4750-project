import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useAuth } from './auth/AuthContext.jsx';
import * as data from './data.js';
import { isOverdue } from './dates.js';

// Local "YYYY-MM-DD" key for a date, so tasks can be grouped by the day they're due
export function dayKey(d) {
  const x = new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

const byDue = (a, b) => new Date(a.due_date) - new Date(b.due_date);

// Tasks assigned to the logged-in user that have a due date, plus a toggle that saves the change.
// Reloads whenever Add Task or Search bumps taskVersion.
export function useMyDatedTasks() {
  const { user } = useAuth();
  const { taskVersion } = useOutletContext();
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    return data.listMyTasks(user)
      .then((all) => setTasks(all.filter((t) => t.due_date && (t.assignees ?? []).includes(user.user_id))))
      .catch((err) => setError(err.message));
  }, [user]);

  useEffect(() => {
    load();
  }, [load, taskVersion]);

  async function toggleTask(t) {
    setError('');
    // A recurring task passes to the next person (and moves its due date), so reload afterwards
    if (t.cycle && !t.is_complete) {
      try {
        await data.completeTask(t);
        load();
      } catch (err) {
        setError(err.message);
      }
      return;
    }
    setTasks((prev) => prev.map((x) => (x.task_id === t.task_id ? { ...x, is_complete: !x.is_complete } : x)));
    try {
      await data.completeTask(t);
    } catch (err) {
      setError(err.message);
      load();
    }
  }

  // Open tasks due before today, oldest first
  const overdue = (tasks ?? []).filter((t) => !t.is_complete && isOverdue(t.due_date)).sort(byDue);

  // Tasks due on one day: open ones first, then completed ones
  function dueOn(day) {
    const key = dayKey(day);
    const list = (tasks ?? []).filter((t) => dayKey(t.due_date) === key).sort(byDue);
    return [...list.filter((t) => !t.is_complete), ...list.filter((t) => t.is_complete)];
  }

  return { loading: tasks === null, error, overdue, dueOn, toggleTask, reload: load };
}

// "Dec 6 · Today · Sunday" style heading for a day column
export function dayHeading(d, note) {
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' });
  return note ? `${date} · ${note} · ${weekday}` : `${date} · ${weekday}`;
}
