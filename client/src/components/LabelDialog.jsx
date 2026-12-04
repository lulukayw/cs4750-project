import { useState } from 'react';
import * as data from '../data.js';
import Modal from './Modal.jsx';
import { LabelPill } from './TaskOptions.jsx';
import { LABEL_COLOR_RE, LABEL_COLORS, LABEL_NAME_MAX } from '../taskRules.js';

// Create a label (label = null) or edit/delete an existing one
export default function LabelDialog({ groupId, label, existing, onClose, onSaved }) {
  const [name, setName] = useState(label?.name ?? '');
  const [color, setColor] = useState(label?.color ?? LABEL_COLORS[0]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError('Give the label a name');
    if (!LABEL_COLOR_RE.test(color)) return setError('Pick a color');
    // Mirrors UNIQUE (group_id, name), so the user hears about it before the 409
    const clash = existing.some((l) => l.label_id !== label?.label_id && l.name.toLowerCase() === trimmed.toLowerCase());
    if (clash) return setError('This group already has a label with that name');
    setBusy(true);
    try {
      if (label) await data.updateLabel(label.label_id, { name: trimmed, color });
      else await data.createLabel(groupId, { name: trimmed, color });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await data.deleteLabel(label.label_id);
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (confirmDelete) {
    return (
      <Modal
        title="Delete label?"
        onClose={onClose}
        width={420}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setConfirmDelete(false)}>Back</button>
            <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>
              {busy ? 'Working…' : 'Delete label'}
            </button>
          </>
        }
      >
        <p className="modal-text">
          "{label.name}" will be removed from every task that has it. The tasks themselves stay.
        </p>
        {error && <span className="field-error">{error}</span>}
      </Modal>
    );
  }

  return (
    <Modal
      title={label ? 'Edit label' : 'New label'}
      onClose={onClose}
      footer={
        <>
          {label && (
            <button type="button" className="btn btn-danger-outline footer-start" onClick={() => setConfirmDelete(true)}>Delete</button>
          )}
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form="label-form" className="btn btn-primary" disabled={busy || !name.trim()}>
            {busy ? 'Saving…' : label ? 'Save' : 'Add label'}
          </button>
        </>
      }
    >
      <form id="label-form" className="stack" onSubmit={submit} noValidate>
        <label className="field">
          Name
          <input
            value={name}
            maxLength={LABEL_NAME_MAX}
            onChange={(e) => { setName(e.target.value); setError(''); }}
            placeholder="Chores"
            autoFocus
          />
        </label>
        <div className="field">
          Color
          <div className="swatches">
            {LABEL_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`swatch${c.toLowerCase() === color.toLowerCase() ? ' selected' : ''}`}
                style={{ background: c }}
                onClick={() => setColor(c)}
                aria-label={`Color ${c}`}
                aria-pressed={c.toLowerCase() === color.toLowerCase()}
              />
            ))}
            <input
              type="color"
              className="swatch-custom"
              value={color}
              onChange={(e) => setColor(e.target.value.toUpperCase())}
              aria-label="Custom color"
              title="Custom color"
            />
          </div>
        </div>
        <div className="option-row">
          <span className="option-label">Preview</span>
          <LabelPill label={{ name: name.trim() || 'Label', color }} />
        </div>
        {error && <span className="field-error">{error}</span>}
      </form>
    </Modal>
  );
}
