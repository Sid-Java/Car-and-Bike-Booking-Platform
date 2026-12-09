import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Breakdown, EmptyState, ErrorState, Notice, Plate, Spinner, Toast } from '../components/ui';
import Icon from '../components/Icon';
import { api, readError } from '../lib/api';
import { fmtDayLong, plural } from '../lib/format';
import { criteriaQuery } from '../lib/search';
import useTitle from '../lib/useTitle';

function icsFor(b) {
  const d = (iso) => iso.replaceAll('-', '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Carbook//EN',
    'BEGIN:VEVENT',
    `UID:${b.reference}@carbook`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${d(b.start)}`,
    `DTEND;VALUE=DATE:${d(b.end)}`,
    `SUMMARY:${b.vehicle?.brand || ''} ${b.vehicle?.name || 'Carbook rental'} (${b.reference})`,
    b.pickupLocation ? `LOCATION:${b.pickupLocation}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join('\r\n'))}`;
}

export default function BookingDetail() {
  const { id } = useParams();
  const location = useLocation();
  const justBooked = !!location.state?.justBooked;
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [toast, setToast] = useState('');
  const headingRef = useRef(null);
  const b = state.data;
  useTitle(b ? (justBooked ? 'Booking confirmed' : `Booking ${b.reference}`) : 'Booking');

  useEffect(() => {
    const ctrl = new AbortController();
    api
      .get(`/bookings/${id}`, { signal: ctrl.signal })
      .then(({ data }) => setState({ status: 'ready', data }))
      .catch((err) => !ctrl.signal.aborted && setState({ status: 'error', error: readError(err) }));
    return () => ctrl.abort();
  }, [id, attempt]);

  useEffect(() => {
    if (b) headingRef.current?.focus();
  }, [b]);

  const cancel = async () => {
    setCancelling(true);
    setCancelError('');
    try {
      const { data } = await api.post(`/bookings/${id}/cancel`);
      setState({ status: 'ready', data });
      setConfirming(false);
      setToast('Booking cancelled');
    } catch (err) {
      setCancelError(readError(err).message);
    } finally {
      setCancelling(false);
    }
  };

  if (state.status === 'loading') {
    return (
      <div className="wrap page-pad center-block">
        <Spinner label="Loading booking" />
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="wrap page-pad">
        {state.error.status === 404 ? (
          <EmptyState icon="ticket" title="Booking not found" actions={<Link className="btn" to="/bookings">My bookings</Link>}>
            It may belong to a different account.
          </EmptyState>
        ) : (
          <ErrorState message={state.error.message} onRetry={() => setAttempt((n) => n + 1)} />
        )}
      </div>
    );
  }

  const cancelled = b.status === 'cancelled';
  const fresh = justBooked && !cancelled;

  return (
    <div className="wrap booking page-enter">
      {!fresh && (
        <Link to="/bookings" className="back-link">
          <Icon name="arrowLeft" size={18} /> My bookings
        </Link>
      )}
      <header className={`booking__head ${fresh ? 'booking__head--fresh' : ''}`}>
        {fresh && (
          <span className="booking__check" aria-hidden="true">
            <Icon name="check" size={34} strokeWidth={2.5} />
          </span>
        )}
        <div>
          <p className="eyebrow">
            Reference <span className="booking__ref">{b.reference}</span>
          </p>
          <h1 className="page-title" tabIndex={-1} ref={headingRef}>
            {fresh ? 'You’re booked.' : `${b.vehicle?.brand || ''} ${b.vehicle?.name || 'Booking'}`}
          </h1>
          {fresh && <p className="booking__lede">Confirmation sent to {b.email}. Show this reference at pickup.</p>}
        </div>
        <span className={`badge ${cancelled ? 'badge--danger' : b.upcoming ? 'badge--ok' : ''}`}>
          {cancelled ? 'Cancelled' : b.upcoming ? 'Confirmed' : 'Completed'}
        </span>
      </header>

      <div className="booking__layout">
        <div className="booking__card panel">
          {b.vehicle && <Plate vehicle={b.vehicle} className="booking__plate" />}
          <div className="booking__body">
            {fresh && b.vehicle && (
              <p className="booking__vehicle">
                <span className="eyebrow">{b.vehicle.brand}</span>
                <strong>{b.vehicle.name}</strong>
              </p>
            )}
            <dl className="trip">
              <div>
                <dt className="eyebrow">Pickup</dt>
                <dd>{fmtDayLong(b.start)}</dd>
              </div>
              <div>
                <dt className="eyebrow">Return</dt>
                <dd>{fmtDayLong(b.end)}</dd>
              </div>
              {b.pickupLocation && (
                <div>
                  <dt className="eyebrow">Location</dt>
                  <dd>{b.pickupLocation}</dd>
                </div>
              )}
              <div>
                <dt className="eyebrow">Driver</dt>
                <dd>
                  {b.name}
                  {b.phone ? ` · ${b.phone}` : ''}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <aside className="booking__side">
          <div className="panel panel--pad">
            <h2 className="checkout__subhead">
              Price · {plural(b.days || 1, 'day')}
            </h2>
            <Breakdown quote={{ lines: b.lines, total: b.total }} />
            <p className="book-panel__fine">No payment was taken online.</p>
          </div>

          <div className="booking__actions">
            {!cancelled && b.upcoming && (
              <a className="btn btn--ghost btn--block" href={icsFor(b)} download={`${b.reference}.ics`}>
                <Icon name="calendar" size={18} /> Add to calendar
              </a>
            )}
            {fresh ? (
              <>
                <Link className="btn btn--block" to="/bookings">
                  View my bookings
                </Link>
                <Link className="btn btn--quiet btn--block" to={`/search?${criteriaQuery({ type: b.vehicle?.category || 'car' })}`}>
                  Book another ride
                </Link>
              </>
            ) : null}
            {b.cancellable && !confirming && (
              <button type="button" className="btn btn--danger btn--block" onClick={() => setConfirming(true)}>
                Cancel booking
              </button>
            )}
          </div>

          {confirming && (
            <div className="panel panel--pad confirm-cancel notice--appear" role="group" aria-labelledby="cancel-title">
              <h2 id="cancel-title" className="checkout__subhead">
                Cancel this booking?
              </h2>
              <p className="field__hint">The vehicle is released for others straight away. This can’t be undone.</p>
              {cancelError && <Notice tone="danger" icon="alert">{cancelError}</Notice>}
              <div className="confirm-cancel__row">
                <button type="button" className="btn btn--ghost" onClick={() => setConfirming(false)} disabled={cancelling}>
                  Keep it
                </button>
                <button type="button" className="btn btn--danger-solid" onClick={cancel} disabled={cancelling}>
                  {cancelling ? 'Cancelling…' : 'Yes, cancel'}
                </button>
              </div>
            </div>
          )}
          {!b.cancellable && !cancelled && b.upcoming && (
            <Notice icon="info">Bookings can be cancelled until the day before pickup.</Notice>
          )}
        </aside>
      </div>
      <Toast message={toast} onDone={() => setToast('')} />
    </div>
  );
}
