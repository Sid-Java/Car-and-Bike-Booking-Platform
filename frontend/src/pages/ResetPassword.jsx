import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState, Field, Notice } from '../components/ui';
import { api, readError } from '../lib/api';
import useTitle from '../lib/useTitle';

// The emailed link carries the token in the URL fragment (#token=…), which is never sent to a server.
// Read it once, then strip it from the address bar and history.
function takeToken() {
  const match = window.location.hash.match(/token=([A-Za-z0-9_-]+)/);
  if (match) window.history.replaceState(window.history.state, '', window.location.pathname);
  return match ? match[1] : '';
}

export default function ResetPassword() {
  useTitle('Choose a new password');
  const navigate = useNavigate();
  const [token] = useState(takeToken);
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [expired, setExpired] = useState(!token);
  const [busy, setBusy] = useState(false);
  const errorRef = useRef(null);

  useEffect(() => {
    if (formError) errorRef.current?.focus();
  }, [formError]);

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (form.password.length < 8) v.password = 'Use at least 8 characters';
    else if (new TextEncoder().encode(form.password).length > 72) v.password = 'Use at most 72 characters (fewer if it has emoji or non-English letters)';
    else if (form.confirm !== form.password) v.confirm = 'Passwords don’t match';
    setErrors(v);
    setFormError('');
    if (Object.keys(v).length) {
      document.querySelector(`[name="${Object.keys(v)[0]}"]`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post('/auth/reset-password', { token, password: form.password });
      navigate('/signin', { replace: true, state: { email: data.email, notice: 'Password updated. Sign in with your new password.' } });
    } catch (err) {
      const r = readError(err);
      if (r.code === 'RESET_INVALID') setExpired(true);
      setErrors(r.fields || {});
      setFormError(r.code === 'RESET_INVALID' ? '' : r.message);
      setBusy(false);
    }
  };

  if (expired) {
    return (
      <div className="wrap page-pad">
        <EmptyState
          icon="clock"
          title="This link has expired"
          actions={
            <Link className="btn btn--accent" to="/forgot-password">
              Send a new link
            </Link>
          }
        >
          Reset links work once and last 30 minutes. Request a new one and use the latest email.
        </EmptyState>
      </div>
    );
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="auth wrap page-enter">
      <div className="auth__card">
        <p className="eyebrow">Carbook account</p>
        <h1 className="page-title">Choose a new password</h1>
        <p className="auth__lede">You’ll be signed out on other devices once it’s changed.</p>
        <form onSubmit={submit} noValidate className="auth__form">
          {formError && (
            <div ref={errorRef} tabIndex={-1} className="notice-focus">
              <Notice tone="danger" icon="alert">
                {formError}
              </Notice>
            </div>
          )}
          <Field label="New password" hint="At least 8 characters" error={errors.password}>
            {({ id, describedBy, invalid }) => (
              <input
                id={id}
                name="password"
                type="password"
                className="input"
                autoComplete="new-password"
                value={form.password}
                onChange={set('password')}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            )}
          </Field>
          <Field label="Confirm new password" error={errors.confirm}>
            {({ id, describedBy, invalid }) => (
              <input
                id={id}
                name="confirm"
                type="password"
                className="input"
                autoComplete="new-password"
                value={form.confirm}
                onChange={set('confirm')}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            )}
          </Field>
          <button type="submit" className="btn btn--accent btn--lg btn--block" disabled={busy}>
            {busy ? <span className="spinner" aria-hidden="true" /> : null}
            Update password
          </button>
        </form>
      </div>
    </div>
  );
}
