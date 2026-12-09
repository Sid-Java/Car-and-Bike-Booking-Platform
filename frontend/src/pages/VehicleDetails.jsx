import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Breakdown, EmptyState, ErrorState, Field, Notice, Plate, Price, Spinner } from '../components/ui';
import Icon from '../components/Icon';
import { api, readError } from '../lib/api';
import { useMeta } from '../context/MetaContext';
import { addDays, fmtRange, inr, plural } from '../lib/format';
import { criteriaQuery, defaultDates, recall, remember, toQuery, validateDates } from '../lib/search';
import useTitle from '../lib/useTitle';

export default function VehicleDetails() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const meta = useMeta();
  const panelRef = useRef(null);
  const locationRef = useRef(null);

  const start = params.get('start') || '';
  const end = params.get('end') || '';
  const pickedLocation = params.get('location') || '';
  const [state, setState] = useState({ status: 'loading' });
  const [quoting, setQuoting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [locError, setLocError] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const vehicle = state.data?.vehicle;
  useTitle(vehicle ? `${vehicle.brand} ${vehicle.name}` : 'Vehicle');

  // Fill in dates from the last search (or a sensible default) so a price shows immediately.
  useEffect(() => {
    if (start && end) return;
    const last = recall();
    const d = last?.start && last.start >= meta.today ? { start: last.start, end: last.end } : defaultDates(meta.today);
    setParams(toQuery({ ...Object.fromEntries(params), ...d, location: pickedLocation || last?.location || '' }), { replace: true });
  }, [start, end, meta.today, params, pickedLocation, setParams]);

  useEffect(() => {
    if (!start || !end) return undefined;
    const ctrl = new AbortController();
    setQuoting(true);
    api
      .get(`/vehicles/${id}`, { params: { start, end, location: pickedLocation || undefined }, signal: ctrl.signal })
      .then(({ data }) => setState({ status: 'ready', data }))
      .catch((err) => !ctrl.signal.aborted && setState({ status: 'error', error: readError(err) }))
      .finally(() => !ctrl.signal.aborted && setQuoting(false));
    return () => ctrl.abort();
  }, [id, start, end, pickedLocation, attempt]);

  // Choose the vehicle's only location automatically; drop a location it doesn't serve.
  useEffect(() => {
    if (!vehicle) return;
    const locs = vehicle.locations;
    if (locs.length === 1 && pickedLocation !== locs[0]) set({ location: locs[0] });
    else if (locs.length > 1 && pickedLocation && !locs.includes(pickedLocation)) set({ location: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicle]);

  function set(patch) {
    const next = { ...Object.fromEntries(params), ...patch };
    setParams(toQuery(next), { replace: true });
    if (patch.location !== undefined) setLocError('');
  }

  const clientErrors = validateDates(start, end, meta);
  const dateErrors = { ...(showErrors ? clientErrors : {}), ...(state.data?.dateError ? { [state.data.dateError.field]: state.data.dateError.error } : {}) };
  const availability = state.data?.availability;
  const needsLocation = vehicle?.locations.length > 1;
  const days = availability?.quote?.days;
  const backQuery = useMemo(
    () => criteriaQuery({ type: vehicle?.category || 'car', location: pickedLocation, start, end }),
    [vehicle, pickedLocation, start, end]
  );

  const goBack = () => {
    if (location.key !== 'default') navigate(-1);
    else navigate(`/search?${backQuery}`);
  };

  const proceed = () => {
    setShowErrors(true);
    if (Object.keys(clientErrors).length || state.data?.dateError) {
      panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document.getElementById('d-start')?.focus({ preventScroll: true });
      return;
    }
    if (needsLocation && !pickedLocation) {
      setLocError('Choose where you’ll pick it up');
      panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      locationRef.current?.focus({ preventScroll: true });
      return;
    }
    if (!availability?.available) {
      panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document.getElementById('d-start')?.focus({ preventScroll: true });
      return;
    }
    remember({ type: vehicle.category, location: pickedLocation, start, end });
    navigate(`/checkout/${vehicle.id}?${toQuery({ start, end, location: pickedLocation })}`);
  };

  if (state.status === 'loading' && !state.data) return <DetailsSkeleton />;
  if (state.status === 'error' && !state.data) {
    return (
      <div className="wrap page-pad">
        {state.error.status === 404 ? (
          <EmptyState
            icon="car"
            title="This vehicle isn’t available any more"
            actions={
              <Link className="btn" to={`/search?${criteriaQuery(recall() || { type: 'car' })}`}>
                See what’s available
              </Link>
            }
          >
            It may have been retired from the fleet.
          </EmptyState>
        ) : (
          <ErrorState message={state.error.message} onRetry={() => setAttempt((n) => n + 1)} />
        )}
      </div>
    );
  }

  const specRows = [
    ['Body style', vehicle.bodyType],
    ['Seats', vehicle.seats],
    ['Transmission', vehicle.transmission],
    ['Fuel', vehicle.fuel],
    ['Engine', vehicle.engine],
    ['Pickup cities', vehicle.locations.length ? vehicle.locations.join(', ') : 'All locations'],
  ].filter(([, v]) => v);

  const booked = state.data.booked || [];

  return (
    <div className="details page-enter">
      <div className="wrap">
        <button type="button" className="back-link" onClick={goBack}>
          <Icon name="arrowLeft" size={18} /> Back
        </button>
      </div>
      <div className="wrap details__layout">
        <div className="details__main">
          <Plate vehicle={vehicle} eager className="details__plate" sizes="(min-width: 1024px) 60vw, 100vw" />
          <header className="details__head">
            <p className="eyebrow">
              {vehicle.brand}
              {vehicle.bodyType ? ` · ${vehicle.bodyType}` : ''}
            </p>
            <h1 className="details__title">{vehicle.name}</h1>
            <Price amount={vehicle.price} className="details__rate" />
          </header>
          {vehicle.description && <p className="details__desc">{vehicle.description}</p>}
          <dl className="spec-grid">
            {specRows.map(([k, v]) => (
              <div key={k}>
                <dt className="eyebrow">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {booked.length > 0 && (
            <section className="details__booked" aria-labelledby="booked-title">
              <h2 id="booked-title" className="details__subhead">
                Already booked
              </h2>
              <ul className="booked-list">
                {booked.map((r) => (
                  <li key={`${r.start}-${r.end}`} className="num">
                    {fmtRange(r.start, r.end)}
                  </li>
                ))}
              </ul>
              <p className="field__hint">Return days are free to pick up again.</p>
            </section>
          )}
        </div>

        <aside className="details__aside" aria-label="Book this vehicle">
          <div className="book-panel panel" ref={panelRef}>
            <h2 className="book-panel__title">Your trip</h2>
            <div className="book-panel__dates">
              <Field label="Pickup" error={dateErrors.start}>
                {({ describedBy, invalid }) => (
                  <input
                    id="d-start"
                    type="date"
                    className="input"
                    value={start}
                    min={meta.today}
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    onChange={(e) => {
                      const s = e.target.value;
                      set({ start: s, end: s && end <= s ? addDays(s, Math.max(1, days || 2)) : end });
                    }}
                  />
                )}
              </Field>
              <Field label="Return" error={dateErrors.end}>
                {({ describedBy, invalid }) => (
                  <input
                    type="date"
                    className="input"
                    value={end}
                    min={start ? addDays(start, 1) : meta.today}
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    onChange={(e) => set({ end: e.target.value })}
                  />
                )}
              </Field>
            </div>
            {needsLocation && (
              <Field label="Pickup location" icon="pin" error={locError}>
                {({ id: fid, describedBy, invalid }) => (
                  <select
                    id={fid}
                    ref={locationRef}
                    className="select"
                    value={pickedLocation}
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    onChange={(e) => set({ location: e.target.value })}
                  >
                    <option value="">Choose a city</option>
                    {vehicle.locations.map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                )}
              </Field>
            )}
            {vehicle.locations.length === 1 && (
              <p className="book-panel__loc">
                <Icon name="pin" size={18} /> Pickup in <strong>{vehicle.locations[0]}</strong>
              </p>
            )}

            <div className="book-panel__status" aria-live="polite">
              {quoting ? (
                <p className="book-panel__checking">
                  <Spinner label="Checking availability" /> Checking availability…
                </p>
              ) : availability ? (
                availability.available ? (
                  <>
                    <Notice tone="ok" icon="check">
                      Available {fmtRange(availability.start, availability.end)}
                    </Notice>
                    <Breakdown quote={availability.quote} />
                  </>
                ) : (
                  <Notice tone="danger" icon="calendar">
                    <strong>Booked for these dates.</strong> Try different dates or{' '}
                    <Link className="link" to={`/search?${backQuery}`}>
                      see similar {vehicle.category === 'bike' ? 'bikes' : 'cars'}
                    </Link>
                    .
                  </Notice>
                )
              ) : null}
            </div>
            <button
              type="button"
              className="btn btn--accent btn--lg btn--block"
              onClick={proceed}
              aria-disabled={!availability?.available || quoting}
            >
              Continue to checkout <Icon name="arrowRight" size={20} />
            </button>
            <p className="book-panel__fine">You won’t be charged online. Review everything on the next step.</p>
          </div>
        </aside>
      </div>

      {/* Mobile: primary action stays within thumb reach. The page reserves space so nothing is hidden. */}
      <div className="action-bar" role="region" aria-label="Booking summary">
        <div className="action-bar__price">
          {availability?.available ? (
            <>
              <span className="action-bar__total num">{inr(availability.quote.total)}</span>
              <span className="action-bar__meta">
                {plural(days, 'day')} · {fmtRange(availability.start, availability.end)}
              </span>
            </>
          ) : (
            <>
              <span className="action-bar__total num">{inr(vehicle.price)}/day</span>
              <span className="action-bar__meta">{availability ? 'Booked for these dates' : 'Choose dates'}</span>
            </>
          )}
        </div>
        <button
          type="button"
          className={`btn ${availability && !availability.available ? 'btn--ghost' : 'btn--accent'}`}
          onClick={proceed}
          aria-disabled={quoting}
        >
          {availability && !availability.available ? 'Change dates' : 'Book'}
        </button>
      </div>
    </div>
  );
}

function DetailsSkeleton() {
  return (
    <div className="wrap details__layout page-pad" aria-busy="true" aria-label="Loading vehicle">
      <div className="details__main">
        <div className="skeleton" style={{ aspectRatio: '16/10', borderRadius: 'var(--r-lg)' }} />
        <div className="skeleton" style={{ height: 14, width: 140, marginTop: 24 }} />
        <div className="skeleton" style={{ height: 48, width: '60%', marginTop: 12 }} />
      </div>
      <div className="details__aside">
        <div className="skeleton" style={{ height: 380, borderRadius: 'var(--r)' }} />
      </div>
    </div>
  );
}
