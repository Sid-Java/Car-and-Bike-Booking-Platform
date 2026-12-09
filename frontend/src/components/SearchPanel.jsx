import { useState } from 'react';
import { Field, Segmented } from './ui';
import Icon from './Icon';
import { useMeta } from '../context/MetaContext';
import { addDays, diffDays, plural } from '../lib/format';
import { validateDates } from '../lib/search';
import { TYPE_OPTIONS } from '../lib/options';


/**
 * Vehicle type + location + dates. Controlled: parent owns `value`.
 * variant="hero" (homepage, large) | "bar" (results/edit, compact)
 */
export default function SearchPanel({ value, onChange, onSubmit, variant = 'hero', submitLabel = 'Search', showType = true, busy }) {
  const meta = useMeta();
  const [touched, setTouched] = useState(false);
  const errors = touched ? validateDates(value.start, value.end, meta) : {};
  const days = value.start && value.end && value.end > value.start ? diffDays(value.start, value.end) : null;
  const maxStart = addDays(meta.today, meta.limits?.maxAdvanceDays ?? 180);

  const setStart = (start) => {
    // Keep the trip length when pickup moves past (or onto) the return date.
    const length = days || 2;
    const end = !value.end || (start && value.end <= start) ? (start ? addDays(start, length) : value.end) : value.end;
    onChange({ start, end });
  };

  const submit = (e) => {
    e.preventDefault();
    setTouched(true);
    const errs = validateDates(value.start, value.end, meta);
    if (Object.keys(errs).length) {
      document.getElementById(errs.start ? `${variant}-start` : `${variant}-end`)?.focus();
      return;
    }
    onSubmit(value);
  };

  return (
    <form className={`search search--${variant}`} onSubmit={submit} noValidate aria-label="Search vehicles">
      {showType && (
        <Segmented
          label="Vehicle type"
          options={TYPE_OPTIONS}
          value={value.type}
          onChange={(type) => onChange({ type })}
          size={variant === 'hero' ? 'lg' : undefined}
          className="search__type"
        />
      )}
      <div className="search__fields">
        {meta.locations.length > 0 && (
          <Field label="Pickup location" icon="pin" className="search__location">
            {({ id }) => (
              <select id={id} className="select" value={value.location} onChange={(e) => onChange({ location: e.target.value })}>
                <option value="">Any location</option>
                {meta.locations.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        <div className="search__dates">
          <Field label="Pickup date" error={errors.start}>
            {({ describedBy, invalid }) => (
              <input
                id={`${variant}-start`}
                className="input"
                type="date"
                value={value.start}
                min={meta.today}
                max={maxStart}
                required
                aria-invalid={invalid}
                aria-describedby={describedBy}
                onChange={(e) => setStart(e.target.value)}
              />
            )}
          </Field>
          <Field label="Return date" error={errors.end}>
            {({ describedBy, invalid }) => (
              <input
                id={`${variant}-end`}
                className="input"
                type="date"
                value={value.end}
                min={value.start ? addDays(value.start, 1) : addDays(meta.today, 1)}
                max={value.start ? addDays(value.start, meta.limits?.maxRentalDays ?? 30) : undefined}
                required
                aria-invalid={invalid}
                aria-describedby={describedBy}
                onChange={(e) => onChange({ end: e.target.value })}
              />
            )}
          </Field>
        </div>
        <div className="search__submit">
          <button type="submit" className="btn btn--accent btn--lg btn--block" disabled={busy}>
            <Icon name="search" size={20} />
            {submitLabel}
          </button>
          {days && !errors.end && <p className="search__days num">{plural(days, 'day')}</p>}
        </div>
      </div>
    </form>
  );
}
