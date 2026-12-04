import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { normalizePhone } from '../phones.js';

// Same pattern as the CHECK constraint in sql/schema.sql
const EMAIL_RE = /^[^@ ]+@[^@ ]+[.][^@ ]+$/;

function validate(f) {
  const errors = {};
  if (!f.firstName.trim()) errors.firstName = 'Required';
  if (!f.lastName.trim()) errors.lastName = 'Required';
  if (!EMAIL_RE.test(f.email.trim())) errors.email = 'Enter a valid email address';
  if (f.password.length < 8) errors.password = 'At least 8 characters';
  if (f.confirm !== f.password) errors.confirm = "Passwords don't match";
  f.phones.forEach((p, i) => {
    if (p.trim() && !normalizePhone(p)) errors[`phone${i}`] = 'Enter a 10-digit phone number';
  });
  return errors;
}

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [fields, setFields] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirm: '',
    phones: [''],
  });
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const errors = validate(fields);
  const show = (key) => touched && errors[key];

  function set(key) {
    return (e) => setFields({ ...fields, [key]: e.target.value });
  }

  function setPhone(i, value) {
    const phones = [...fields.phones];
    phones[i] = value;
    setFields({ ...fields, phones });
  }

  function addPhone() {
    setFields({ ...fields, phones: [...fields.phones, ''] });
  }

  function removePhone(i) {
    const phones = fields.phones.filter((_, j) => j !== i);
    setFields({ ...fields, phones: phones.length ? phones : [''] });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setTouched(true);
    setServerError('');
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      await signup({
        firstName: fields.firstName.trim(),
        lastName: fields.lastName.trim(),
        email: fields.email.trim(),
        password: fields.password,
        // Stored as bare digits; the Set drops the same number typed twice
        phones: [...new Set(fields.phones.filter((p) => p.trim()).map(normalizePhone))],
      });
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <Link to="/welcome" className="auth-brand">Choreography</Link>
        <h1>Create an account</h1>
        <p className="auth-sub">Share tasks and chore rotations with your groups.</p>

        {serverError && <div className="form-error" role="alert">{serverError}</div>}

        <div className="field-row">
          <label>
            First name
            <input autoComplete="given-name" value={fields.firstName} onChange={set('firstName')} autoFocus />
            {show('firstName') && <span className="field-error">{errors.firstName}</span>}
          </label>
          <label>
            Last name
            <input autoComplete="family-name" value={fields.lastName} onChange={set('lastName')} />
            {show('lastName') && <span className="field-error">{errors.lastName}</span>}
          </label>
        </div>

        <label>
          Email
          <input type="email" autoComplete="email" value={fields.email} onChange={set('email')} />
          {show('email') && <span className="field-error">{errors.email}</span>}
        </label>

        <label>
          Password
          <input type="password" autoComplete="new-password" value={fields.password} onChange={set('password')} />
          {show('password') && <span className="field-error">{errors.password}</span>}
        </label>

        <label>
          Confirm password
          <input type="password" autoComplete="new-password" value={fields.confirm} onChange={set('confirm')} />
          {show('confirm') && <span className="field-error">{errors.confirm}</span>}
        </label>

        <fieldset className="phones">
          <legend>
            Phone numbers <span className="optional">(optional)</span>
          </legend>
          {fields.phones.map((phone, i) => (
            <div key={i}>
              <div className="phone-row">
                <input
                  type="tel"
                  autoComplete="tel"
                  placeholder="(434) 555-0100"
                  value={phone}
                  onChange={(e) => setPhone(i, e.target.value)}
                  aria-label={`Phone number ${i + 1}`}
                />
                {(fields.phones.length > 1 || phone) && (
                  <button type="button" className="btn-icon" onClick={() => removePhone(i)} aria-label="Remove phone number">
                    <X size={16} />
                  </button>
                )}
              </div>
              {show(`phone${i}`) && <span className="field-error">{errors[`phone${i}`]}</span>}
            </div>
          ))}
          <button type="button" className="btn-link" onClick={addPhone}>
            <Plus size={14} /> Add another number
          </button>
        </fieldset>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Sign up'}
        </button>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
