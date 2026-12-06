import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { LogOut, Pencil, Plus, Repeat, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import * as data from '../data.js';
import { formatDay, formatShortDate, isOverdue } from '../dates.js';
import Avatar from '../components/Avatar.jsx';
import Modal, { ConfirmDialog } from '../components/Modal.jsx';
import LabelDialog from '../components/LabelDialog.jsx';
import TaskCard from '../components/TaskCard.jsx';
import TaskSettingsModal from '../components/TaskSettingsModal.jsx';
import { LabelPill } from '../components/TaskOptions.jsx';
import { FREQUENCIES } from '../taskRules.js';

const EMAIL_RE = /^[^@ ]+@[^@ ]+[.][^@ ]+$/; // same as chk_invite_invitee

// Remount per group so switching groups starts with fresh state
export default function GroupPageRoute() {
  const groupId = Number(useParams().groupId);
  return <GroupPage key={groupId} groupId={groupId} />;
}

function GroupPage({ groupId }) {
  const { user } = useAuth();
  const { refreshGroups, openAddTask, taskVersion } = useOutletContext();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null); // { group, members, tasks, invites }
  const [labels, setLabels] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(''); // e.g. who a recurring task passed to
  const [dialog, setDialog] = useState(null); // 'invite' | 'rename' | 'leave' | 'delete'
  const [labelDialog, setLabelDialog] = useState(null); // null | { label } (label null = new)
  const [openTask, setOpenTask] = useState(null); // task whose labels/repeat are being edited
  const [labelFilter, setLabelFilter] = useState(null); // label_id or null

  const load = useCallback(() => {
    return Promise.all([data.getGroup(groupId), data.listGroupLabels(groupId)])
      .then(([d, l]) => { setDetail(d); setLabels(l); })
      .catch((err) => setError(err.message));
  }, [groupId]);

  // taskVersion changes after Add Task / Search edit tasks, so reload then too
  useEffect(() => {
    load();
  }, [load, taskVersion]);

  if (error) return <div className="form-error" role="alert">{error}</div>;
  if (!detail) return <p className="empty-state">Loading…</p>;

  const { group, members, tasks, invites } = detail;
  const isCreator = group.created_by === user.user_id;
  const memberName = (id) => {
    const m = members.find((x) => x.user_id === id);
    return m ? (id === user.user_id ? 'You' : m.first_name) : null;
  };

  const byDue = (a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999');
  const hasLabel = (t) => !labelFilter || (t.labels ?? []).some((l) => l.label_id === labelFilter);
  const shown = tasks.filter(hasLabel);
  const todo = shown.filter((t) => !t.is_complete).sort(byDue);
  const done = shown.filter((t) => t.is_complete).sort(byDue);
  const recurring = tasks.filter((t) => t.cycle).sort(byDue);

  // Whose turn it is now and next, from the rotation order and current_position
  function turns(cycle) {
    const rotation = cycle.rotation ?? [];
    if (!rotation.length) return { now: null, next: null };
    const pos = cycle.current_position % rotation.length;
    return { now: memberName(rotation[pos]), next: memberName(rotation[(pos + 1) % rotation.length]) };
  }

  function taskDetail(t) {
    const parts = [];
    if (t.due_date) parts.push(formatDay(t.due_date));
    const names = (t.assignees ?? []).map(memberName).filter(Boolean);
    if (names.length) parts.push(names.join(', '));
    const text = parts.join(' · ');
    return !t.is_complete && isOverdue(t.due_date) ? <span className="overdue">{text}</span> : text;
  }

  async function toggleTask(t) {
    setNotice('');
    // A recurring task rotates to the next person instead of being marked done, so reload to show it
    if (t.cycle && !t.is_complete) {
      try {
        await data.completeTask(t);
        const { next } = turns(t.cycle);
        const who = next === 'You' ? "You're" : `${next} is`;
        setNotice(next ? `"${t.name}" is done for this round. ${who} up next.` : `"${t.name}" is done for this round.`);
        load();
      } catch (err) {
        setError(err.message);
      }
      return;
    }
    // Update the card right away, then save
    setDetail({ ...detail, tasks: tasks.map((x) => (x.task_id === t.task_id ? { ...x, is_complete: !x.is_complete } : x)) });
    try {
      await data.completeTask(t);
    } catch (err) {
      setError(err.message);
    }
  }

  async function cancelInvite(inviteId) {
    try {
      await data.cancelInvite(inviteId);
    } catch (err) {
      setNotice(err.message);
    }
    load();
  }

  async function afterLeavingGroup() {
    await refreshGroups();
    navigate('/today', { replace: true });
  }

  return (
    <>
      <header className="main-header">
        <h1>{group.name}</h1>
        <div className="header-actions">
          <button type="button" className="btn" onClick={() => setDialog('invite')}>
            <UserPlus size={15} /> Invite
          </button>
          <button type="button" className="btn-icon" onClick={() => setDialog('rename')} aria-label="Rename group" title="Rename group">
            <Pencil size={16} />
          </button>
          <button type="button" className="btn-icon" onClick={() => setDialog('leave')} aria-label="Leave group" title="Leave group">
            <LogOut size={16} />
          </button>
          {isCreator && (
            <button type="button" className="btn-icon danger" onClick={() => setDialog('delete')} aria-label="Delete group" title="Delete group">
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </header>

      <div className="group-layout">
        <section>
          {labels.length > 0 && (
            <div className="filters label-filter" role="group" aria-label="Filter by label">
              <button type="button" className={`chip${labelFilter === null ? ' selected' : ''}`} onClick={() => setLabelFilter(null)}>
                All
              </button>
              {labels.map((l) => (
                <button
                  key={l.label_id}
                  type="button"
                  className={`chip${labelFilter === l.label_id ? ' selected' : ''}`}
                  aria-pressed={labelFilter === l.label_id}
                  onClick={() => setLabelFilter(labelFilter === l.label_id ? null : l.label_id)}
                >
                  <span className="label-dot" style={{ background: l.color }} aria-hidden="true" /> {l.name}
                </button>
              ))}
            </div>
          )}
          {notice && <p className="notice" role="status">{notice}</p>}

          <h2 className="section-heading">To do <span className="count">{todo.length}</span></h2>
          {todo.length ? (
            <ul className="task-list">
              {todo.map((t) => <TaskCard key={t.task_id} task={t} detail={taskDetail(t)} onToggle={toggleTask} onOpen={setOpenTask} />)}
            </ul>
          ) : (
            <p className="empty-state">{labelFilter ? 'No open tasks with this label.' : 'Nothing to do in this group.'}</p>
          )}
          <button type="button" className="btn-link add-task-link" onClick={() => openAddTask(groupId)}>
            <Plus size={14} /> Add Task
          </button>

          {done.length > 0 && (
            <>
              <h2 className="section-heading">Completed <span className="count">{done.length}</span></h2>
              <ul className="task-list">
                {done.map((t) => <TaskCard key={t.task_id} task={t} detail={taskDetail(t)} onToggle={toggleTask} onOpen={setOpenTask} />)}
              </ul>
            </>
          )}
        </section>

        <aside className="panel">
          <h2 className="section-heading">Members <span className="count">{members.length}</span></h2>
          <ul className="people-list">
            {members.map((m) => (
              <li key={m.user_id} className="person-row">
                <Avatar user={m} small />
                <div className="person-text">
                  <div>
                    {m.first_name} {m.last_name}
                    {m.user_id === user.user_id && <span className="muted"> (you)</span>}
                  </div>
                  <div className="person-sub">{m.email}</div>
                </div>
                {m.user_id === group.created_by && <span className="tag">Owner</span>}
              </li>
            ))}
          </ul>

          <h2 className="section-heading panel-heading">
            <span>Labels <span className="count">{labels.length}</span></span>
            <button type="button" className="btn-icon btn-icon-sm" onClick={() => setLabelDialog({ label: null })} aria-label="New label" title="New label">
              <Plus size={14} />
            </button>
          </h2>
          {labels.length ? (
            <div className="label-list">
              {labels.map((l) => <LabelPill key={l.label_id} label={l} onClick={() => setLabelDialog({ label: l })} />)}
            </div>
          ) : (
            <p className="hint">Labels sort this group's tasks, like "Chores" or "Bills".</p>
          )}

          {recurring.length > 0 && (
            <>
              <h2 className="section-heading">Recurring <span className="count">{recurring.length}</span></h2>
              <ul className="people-list">
                {recurring.map((t) => {
                  const { now, next } = turns(t.cycle);
                  return (
                    <li key={t.task_id}>
                      <button type="button" className="person-row recurring-row" onClick={() => setOpenTask(t)}>
                        <Repeat size={14} className="muted" aria-hidden="true" />
                        <div className="person-text">
                          <div className="truncate">{t.name}</div>
                          <div className="person-sub">
                            {FREQUENCIES[t.cycle.frequency]}
                            {now && ` · ${now} now`}
                            {next && next !== now && `, ${next} next`}
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {invites.length > 0 && (
            <>
              <h2 className="section-heading">Pending invites <span className="count">{invites.length}</span></h2>
              <ul className="people-list">
                {invites.map((i) => (
                  <li key={i.invite_id} className="person-row">
                    <div className="person-text">
                      <div className="truncate">{i.invitee}</div>
                      <div className="person-sub">Invited {formatShortDate(i.invited_at)}</div>
                    </div>
                    <button type="button" className="btn-link" onClick={() => cancelInvite(i.invite_id)}>Cancel</button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>

      {labelDialog && (
        <LabelDialog
          groupId={groupId}
          label={labelDialog.label}
          existing={labels}
          onClose={() => setLabelDialog(null)}
          onSaved={() => {
            if (labelDialog.label && labelFilter === labelDialog.label.label_id) setLabelFilter(null);
            setLabelDialog(null);
            load();
          }}
        />
      )}
      {openTask && (
        <TaskSettingsModal
          task={openTask}
          members={members}
          labels={labels}
          onClose={() => setOpenTask(null)}
          onSaved={() => { setOpenTask(null); load(); }}
        />
      )}
      {dialog === 'invite' && (
        <InviteMemberDialog
          group={group}
          members={members}
          invites={invites}
          onClose={() => setDialog(null)}
          onInvited={() => { setDialog(null); load(); }}
        />
      )}
      {dialog === 'rename' && (
        <RenameGroupDialog
          group={group}
          onClose={() => setDialog(null)}
          onRenamed={() => { setDialog(null); load(); refreshGroups(); }}
        />
      )}
      {dialog === 'leave' && (
        <ConfirmAction
          title="Leave group?"
          message={`You'll lose access to ${group.name} and its tasks. Someone will need to invite you again to rejoin.`}
          confirmLabel="Leave group"
          action={() => data.leaveGroup(groupId, user)}
          onDone={afterLeavingGroup}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'delete' && (
        <ConfirmAction
          title="Delete group?"
          message={`This permanently deletes ${group.name} and all ${tasks.length} of its tasks for every member. This can't be undone.`}
          confirmLabel="Delete group"
          action={() => data.deleteGroup(groupId)}
          onDone={afterLeavingGroup}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}

function ConfirmAction({ action, onDone, ...props }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function onConfirm() {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.message);
      setBusy(false);
      return;
    }
    onDone();
  }
  return <ConfirmDialog {...props} busy={busy} error={error} onConfirm={onConfirm} />;
}

function InviteMemberDialog({ group, members, invites, onClose, onInvited }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const invitee = email.trim().toLowerCase();
    if (!EMAIL_RE.test(invitee)) return setError('Enter a valid email address');
    if (members.some((m) => m.email.toLowerCase() === invitee)) return setError('That person is already in this group');
    if (invites.some((i) => i.invitee.toLowerCase() === invitee)) return setError('That email already has a pending invite');
    setBusy(true);
    try {
      await data.inviteToGroup(group.group_id, invitee);
      onInvited();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`Invite to ${group.name}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form="invite-form" className="btn btn-primary" disabled={busy || !email.trim()}>
            {busy ? 'Sending…' : 'Send invite'}
          </button>
        </>
      }
    >
      <form id="invite-form" className="stack" onSubmit={submit} noValidate>
        <label className="field">
          Email address
          <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} placeholder="friend@example.com" autoFocus />
          {error && <span className="field-error">{error}</span>}
        </label>
        <p className="hint">They'll see the invite next time they log in. They don't need an account yet.</p>
      </form>
    </Modal>
  );
}

function RenameGroupDialog({ group, onClose, onRenamed }) {
  const [name, setName] = useState(group.name);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return setError('Group name is required');
    setBusy(true);
    try {
      await data.renameGroup(group.group_id, name.trim());
      onRenamed();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Rename group"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form="rename-form" className="btn btn-primary" disabled={busy || name.trim() === group.name}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <form id="rename-form" onSubmit={submit} noValidate>
        <label className="field">
          Group name
          <input value={name} maxLength={100} onChange={(e) => { setName(e.target.value); setError(''); }} autoFocus />
          {error && <span className="field-error">{error}</span>}
        </label>
      </form>
    </Modal>
  );
}
