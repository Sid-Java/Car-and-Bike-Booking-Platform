import { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorState, EmptyState, Field, Notice, Plate, Segmented, Sheet, Spinner, Toast } from '../components/ui';
import Icon from '../components/Icon';
import { api, imageUrl, readError } from '../lib/api';
import { useMeta } from '../context/MetaContext';
import { fmtRange, inr } from '../lib/format';
import useTitle from '../lib/useTitle';

function useLoad(url) {
  const [state, setState] = useState({ status: 'loading' });
  const [n, setN] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    setState((s) => ({ ...s, status: s.data ? 'refreshing' : 'loading' }));
    api
      .get(url, { signal: ctrl.signal })
      .then(({ data }) => setState({ status: 'ready', data }))
      .catch((err) => !ctrl.signal.aborted && setState({ status: 'error', error: readError(err) }));
    return () => ctrl.abort();
  }, [url, n]);
  return [state, useCallback(() => setN((x) => x + 1), [])];
}

export default function Admin() {
  useTitle('Admin');
  const [tab, setTab] = useState('bookings');
  const [toast, setToast] = useState('');
  return (
    <div className="wrap page-pad admin page-enter">
      <header className="page-head">
        <p className="eyebrow">Operations</p>
        <h1 className="page-title">Admin</h1>
      </header>
      <div className="tabs" role="tablist" aria-label="Admin sections">
        {[
          ['bookings', 'Bookings'],
          ['fleet', 'Fleet'],
        ].map(([k, label]) => (
          <button key={k} type="button" role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls={`panel-${k}`} className="tab" onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="admin__panel">
        {tab === 'bookings' ? <BookingsAdmin notify={setToast} /> : <FleetAdmin notify={setToast} />}
      </div>
      <Toast message={toast} onDone={() => setToast('')} />
    </div>
  );
}

function BookingsAdmin({ notify }) {
  const [status, setStatus] = useState('all');
  const [state, reload] = useLoad(`/bookings${status === 'all' ? '' : `?status=${status}`}`);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const rows = useMemo(() => state.data || [], [state.data]);
  const stats = useMemo(() => {
    const upcoming = rows.filter((b) => b.status !== 'cancelled' && b.upcoming);
    return {
      upcoming: upcoming.length,
      value: upcoming.reduce((s, b) => s + (b.total || 0), 0),
      cancelled: rows.filter((b) => b.status === 'cancelled').length,
    };
  }, [rows]);

  const cancel = async (b) => {
    if (!window.confirm(`Cancel ${b.reference} for ${b.name}? The customer is emailed.`)) return;
    setBusyId(b.id);
    setError('');
    try {
      await api.post(`/bookings/${b.id}/cancel`);
      notify(`${b.reference} cancelled`);
      reload();
    } catch (err) {
      setError(readError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="stats">
        <div className="stat">
          <span className="eyebrow">Upcoming</span>
          <strong className="num">{stats.upcoming}</strong>
        </div>
        <div className="stat">
          <span className="eyebrow">Upcoming value</span>
          <strong className="num">{inr(stats.value)}</strong>
        </div>
        <div className="stat">
          <span className="eyebrow">Cancelled</span>
          <strong className="num">{stats.cancelled}</strong>
        </div>
      </div>
      <div className="admin__toolbar">
        <label className="sort">
          <span className="field__label">Show</span>
          <select className="select select--sm" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All bookings</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
        {state.status === 'refreshing' && <Spinner label="Refreshing" />}
      </div>
      {error && <Notice tone="danger" icon="alert">{error}</Notice>}
      {state.status === 'loading' && <div className="skeleton" style={{ height: 320, borderRadius: 'var(--r)' }} />}
      {state.status === 'error' && <ErrorState message={state.error.message} onRetry={reload} />}
      {state.data && rows.length === 0 && <EmptyState icon="ticket" title="No bookings yet" />}
      {state.data && rows.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Ref</th>
                <th scope="col">Customer</th>
                <th scope="col">Vehicle</th>
                <th scope="col">Dates</th>
                <th scope="col">Pickup</th>
                <th scope="col" className="num">
                  Total
                </th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td className="mono">{b.reference}</td>
                  <td>
                    <strong>{b.name}</strong>
                    <div className="muted">{b.email}</div>
                    {b.phone && <div className="muted">{b.phone}</div>}
                  </td>
                  <td>{b.vehicle ? `${b.vehicle.brand} ${b.vehicle.name}` : '—'}</td>
                  <td className="num nowrap">{fmtRange(b.start, b.end)}</td>
                  <td>{b.pickupLocation || '—'}</td>
                  <td className="num">{inr(b.total)}</td>
                  <td>
                    <span className={`badge ${b.status === 'cancelled' ? 'badge--danger' : b.upcoming ? 'badge--ok' : ''}`}>
                      {b.status === 'cancelled' ? 'Cancelled' : b.upcoming ? 'Confirmed' : 'Completed'}
                    </span>
                  </td>
                  <td>
                    {b.status !== 'cancelled' && b.upcoming && (
                      <button type="button" className="btn btn--danger btn--sm" onClick={() => cancel(b)} disabled={busyId === b.id}>
                        {busyId === b.id ? 'Cancelling…' : 'Cancel'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function FleetAdmin({ notify }) {
  const [state, reload] = useLoad('/vehicles/admin/all');
  const [editing, setEditing] = useState(null); // null | 'new' | vehicle
  const [error, setError] = useState('');
  const list = state.data || [];

  const retire = async (v) => {
    if (!window.confirm(`Remove ${v.brand} ${v.name} from the fleet?`)) return;
    setError('');
    try {
      const { data } = await api.delete(`/vehicles/${v.id}`);
      notify(data.retired ? `${v.name} retired (kept for booking history)` : `${v.name} deleted`);
      reload();
    } catch (err) {
      setError(readError(err).message);
    }
  };

  const reactivate = async (v) => {
    try {
      const fd = new FormData();
      fd.append('active', 'true');
      await api.put(`/vehicles/${v.id}`, fd);
      notify(`${v.name} is live again`);
      reload();
    } catch (err) {
      setError(readError(err).message);
    }
  };

  return (
    <>
      <div className="admin__toolbar">
        <p className="muted">{state.data ? `${list.filter((v) => v.active).length} live · ${list.filter((v) => !v.active).length} retired` : ' '}</p>
        <button type="button" className="btn btn--accent btn--sm" onClick={() => setEditing('new')}>
          <Icon name="plus" size={18} /> Add vehicle
        </button>
      </div>
      {error && <Notice tone="danger" icon="alert">{error}</Notice>}
      {state.status === 'loading' && <div className="skeleton" style={{ height: 320, borderRadius: 'var(--r)' }} />}
      {state.status === 'error' && <ErrorState message={state.error.message} onRetry={reload} />}
      {state.data && list.length === 0 && (
        <EmptyState icon="car" title="No vehicles yet" actions={<button type="button" className="btn" onClick={() => setEditing('new')}>Add the first one</button>} />
      )}
      {state.data && list.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Vehicle</th>
                <th scope="col">Type</th>
                <th scope="col" className="num">
                  Daily rate
                </th>
                <th scope="col">Locations</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((v) => (
                <tr key={v.id} className={v.active ? '' : 'row--off'}>
                  <td>
                    <div className="fleet-cell">
                      <Plate vehicle={v} className="fleet-cell__plate" />
                      <div>
                        <div className="muted">{v.brand}</div>
                        <strong>{v.name}</strong>
                      </div>
                    </div>
                  </td>
                  <td>
                    {v.category === 'bike' ? 'Bike' : 'Car'}
                    {v.bodyType ? ` · ${v.bodyType}` : ''}
                  </td>
                  <td className="num">{inr(v.price)}</td>
                  <td>{v.locations.length ? v.locations.join(', ') : 'All'}</td>
                  <td>
                    <span className={`badge ${v.active ? 'badge--ok' : ''}`}>{v.active ? 'Live' : 'Retired'}</span>
                    {v.featured && <span className="badge badge--accent admin__featured">Featured</span>}
                  </td>
                  <td className="nowrap">
                    <button type="button" className="btn btn--quiet btn--sm" onClick={() => setEditing(v)}>
                      <Icon name="edit" size={16} /> Edit
                    </button>
                    {v.active ? (
                      <button type="button" className="btn btn--quiet btn--sm" onClick={() => retire(v)}>
                        Remove
                      </button>
                    ) : (
                      <button type="button" className="btn btn--quiet btn--sm" onClick={() => reactivate(v)}>
                        Restore
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <VehicleForm
          vehicle={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(v, isNew) => {
            setEditing(null);
            notify(isNew ? `${v.name} added` : `${v.name} saved`);
            reload();
          }}
        />
      )}
    </>
  );
}

const TRANSMISSIONS = ['Manual', 'Automatic'];
const FUELS = ['Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG'];

function VehicleForm({ vehicle, onClose, onSaved }) {
  const meta = useMeta();
  const [form, setForm] = useState(() => ({
    category: vehicle?.category || 'car',
    name: vehicle?.name || '',
    brand: vehicle?.brand || '',
    bodyType: vehicle?.bodyType || '',
    price: vehicle?.price ? String(vehicle.price) : '',
    seats: vehicle?.seats ? String(vehicle.seats) : '',
    transmission: vehicle?.transmission || '',
    fuel: vehicle?.fuel || '',
    engine: vehicle?.engine || '',
    locations: vehicle?.locations || [],
    description: vehicle?.description || '',
    featured: !!vehicle?.featured,
  }));
  const [newCity, setNewCity] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(vehicle?.image ? imageUrl(vehicle.image) : null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const cities = [...new Set([...meta.locations, ...form.locations])].sort();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => () => file && preview?.startsWith('blob:') && URL.revokeObjectURL(preview), [file, preview]);

  const save = async () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Required';
    if (!form.brand.trim()) e.brand = 'Required';
    if (!(Number(form.price) > 0)) e.price = 'Enter a daily rate in rupees';
    if (form.category === 'bike' && Number(form.price) > 50000) e.price = 'That looks like a purchase price — enter the daily rate';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    setFormError('');
    const fd = new FormData();
    for (const [k, v] of Object.entries(form)) fd.append(k, Array.isArray(v) ? v.join(',') : v);
    if (file) fd.append('image', file);
    try {
      const { data } = vehicle ? await api.put(`/vehicles/${vehicle.id}`, fd) : await api.post('/vehicles', fd);
      onSaved(data, !vehicle);
    } catch (err) {
      const r = readError(err);
      setErrors(r.fields || {});
      setFormError(r.message);
      setSaving(false);
    }
  };

  return (
    <Sheet
      title={vehicle ? `Edit ${vehicle.name}` : 'Add a vehicle'}
      open
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn--accent btn--block" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : vehicle ? 'Save changes' : 'Add vehicle'}
          </button>
        </>
      }
    >
      <div className="vform">
        {formError && <Notice tone="danger" icon="alert">{formError}</Notice>}
        <Segmented
          label="Category"
          options={[
            { value: 'car', label: 'Car', icon: 'car' },
            { value: 'bike', label: 'Bike', icon: 'bike' },
          ]}
          value={form.category}
          onChange={(category) => setForm({ ...form, category })}
        />
        <div className="vform__row">
          <Field label="Brand" error={errors.brand}>
            {({ id, invalid }) => <input id={id} className="input" value={form.brand} onChange={set('brand')} aria-invalid={invalid} />}
          </Field>
          <Field label="Model" error={errors.name}>
            {({ id, invalid }) => <input id={id} className="input" value={form.name} onChange={set('name')} aria-invalid={invalid} />}
          </Field>
        </div>
        <div className="vform__row">
          <Field label="Daily rate (₹)" error={errors.price}>
            {({ id, invalid, describedBy }) => (
              <input id={id} className="input" inputMode="numeric" value={form.price} onChange={set('price')} aria-invalid={invalid} aria-describedby={describedBy} />
            )}
          </Field>
          <Field label="Body style" hint="SUV, Sedan, Superbike…">
            {({ id, describedBy }) => <input id={id} className="input" value={form.bodyType} onChange={set('bodyType')} aria-describedby={describedBy} />}
          </Field>
        </div>
        <div className="vform__row vform__row--3">
          <Field label="Seats">
            {({ id }) => <input id={id} className="input" inputMode="numeric" value={form.seats} onChange={set('seats')} />}
          </Field>
          <Field label="Transmission">
            {({ id }) => (
              <select id={id} className="select" value={form.transmission} onChange={set('transmission')}>
                <option value="">—</option>
                {TRANSMISSIONS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Fuel">
            {({ id }) => (
              <select id={id} className="select" value={form.fuel} onChange={set('fuel')}>
                <option value="">—</option>
                {FUELS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <Field label="Engine" hint="e.g. 1.5L turbo or 998 cc">
          {({ id, describedBy }) => <input id={id} className="input" value={form.engine} onChange={set('engine')} aria-describedby={describedBy} />}
        </Field>
        <fieldset className="filters__group">
          <legend className="field__label">Pickup cities</legend>
          <p className="field__hint">None selected means every location.</p>
          <div className="chips">
            {cities.map((c) => (
              <button
                key={c}
                type="button"
                className="chip"
                aria-pressed={form.locations.includes(c)}
                onClick={() =>
                  setForm({ ...form, locations: form.locations.includes(c) ? form.locations.filter((x) => x !== c) : [...form.locations, c] })
                }
              >
                {c}
              </button>
            ))}
          </div>
          <div className="vform__add">
            <label className="visually-hidden" htmlFor="new-city">
              Add a city
            </label>
            <input id="new-city" className="input" placeholder="Add a city" value={newCity} onChange={(e) => setNewCity(e.target.value)} />
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                const c = newCity.trim();
                if (c && !form.locations.includes(c)) setForm({ ...form, locations: [...form.locations, c] });
                setNewCity('');
              }}
            >
              Add
            </button>
          </div>
        </fieldset>
        <label className="check">
          <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
          <span>
            <strong>Feature on the homepage</strong>
            <span className="field__hint"> Used as the {form.category === 'bike' ? 'Bikes' : 'Cars'} hero photo.</span>
          </span>
        </label>
        <Field label="Description">
          {({ id }) => <textarea id={id} className="input textarea" rows={3} value={form.description} onChange={set('description')} />}
        </Field>
        <div className="field">
          <span className="field__label">Photo</span>
          <div className="vform__photo">
            <div className="plate vform__preview">
              {preview ? <img src={preview} alt="" /> : <div className="plate__fallback"><Icon name="image" size={40} /></div>}
            </div>
            <div>
              <label className="btn btn--ghost btn--sm vform__file">
                <Icon name="image" size={18} /> {preview ? 'Replace photo' : 'Upload photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="visually-hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f && f.size > 4 * 1024 * 1024) {
                      setErrors((er) => ({ ...er, image: 'Image must be under 4 MB' }));
                    } else if (f) {
                      setErrors((er) => ({ ...er, image: undefined }));
                      setFile(f);
                      setPreview(URL.createObjectURL(f));
                    }
                  }}
                />
              </label>
              <p className="field__hint">JPG, PNG or WebP up to 4 MB. It’s framed automatically to match the fleet and replaces any illustration.</p>
              {errors.image && <p className="field__error">{errors.image}</p>}
            </div>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
