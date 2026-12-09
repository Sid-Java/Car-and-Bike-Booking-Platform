import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, Plate } from '../components/ui';
import Icon from '../components/Icon';
import { api, readError } from '../lib/api';
import { fmtRange, inr, plural } from '../lib/format';
import { criteriaQuery, recall } from '../lib/search';
import useTitle from '../lib/useTitle';

export default function MyBookings() {
  useTitle('My bookings');
  const [state, setState] = useState({ status: 'loading' });
  const [tab, setTab] = useState('upcoming');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setState({ status: 'loading' });
    api
      .get('/bookings/mine', { signal: ctrl.signal })
      .then(({ data }) => setState({ status: 'ready', data }))
      .catch((err) => !ctrl.signal.aborted && setState({ status: 'error', error: readError(err) }));
    return () => ctrl.abort();
  }, [attempt]);

  const all = state.data || [];
  const upcoming = all.filter((b) => b.status !== 'cancelled' && b.upcoming).sort((a, b) => a.start.localeCompare(b.start));
  const past = all.filter((b) => !(b.status !== 'cancelled' && b.upcoming));
  const list = tab === 'upcoming' ? upcoming : past;

  return (
    <div className="wrap page-pad my-bookings page-enter">
      <header className="page-head">
        <h1 className="page-title">My bookings</h1>
      </header>
      <div className="tabs" role="tablist" aria-label="Bookings">
        <button type="button" role="tab" id="tab-up" aria-controls="panel-bookings" aria-selected={tab === 'upcoming'} className="tab" onClick={() => setTab('upcoming')}>
          Upcoming {state.data && <span className="badge">{upcoming.length}</span>}
        </button>
        <button type="button" role="tab" id="tab-past" aria-controls="panel-bookings" aria-selected={tab === 'past'} className="tab" onClick={() => setTab('past')}>
          Past &amp; cancelled {state.data && <span className="badge">{past.length}</span>}
        </button>
      </div>

      <div id="panel-bookings" role="tabpanel" aria-labelledby={tab === 'upcoming' ? 'tab-up' : 'tab-past'} className="my-bookings__panel">
        {state.status === 'loading' && (
          <div className="booking-list">
            {[0, 1].map((i) => (
              <div key={i} className="skeleton" style={{ height: 132, borderRadius: 'var(--r)' }} />
            ))}
          </div>
        )}
        {state.status === 'error' && <ErrorState message={state.error.message} onRetry={() => setAttempt((n) => n + 1)} />}
        {state.status === 'ready' && list.length === 0 && (
          <EmptyState
            icon="ticket"
            title={tab === 'upcoming' ? 'No upcoming trips' : 'Nothing here yet'}
            actions={
              tab === 'upcoming' && (
                <Link className="btn btn--accent" to={`/search?${criteriaQuery(recall() || { type: 'car' })}`}>
                  Find a ride
                </Link>
              )
            }
          >
            {tab === 'upcoming' ? 'When you book a car or bike, it shows up here.' : 'Completed and cancelled bookings will appear here.'}
          </EmptyState>
        )}
        {state.status === 'ready' && list.length > 0 && (
          <ul className="booking-list">
            {list.map((b) => (
              <li key={b.id}>
                <article className={`brow ${b.status === 'cancelled' ? 'brow--off' : ''}`}>
                  <Plate vehicle={b.vehicle} className="brow__plate" />
                  <div className="brow__body">
                    <p className="eyebrow">{b.reference}</p>
                    <h2 className="brow__title">
                      <Link to={`/bookings/${b.id}`} className="brow__link">
                        {b.vehicle ? `${b.vehicle.brand} ${b.vehicle.name}` : 'Vehicle removed'}
                      </Link>
                    </h2>
                    <p className="brow__meta num">
                      <Icon name="calendar" size={16} /> {fmtRange(b.start, b.end)} · {plural(b.days || 1, 'day')}
                      {b.pickupLocation && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <Icon name="pin" size={16} /> {b.pickupLocation}
                        </>
                      )}
                    </p>
                  </div>
                  <div className="brow__end">
                    <span className={`badge ${b.status === 'cancelled' ? 'badge--danger' : b.upcoming ? 'badge--ok' : ''}`}>
                      {b.status === 'cancelled' ? 'Cancelled' : b.upcoming ? 'Confirmed' : 'Completed'}
                    </span>
                    <span className="brow__total num">{inr(b.total)}</span>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
