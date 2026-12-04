import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import * as data from '../data.js';
import { formatPhone } from '../phones.js';
import Avatar from '../components/Avatar.jsx';
import { ConfirmDialog } from '../components/Modal.jsx';

// Same patterns as the CHECK constraints in sql/schema.sql
const EMAIL_RE = /^[^@ ]+@[^@ ]+[.][^@ ]+$/;
const PHONE_RE = /^[+]?[0-9 ().-]{7,20}$/;

export default function Profile() {
  const { user, logout } = useAuth();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function deleteAccount() {
    setDeleting(true);
    setDeleteError('');
    try {
      await data.deleteAccount(user);
      logout();
    } catch (err) {
      setDeleteError(err.message);
      setDeleting(false);
    }
  }

  function closeDeleteDialog() {
    setConfirmDelete(false);
    setDeleteError('');
  }

  return (
    <>
      <header className="main-header"><h1>Profile</h1></header>

      <div className="profile">
        <div className="profile-hero">
          <Avatar user={user} />
          <div>
            <div className="profile-name">{user.first_name} {user.last_name}</div>
            <div className="muted">{user.email}</div>
          </div>
        </div>

        <DetailsSection />
        <PhonesSection />
        <PasswordSection />

        <section className="panel">
          <h2 className="section-heading">Account</h2>
          <div className="row-actions">
            <button type="button" className="btn" onClick={logout}>Log out</button>
            <button type="button" className="btn btn-danger-outline" onClick={() => setConfirmDelete(true)}>Delete account</button>
          </div>
        </section>
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title="Delete your account?"
          message="This permanently deletes your account and removes you from all of your groups and tasks. This can't be undone."
          confirmLabel="Delete account"
          busy={deleting}
          error={deleteError}
          onConfirm={deleteAccount}
          onClose={closeDeleteDialog}
        />
      )}
    </>
  );
}

function DetailsSection() {
  const { user, updateUser } = useAuth();
  const [fields, setFields] = useState({ firstName: user.first_name, lastName: user.last_name, email: user.email });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(''); // '', 'saving', 'saved', or an error message

  const changed =
    fields.firstName.trim() !== user.first_name ||
    fields.lastName.trim() !== user.last_name ||
    fields.email.trim().toLowerCase() !== user.email;

  const set = (key) => (e) => {
    setFields({ ...fields, [key]: e.target.value });
    setStatus('');
  };

  async function save(e) {
    e.preventDefault();
    const errs = {};
    if (!fields.firstName.trim()) errs.firstName = 'Required';
    if (!fields.lastName.trim()) errs.lastName = 'Required';
    if (!EMAIL_RE.test(fields.email.trim())) errs.email = 'Enter a valid email address';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setStatus('saving');
    try {
      const updated = await data.updateProfile(user, {
        firstName: fields.firstName.trim(),
        lastName: fields.lastName.trim(),
        email: fields.email.trim().toLowerCase(),
      });
      updateUser(updated);
      setStatus('saved');
    } catch (err) {
      setStatus(err.message);
    }
  }

  return (
    <section className="panel">
      <h2 className="section-heading">Details</h2>
      <form className="stack" onSubmit={save} noValidate>
        <div className="field-row">
          <label className="field">
            First name
            <input value={fields.firstName} onChange={set('firstName')} autoComplete="given-name" />
            {errors.firstName && <span className="field-error">{errors.firstName}</span>}
          </label>
          <label className="field">
            Last name
            <input value={fields.lastName} onChange={set('lastName')} autoComplete="family-name" />
            {errors.lastName && <span className="field-error">{errors.lastName}</span>}
          </label>
        </div>
        <label className="field">
          Email
          <input type="email" value={fields.email} onChange={set('email')} autoComplete="email" />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </label>
        <div className="row-actions">
          <button type="submit" className="btn btn-primary" disabled={!changed || status === 'saving'}>
            {status === 'saving' ? 'Saving…' : 'Save changes'}
          </button>
          <StatusText status={status} />
        </div>
      </form>
    </section>
  );
}

function PhonesSection() {
  const { user } = useAuth();
  const [phones, setPhones] = useState(null);
  const [newPhone, setNewPhone] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    data.listPhones(user).then(setPhones).catch((err) => setError(err.message));
  }, [user]);

  async function add(e) {
    e.preventDefault();
    const phone = newPhone.trim();
    if (!PHONE_RE.test(phone)) return setError('Enter a valid phone number');
    try {
      await data.addPhone(user, phone);
      setPhones([...phones, phone]);
      setNewPhone('');
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(phone) {
    try {
      await data.removePhone(user, phone);
      setPhones(phones.filter((p) => p !== phone));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="panel">
      <h2 className="section-heading">Phone numbers</h2>
      {phones === null && !error && <p className="empty-state">Loading…</p>}
      {phones?.length === 0 && <p className="empty-state">No phone numbers yet.</p>}
      {phones?.length > 0 && (
        <ul className="phone-list">
          {phones.map((p) => (
            <li key={p}>
              <span>{formatPhone(p)}</span>
              <button type="button" className="btn-icon" onClick={() => remove(p)} aria-label={`Remove ${formatPhone(p)}`}>
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {phones !== null && (
        <form className="inline-form" onSubmit={add} noValidate>
          <input
            type="tel"
            value={newPhone}
            onChange={(e) => { setNewPhone(e.target.value); setError(''); }}
            placeholder="(434) 555-0100"
            aria-label="New phone number"
          />
          <button type="submit" className="btn" disabled={!newPhone.trim()}>Add</button>
        </form>
      )}
      {error && <span className="field-error">{error}</span>}
    </section>
  );
}

function PasswordSection() {
  const { user } = useAuth();
  const [fields, setFields] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const set = (key) => (e) => {
    setFields({ ...fields, [key]: e.target.value });
    setError('');
    setStatus('');
  };

  async function save(e) {
    e.preventDefault();
    if (fields.next.length < 8) return setError('New password must be at least 8 characters');
    if (fields.next !== fields.confirm) return setError("Passwords don't match");
    setStatus('saving');
    try {
      await data.changePassword(user, fields.current, fields.next);
      setFields({ current: '', next: '', confirm: '' });
      setStatus('saved');
    } catch (err) {
      setStatus('');
      setError(err.message);
    }
  }

  return (
    <section className="panel">
      <h2 className="section-heading">Change password</h2>
      <form className="stack" onSubmit={save} noValidate>
        <label className="field">
          Current password
          <input type="password" value={fields.current} onChange={set('current')} autoComplete="current-password" />
        </label>
        <div className="field-row">
          <label className="field">
            New password
            <input type="password" value={fields.next} onChange={set('next')} autoComplete="new-password" />
          </label>
          <label className="field">
            Confirm new password
            <input type="password" value={fields.confirm} onChange={set('confirm')} autoComplete="new-password" />
          </label>
        </div>
        {error && <span className="field-error">{error}</span>}
        <div className="row-actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!fields.current || !fields.next || status === 'saving'}
          >
            {status === 'saving' ? 'Saving…' : 'Update password'}
          </button>
          <StatusText status={status} />
        </div>
      </form>
    </section>
  );
}

function StatusText({ status }) {
  if (status === 'saved') return <span className="status-ok">Saved</span>;
  if (status && status !== 'saving') return <span className="field-error">{status}</span>;
  return null;
}
