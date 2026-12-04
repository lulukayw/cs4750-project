import { useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import * as data from '../data.js';
import { formatShortDate } from '../dates.js';
import Modal from './Modal.jsx';

// Pending invites to join groups; accepting adds you to the group
export default function InvitesModal({ invites, onClose, onChanged }) {
  const { user } = useAuth();
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  async function respond(invite, accept) {
    setBusyId(invite.invite_id);
    setError('');
    try {
      if (accept) await data.acceptInvite(invite.invite_id, user);
      else await data.cancelInvite(invite.invite_id, user);
      await onChanged(accept ? invite.group_id : null);
    } catch (err) {
      setError(err.message);
    }
    setBusyId(null);
  }

  return (
    <Modal title="Invites" onClose={onClose}>
      {error && <div className="form-error" role="alert">{error}</div>}
      {invites.length === 0 ? (
        <p className="empty-state">You're all caught up. No pending invites.</p>
      ) : (
        <ul className="invite-list">
          {invites.map((i) => (
            <li key={i.invite_id} className="invite-row">
              <div className="person-text">
                <div className="invite-group">{i.group_name}</div>
                <div className="person-sub">
                  {i.inviter_name ? `${i.inviter_name} invited you` : 'You were invited'} · {formatShortDate(i.invited_at)}
                </div>
              </div>
              <div className="row-actions">
                <button type="button" className="btn" disabled={busyId === i.invite_id} onClick={() => respond(i, false)}>
                  Decline
                </button>
                <button type="button" className="btn btn-primary" disabled={busyId === i.invite_id} onClick={() => respond(i, true)}>
                  Join
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
