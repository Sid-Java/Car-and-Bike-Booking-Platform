import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Field, Notice } from '../components/ui';
import { api, readError } from '../lib/api';
import useTitle from '../lib/useTitle';

const EMAIL_RE = /^[^\s@]{1,64}@(?:[^\s@.]+\.)+[^\s@.]{2,}$/; // linear-time; the 254-character cap is checked alongside it

export default function ForgotPassword() {
  useTitle('Forgot password');
  const { state } = useLocation();
  const [email, setEmail] = useState(state?.email || '');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const statusRef = useRef(null);

  useEffect(() => {
    if (sentTo || formError) statusRef.current?.focus();
  }, [sentTo, formError]);

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    const value = email.trim();
    if (value.length > 254 || !EMAIL_RE.test(value)) {
      setError('Enter a valid email address');
      document.querySelector('[name="email"]')?.focus();
      return;
    }
    setError('');
    setBusy(true);
    try {
      await api.post('/auth/forgot-password', { email: value });
      setSentTo(value);
    } catch (err) {
      const r = readError(err);
      setError(r.fields?.email || '');
      setFormError(r.fields?.email ? '' : r.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth wrap page-enter">
      <div className="auth__card">
        <p className="eyebrow">Carbook account</p>
        <h1 className="page-title">{sentTo ? 'Check your email' : 'Forgot your password?'}</h1>
        {sentTo ? (
          <>
            <div ref={statusRef} tabIndex={-1} className="notice-focus">
              <Notice tone="ok" icon="check">
                If an account exists for <strong>{sentTo}</strong>, we’ve sent a link to reset the password. It works once and
                expires in 30 minutes.
              </Notice>
            </div>
            <p className="auth__lede">Nothing after a few minutes? Check spam, or make sure you used the email you signed up with.</p>
            <div className="auth__actions">
              <Link className="btn btn--accent btn--lg btn--block" to="/signin" state={{ email: sentTo }}>
                Back to sign in
              </Link>
              <button type="button" className="btn btn--ghost btn--block" onClick={() => setSentTo('')}>
                Use a different email
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="auth__lede">Enter the email you use for Carbook and we’ll send you a link to choose a new password.</p>
            <form onSubmit={submit} noValidate className="auth__form">
              {formError && (
                <div ref={statusRef} tabIndex={-1} className="notice-focus">
                  <Notice tone="danger" icon="alert">
                    {formError}
                  </Notice>
                </div>
              )}
              <Field label="Email" error={error}>
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    name="email"
                    type="email"
                    className="input"
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                  />
                )}
              </Field>
              <button type="submit" className="btn btn--accent btn--lg btn--block" disabled={busy}>
                {busy ? <span className="spinner" aria-hidden="true" /> : null}
                Send reset link
              </button>
            </form>
            <p className="auth__alt">
              <Link className="link" to="/signin">
                Remembered it? Sign in
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
