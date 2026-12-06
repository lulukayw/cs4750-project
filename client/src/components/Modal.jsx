import { useEffect } from 'react';
import { X } from 'lucide-react';

// Centered popup over a dimmed page. Closes on Escape, the X, or a click outside.
// Leave out `title` for a bare popup (like Search) and pass `label` for screen readers instead.
// `title` may also be an element (like an editable input); pass `label` with it so the dialog keeps a name.
export default function Modal({ title, label, onClose, children, footer, width = 480 }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={label ?? title} style={{ maxWidth: width }}>
        {title && (
          <header className="modal-header">
            <h2>{title}</h2>
            <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          </header>
        )}
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-footer">{footer}</footer>}
      </div>
    </div>
  );
}

// "Are you sure?" popup for destructive actions
export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onClose, busy, error }) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      width={420}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="modal-text">{message}</p>
      {error && <p className="form-error" role="alert">{error}</p>}
    </Modal>
  );
}
