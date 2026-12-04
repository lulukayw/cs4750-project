import { Repeat, Tag } from 'lucide-react';
import Avatar from './Avatar.jsx';
import { FREQUENCIES } from '../taskRules.js';

// Small colored label tag, as shown on task cards
export function LabelPill({ label, onClick }) {
  const style = { '--label-color': label.color };
  if (onClick) {
    return (
      <button type="button" className="label-pill" style={style} onClick={onClick} title={`Edit "${label.name}"`}>
        {label.name}
      </button>
    );
  }
  return <span className="label-pill" style={style}>{label.name}</span>;
}

// Toggle which of the group's labels a task has
export function LabelPicker({ labels, selected, onChange }) {
  const toggle = (id) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <div className="option-row">
      <Tag size={16} className="option-icon" aria-hidden="true" />
      <span className="option-label">Labels</span>
      {labels.length === 0 && <span className="hint">This group has no labels yet. Add them from the group page.</span>}
      {labels.map((l) => (
        <button
          key={l.label_id}
          type="button"
          className={`chip${selected.includes(l.label_id) ? ' selected' : ''}`}
          aria-pressed={selected.includes(l.label_id)}
          onClick={() => toggle(l.label_id)}
        >
          <span className="label-dot" style={{ background: l.color }} aria-hidden="true" /> {l.name}
        </button>
      ))}
    </div>
  );
}

// Frequency + the order people take turns in.
// value: null (doesn't repeat) or { frequency, rotation: [user_id, ...] }
export function RepeatPicker({ members, value, onChange, currentUserId }) {
  const rotation = value?.rotation ?? [];

  function setFrequency(frequency) {
    if (!frequency) return onChange(null);
    onChange({ frequency, rotation });
  }

  // Clicking someone adds them to the end of the rotation; clicking again takes them out
  function toggleMember(id) {
    const next = rotation.includes(id) ? rotation.filter((x) => x !== id) : [...rotation, id];
    onChange({ ...value, rotation: next });
  }

  const name = (id) => {
    const m = members.find((x) => x.user_id === id);
    return !m ? 'Former member' : id === currentUserId ? 'Me' : m.first_name;
  };

  return (
    <>
      <div className="option-row">
        <Repeat size={16} className="option-icon" aria-hidden="true" />
        <label className="option-label" htmlFor="repeat-frequency">Repeat</label>
        <select id="repeat-frequency" value={value?.frequency ?? ''} onChange={(e) => setFrequency(e.target.value)}>
          <option value="">Doesn't repeat</option>
          {Object.entries(FREQUENCIES).map(([v, text]) => <option key={v} value={v}>{text}</option>)}
        </select>
      </div>

      {value && (
        <div className="option-row">
          <span className="option-icon-spacer" aria-hidden="true" />
          <span className="option-label">Take turns</span>
          {members.map((m) => {
            const pos = rotation.indexOf(m.user_id);
            return (
              <button
                key={m.user_id}
                type="button"
                className={`chip${pos >= 0 ? ' selected' : ''}`}
                aria-pressed={pos >= 0}
                onClick={() => toggleMember(m.user_id)}
              >
                {pos >= 0 ? <span className="turn-number">{pos + 1}</span> : <Avatar user={m} small />}
                {m.user_id === currentUserId ? 'Me' : m.first_name}
              </button>
            );
          })}
          <p className="hint rotation-summary">
            {rotation.length
              ? `${rotation.map(name).join(' → ')}, then back to ${name(rotation[0])}. Checking it off passes it to the next person and moves the due date forward.`
              : 'Pick who takes turns, in order.'}
          </p>
        </div>
      )}
    </>
  );
}
