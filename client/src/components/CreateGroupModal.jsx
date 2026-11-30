import { useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import * as data from '../data.js';
import Modal from './Modal.jsx';

// New group with you as its creator and first member
export default function CreateGroupModal({ onClose, onCreated }) {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return setError('Give the group a name');
    setBusy(true);
    try {
      const { group_id } = await data.createGroup(name.trim(), user);
      onCreated(group_id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Create group"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form="create-group-form" className="btn btn-primary" disabled={busy || !name.trim()}>
            {busy ? 'Creating…' : 'Create group'}
          </button>
        </>
      }
    >
      <form id="create-group-form" className="stack" onSubmit={submit} noValidate>
        <label className="field">
          Group name
          <input
            value={name}
            maxLength={100}
            onChange={(e) => { setName(e.target.value); setError(''); }}
            placeholder="e.g. House, Group Project"
            autoFocus
          />
          {error && <span className="field-error">{error}</span>}
        </label>
        <p className="hint">You can invite people from the group's page after it's created.</p>
      </form>
    </Modal>
  );
}
