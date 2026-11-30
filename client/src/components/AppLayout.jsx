import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { CalendarDays, CircleCheck, ClipboardList, LogOut, Mail, PanelLeft, Plus, Search, Star } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import * as data from '../data.js';
import Avatar from './Avatar.jsx';
import AddTaskModal from './AddTaskModal.jsx';
import CreateGroupModal from './CreateGroupModal.jsx';
import InvitesModal from './InvitesModal.jsx';
import SearchModal from './SearchModal.jsx';

// Sidebar + main area shared by every logged-in page
export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [groups, setGroups] = useState(null);
  const [invites, setInvites] = useState([]);
  const [modal, setModal] = useState(null); // 'invites' | 'search' | 'createGroup' | { addTask: groupId }
  const [taskVersion, setTaskVersion] = useState(0); // bumped when tasks change so pages reload
  const bumpTasks = () => setTaskVersion((v) => v + 1);
  const closeModal = () => setModal(null);
  const navClass = ({ isActive }) => `nav-item${isActive ? ' active' : ''}`;

  const refreshGroups = useCallback(
    () => data.listMyGroups(user).then(setGroups).catch(() => setGroups([])),
    [user]
  );
  const refreshInvites = useCallback(
    () => data.listMyInvites(user).then(setInvites).catch(() => setInvites([])),
    [user]
  );

  useEffect(() => {
    refreshGroups();
    refreshInvites();
  }, [refreshGroups, refreshInvites]);

  // After accepting or declining: reload both lists; jump to the group you just joined
  async function onInvitesChanged(joinedGroupId) {
    await Promise.all([refreshGroups(), refreshInvites()]);
    if (joinedGroupId) {
      setModal(null);
      navigate(`/groups/${joinedGroupId}`);
    }
  }

  return (
    <div className={`app${collapsed ? ' collapsed' : ''}`}>
      <aside className="sidebar">
        <NavLink to="/profile" className={({ isActive }) => `sidebar-user${isActive ? ' active' : ''}`} title="Profile">
          <Avatar user={user} />
          <div className="sidebar-user-text">
            <small>Choreography</small>
            <strong>{user.first_name} {user.last_name}</strong>
          </div>
        </NavLink>

        <nav className="nav">
          <button type="button" className="nav-item" onClick={() => setModal({ addTask: null })}><CircleCheck size={16} /> Add Task</button>
          <NavLink to="/upcoming" className={navClass}><CalendarDays size={16} /> Upcoming</NavLink>
          <NavLink to="/today" className={navClass}><ClipboardList size={16} /> Today</NavLink>
          <button type="button" className="nav-item" onClick={() => setModal('search')}><Search size={16} /> Search</button>
          <button type="button" className="nav-item" onClick={() => setModal('invites')}>
            <Mail size={16} /> Invites
            {invites.length > 0 && (
              <span className="badge" aria-label={`${invites.length} pending`}>{invites.length}</span>
            )}
          </button>
        </nav>

        <div className="sidebar-divider" />

        <div className="sidebar-heading">
          Groups
          <button type="button" className="btn-icon btn-icon-sm" onClick={() => setModal('createGroup')} aria-label="Create group" title="Create group">
            <Plus size={16} />
          </button>
        </div>
        <nav className="nav sidebar-groups">
          {groups?.length === 0 && <p className="sidebar-empty">No groups yet</p>}
          {groups?.map((g) => (
            <NavLink key={g.group_id} to={`/groups/${g.group_id}`} className={navClass}>
              <Star size={16} /> <span className="truncate">{g.name}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="btn-icon" onClick={() => setCollapsed(true)} aria-label="Hide sidebar">
            <PanelLeft size={18} />
          </button>
          <button type="button" className="btn-icon" onClick={logout} aria-label="Log out" title="Log out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      {collapsed && (
        <button type="button" className="btn-icon sidebar-reopen" onClick={() => setCollapsed(false)} aria-label="Show sidebar">
          <PanelLeft size={18} />
        </button>
      )}

      <main className="main">
        <Outlet context={{ refreshGroups, taskVersion, openAddTask: (groupId) => setModal({ addTask: groupId }) }} />
      </main>

      {modal === 'invites' && (
        <InvitesModal invites={invites} onClose={closeModal} onChanged={onInvitesChanged} />
      )}
      {modal === 'createGroup' && (
        <CreateGroupModal
          onClose={closeModal}
          onCreated={async (groupId) => { closeModal(); await refreshGroups(); navigate(`/groups/${groupId}`); }}
        />
      )}
      {modal === 'search' && (
        <SearchModal
          groups={groups ?? []}
          onClose={closeModal}
          onTasksChanged={bumpTasks}
          onOpenTask={(task) => { closeModal(); navigate(`/groups/${task.group_id}`); }}
        />
      )}
      {modal?.addTask !== undefined && (
        <AddTaskModal
          groups={groups ?? []}
          defaultGroupId={modal.addTask}
          onClose={closeModal}
          onCreated={(groupId) => { closeModal(); bumpTasks(); navigate(`/groups/${groupId}`); }}
        />
      )}
    </div>
  );
}
