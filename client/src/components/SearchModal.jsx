import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import * as data from '../data.js';
import { daysFromToday, formatDay } from '../dates.js';
import Modal from './Modal.jsx';
import TaskCard from './TaskCard.jsx';

const DATE_FILTERS = {
  any: 'Any date',
  overdue: 'Overdue',
  today: 'Today',
  week: 'Next 7 days',
  later: 'Later than 7 days',
  none: 'No due date',
  custom: 'Custom range…',
};

function matchesDate(task, when, from, to) {
  const due = task.due_date;
  if (when === 'any') return true;
  if (when === 'none') return !due;
  if (!due) return false;
  const days = daysFromToday(due);
  if (when === 'overdue') return days < 0 && !task.is_complete;
  if (when === 'today') return days === 0;
  if (when === 'week') return days >= 0 && days <= 7;
  if (when === 'later') return days > 7;
  // custom: compare local calendar dates ("YYYY-MM-DD" strings sort correctly)
  const d = new Date(due);
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return (!from || day >= from) && (!to || day <= to);
}

// Search every task in your groups by text, filtered by group, label and due date
export default function SearchModal({ groups, onClose, onOpenTask, onTasksChanged }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [groupId, setGroupId] = useState('all');
  const [labelName, setLabelName] = useState('all'); // by name, so "Chores" matches across groups
  const [when, setWhen] = useState('any');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [showDone, setShowDone] = useState(false);

  const loadTasks = () => data.listMyTasks(user).then(setTasks).catch((err) => setError(err.message));

  useEffect(() => {
    data.listMyTasks(user).then(setTasks).catch((err) => setError(err.message));
  }, [user]);

  // Label names used by tasks in the chosen group (or all groups), for the label filter
  const labelNames = [...new Set(
    (tasks ?? [])
      .filter((t) => groupId === 'all' || t.group_id === Number(groupId))
      .flatMap((t) => (t.labels ?? []).map((l) => l.name)),
  )].sort((a, b) => a.localeCompare(b));

  const q = query.trim().toLowerCase();
  const results = (tasks ?? [])
    .filter((t) => !q || t.name.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q))
    .filter((t) => groupId === 'all' || t.group_id === Number(groupId))
    .filter((t) => labelName === 'all' || (t.labels ?? []).some((l) => l.name === labelName))
    .filter((t) => matchesDate(t, when, from, to))
    .filter((t) => showDone || !t.is_complete)
    .sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'));

  const filtersActive = q || groupId !== 'all' || labelName !== 'all' || when !== 'any' || showDone;

  async function toggle(task) {
    // A recurring task moves to its next person and date rather than ticking, so reload instead of guessing
    const rotates = task.cycle && !task.is_complete;
    if (!rotates) setTasks(tasks.map((t) => (t.task_id === task.task_id ? { ...t, is_complete: !t.is_complete } : t)));
    try {
      await data.completeTask(task);
      if (rotates) await loadTasks();
      onTasksChanged();
    } catch (err) {
      setError(err.message);
    }
  }

  function detail(t) {
    const due = formatDay(t.due_date);
    return due ? `${t.group_name} · ${due}` : t.group_name;
  }

  return (
    <Modal label="Search tasks" onClose={onClose} width={560}>
      <div className="search-bar">
        <Search size={16} aria-hidden="true" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tasks"
          aria-label="Search tasks"
          autoFocus
        />
      </div>

      <div className="filters">
        <select value={groupId} onChange={(e) => { setGroupId(e.target.value); setLabelName('all'); }} aria-label="Filter by group">
          <option value="all">All groups</option>
          {groups.map((g) => <option key={g.group_id} value={g.group_id}>{g.name}</option>)}
        </select>
        {labelNames.length > 0 && (
          <select value={labelName} onChange={(e) => setLabelName(e.target.value)} aria-label="Filter by label">
            <option value="all">All labels</option>
            {labelNames.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        )}
        <select value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Filter by due date">
          {Object.entries(DATE_FILTERS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <label className="checkbox">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />
          Show completed
        </label>
      </div>

      {when === 'custom' && (
        <div className="filters">
          <label className="option-label">
            From <input type="date" className="input-sm" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="option-label">
            To <input type="date" className="input-sm" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
      )}

      {error && <div className="form-error" role="alert">{error}</div>}

      <div className="search-results">
        {tasks === null && !error && <p className="empty-state">Loading…</p>}
        {tasks !== null && (
          <>
            <p className="result-count">
              {results.length} {results.length === 1 ? 'task' : 'tasks'}
              {filtersActive && (
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => { setQuery(''); setGroupId('all'); setLabelName('all'); setWhen('any'); setFrom(''); setTo(''); setShowDone(false); }}
                >
                  Clear filters
                </button>
              )}
            </p>
            {results.length > 0 && (
              <ul className="task-list">
                {results.map((t) => (
                  <TaskCard key={t.task_id} task={t} detail={detail(t)} onToggle={toggle} onOpen={onOpenTask} />
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
