import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Field, Notice, Segmented } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { readError } from '../lib/api';
import useTitle from '../lib/useTitle';

const EMAIL_RE = /^[^\s@]{1,64}@(?:[^\s@.]+\.)+[^\s@.]{2,}$/; // linear-time; the 254-character cap is checked alongside it

export default function SignIn({ initialMode = 'signin' }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { login, register, user } = useAuth();
  const [mode, setMode] = useState(params.get('mode') === 'register' ? 'register' : initialMode);
  const [form, setForm] = useState({ name: '', email: state?.email || '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const notice = mode === 'signin' && !formError ? state?.notice : '';
  const [busy, setBusy] = useState(false);
  const errorRef = useRef(null);
  useTitle(mode === 'register' ? 'Create account' : 'Sign in');

  const rawNext = params.get('next') || '';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '';
  const forBooking = next.startsWith('/checkout');

  useEffect(() => {
    if (user) navigate(next || (user.role === 'admin' ? '/admin' : '/'), { replace: true });
  }, [user, next, navigate]);

  useEffect(() => {
    if (formError) errorRef.current?.focus();
  }, [formError]);

  const validate = () => {
    const e = {};
    if (mode === 'register' && form.name.trim().length < 2) e.name = 'Enter your full name';
    if (form.email.trim().length > 254 || !EMAIL_RE.test(form.email.trim())) e.email = 'Enter a valid email address';
    if (mode === 'register' && form.password.length < 8) e.password = 'Use at least 8 characters';
    else if (mode === 'register' && new TextEncoder().encode(form.password).length > 72) e.password = 'Use at most 72 characters (fewer if it has emoji or non-English letters)';
    if (mode !== 'register' && !form.password) e.password = 'Enter your password';
    return e;
  };

  const submit = async (e) => {
    e.preventDefault();
    const v = validate();
    setErrors(v);
    setFormError('');
    if (Object.keys(v).length) {
      document.querySelector(`[name="${Object.keys(v)[0]}"]`)?.focus();
      return;
    }
    setBusy(true);
    try {
      if (mode === 'register') await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      else await login(form.email.trim(), form.password);
    } catch (err) {
      const r = readError(err);
      setErrors(r.fields || {});
      setFormError(r.message);
      setBusy(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="auth wrap page-enter">
      <div className="auth__card">
        <p className="eyebrow">{forBooking ? 'One more step' : 'Carbook account'}</p>
        <h1 className="page-title">{mode === 'register' ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth__lede">
          {forBooking ? 'Sign in to finish your booking. Your trip details are saved.' : 'Manage bookings and check out faster.'}
        </p>
        <Segmented
          label="Account"
          options={[
            { value: 'signin', label: 'Sign in' },
            { value: 'register', label: 'Create account' },
          ]}
          value={mode}
          onChange={(m) => {
            setMode(m);
            setErrors({});
            setFormError('');
          }}
          className="auth__switch"
        />
        <form onSubmit={submit} noValidate className="auth__form">
          {notice && (
            <Notice tone="ok" icon="check">
              {notice}
            </Notice>
          )}
          {formError && (
            <div ref={errorRef} tabIndex={-1} className="notice-focus">
              <Notice tone="danger" icon="alert">
                {formError}
              </Notice>
            </div>
          )}
          {mode === 'register' && (
            <Field label="Full name" error={errors.name}>
              {({ id, describedBy, invalid }) => (
                <input id={id} name="name" className="input" autoComplete="name" value={form.name} onChange={set('name')} aria-invalid={invalid} aria-describedby={describedBy} />
              )}
            </Field>
          )}
          <Field label="Email" error={errors.email}>
            {({ id, describedBy, invalid }) => (
              <input
                id={id}
                name="email"
                type="email"
                className="input"
                autoComplete="email"
                inputMode="email"
                value={form.email}
                onChange={set('email')}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            )}
          </Field>
          <Field label="Password" hint={mode === 'register' ? 'At least 8 characters' : undefined} error={errors.password}>
            {({ id, describedBy, invalid }) => (
              <input
                id={id}
                name="password"
                type="password"
                className="input"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={form.password}
                onChange={set('password')}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            )}
          </Field>
          {mode === 'signin' && (
            <Link className="link auth__forgot" to="/forgot-password" state={{ email: form.email.trim() }}>
              Forgot password?
            </Link>
          )}
          <button type="submit" className="btn btn--accent btn--lg btn--block" disabled={busy}>
            {busy ? <span className="spinner" aria-hidden="true" /> : null}
            {mode === 'register' ? (forBooking ? 'Create account and continue' : 'Create account') : forBooking ? 'Sign in and continue' : 'Sign in'}
          </button>
        </form>
        <p className="auth__alt">
          <Link className="link" to={forBooking ? next.replace('/checkout/', '/vehicles/') : '/'}>
            {forBooking ? 'Back to your trip' : 'Back to home'}
          </Link>
        </p>
      </div>
    </div>
  );
}
