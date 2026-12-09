import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Breakdown, EmptyState, ErrorState, Field, Notice, Plate, Spinner } from '../components/ui';
import Icon from '../components/Icon';
import { api, readError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { fmtDayLong, inr, plural } from '../lib/format';
import { toQuery } from '../lib/search';
import useTitle from '../lib/useTitle';

const PHONE_RE = /^[6-9]\d{9}$/;
const cleanPhone = (p) => p.replace(/[\s-]/g, '').replace(/^\+?91/, '');

export default function Checkout() {
  useTitle('Review and book');
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const start = params.get('start') || '';
  const end = params.get('end') || '';
  const location = params.get('location') || '';
  const detailsHref = `/vehicles/${id}?${toQuery({ start, end, location })}`;

  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const errorRef = useRef(null);

  useEffect(() => {
    const ctrl = new AbortController();
    setState({ status: 'loading' });
    api
      .get(`/vehicles/${id}`, { params: { start, end, location: location || undefined }, signal: ctrl.signal })
      .then(({ data }) => setState({ status: 'ready', data }))
      .catch((err) => !ctrl.signal.aborted && setState({ status: 'error', error: readError(err) }));
    return () => ctrl.abort();
  }, [id, start, end, location, attempt]);

  useEffect(() => {
    if (submitError) errorRef.current?.focus();
  }, [submitError]);

  const validate = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = 'Enter the driver’s full name';
    if (!PHONE_RE.test(cleanPhone(form.phone))) e.phone = 'Enter a 10-digit Indian mobile number';
    return e;
  };

  const submit = async (e) => {
    e.preventDefault();
    const v = validate();
    setErrors(v);
    setSubmitError(null);
    if (Object.keys(v).length) {
      document.querySelector(`[name="${Object.keys(v)[0]}"]`)?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post('/bookings', { vehicleId: id, start, end, location, name: form.name.trim(), phone: cleanPhone(form.phone) });
      if (!user.phone) updateUser({ ...user, phone: cleanPhone(form.phone) });
      navigate(`/bookings/${data.id}`, { replace: true, state: { justBooked: true } });
    } catch (err) {
      const r = readError(err);
      setErrors(r.fields || {});
      setSubmitError(r);
      setSubmitting(false);
    }
  };

  if (state.status === 'loading') {
    return (
      <div className="wrap page-pad center-block" aria-busy="true">
        <Spinner label="Loading your booking" />
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="wrap page-pad">
        {state.error.status === 404 ? (
          <EmptyState icon="car" title="This vehicle isn’t available any more" actions={<Link className="btn" to="/search">Browse vehicles</Link>} />
        ) : (
          <ErrorState message={state.error.message} onRetry={() => setAttempt((n) => n + 1)} />
        )}
      </div>
    );
  }

  const { vehicle, availability, dateError } = state.data;
  const problem = dateError?.error || (!availability ? 'Choose your dates first.' : !availability.available ? 'These dates were just booked by someone else.' : null);
  const needsLocation = vehicle.locations.length > 0 && !vehicle.locations.includes(location);

  if (problem || needsLocation) {
    return (
      <div className="wrap page-pad">
        <EmptyState
          icon="calendar"
          title={needsLocation && !problem ? 'Choose a pickup location' : 'Let’s fix your dates'}
          actions={
            <Link className="btn btn--accent" to={detailsHref}>
              Back to {vehicle.name}
            </Link>
          }
        >
          {problem || `${vehicle.name} is picked up in ${vehicle.locations.join(', ')}.`}
        </EmptyState>
      </div>
    );
  }

  const quote = availability.quote;

  return (
    <div className="checkout wrap page-enter">
      <Link to={detailsHref} className="back-link">
        <Icon name="arrowLeft" size={18} /> Back to {vehicle.name}
      </Link>
      <header className="checkout__head">
        <p className="eyebrow">Step 2 of 2</p>
        <h1 className="page-title">Review and book</h1>
      </header>

      <div className="checkout__layout">
        <section className="checkout__summary panel" aria-labelledby="summary-title">
          <div className="summary-card">
            <Plate vehicle={vehicle} className="summary-card__plate" />
            <div>
              <p className="eyebrow">{vehicle.brand}</p>
              <h2 id="summary-title" className="summary-card__title">
                {vehicle.name}
              </h2>
            </div>
          </div>
          <dl className="trip">
            <div>
              <dt className="eyebrow">Pickup</dt>
              <dd>{fmtDayLong(availability.start)}</dd>
            </div>
            <div>
              <dt className="eyebrow">Return</dt>
              <dd>{fmtDayLong(availability.end)}</dd>
            </div>
            {location && (
              <div>
                <dt className="eyebrow">Location</dt>
                <dd>{location}</dd>
              </div>
            )}
            <div>
              <dt className="eyebrow">Duration</dt>
              <dd>{plural(quote.days, 'day')}</dd>
            </div>
          </dl>
          <Link to={detailsHref} className="link checkout__edit">
            Change dates or location
          </Link>
          <Breakdown quote={quote} />
        </section>

        <form className="checkout__form" onSubmit={submit} noValidate aria-labelledby="driver-title">
          <h2 id="driver-title" className="checkout__subhead">
            Driver details
          </h2>
          {submitError && (
            <div ref={errorRef} tabIndex={-1} className="notice-focus">
              <Notice tone="danger" icon="alert">
                <strong>{submitError.message}</strong>
                {submitError.code === 'UNAVAILABLE' && (
                  <>
                    {' '}
                    <Link className="link" to={detailsHref}>
                      Pick new dates
                    </Link>
                  </>
                )}
              </Notice>
            </div>
          )}
          <Field label="Full name" hint="As shown on the driving licence" error={errors.name}>
            {({ id: fid, describedBy, invalid }) => (
              <input
                id={fid}
                name="name"
                className="input"
                autoComplete="name"
                value={form.name}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            )}
          </Field>
          <Field label="Mobile number" hint="We’ll only use this about your booking" error={errors.phone}>
            {({ id: fid, describedBy, invalid }) => (
              <input
                id={fid}
                name="phone"
                className="input"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="98765 43210"
                value={form.phone}
                aria-invalid={invalid}
                aria-describedby={describedBy}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            )}
          </Field>
          <Field label="Email" hint="Your confirmation goes here">
            {({ id: fid, describedBy }) => <input id={fid} className="input" value={user.email} readOnly aria-describedby={describedBy} />}
          </Field>

          <ul className="assurances">
            <li>
              <Icon name="check" size={18} /> No payment is taken online
            </li>
            <li>
              <Icon name="check" size={18} /> Cancel from My bookings until the day before pickup
            </li>
          </ul>

          <button type="submit" className="btn btn--accent btn--lg btn--block" disabled={submitting}>
            {submitting ? (
              <>
                <span className="spinner" aria-hidden="true" /> Booking…
              </>
            ) : (
              <>Confirm booking · <span className="num">{inr(quote.total)}</span></>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
