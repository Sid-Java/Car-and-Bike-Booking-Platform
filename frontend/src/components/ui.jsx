import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import { imageUrl } from '../lib/api';
import { inr } from '../lib/format';

/* Labeled form field with hint + error, wired up for screen readers. */
export function Field({ label, hint, error, icon, children, className = '', labelHidden = false }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined;
  const control = typeof children === 'function' ? children({ id, describedBy, invalid: !!error }) : children;
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id} className={labelHidden ? 'visually-hidden' : 'field__label'}>
        {label}
      </label>
      <div className="field__control">
        {icon && <Icon name={icon} className="field__icon" />}
        {control}
      </div>
      {hint && !error && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="field__error" role="alert">
          <Icon name="alert" size={16} />
          {error}
        </p>
      )}
    </div>
  );
}

/* Radio-group style segmented switch with a sliding thumb. */
export function Segmented({ label, options, value, onChange, size, tone, className = '' }) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const refs = useRef([]);
  const onKeyDown = (e) => {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (index + dir + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`segmented ${size === 'lg' ? 'segmented--lg' : ''} ${tone === 'plate' ? 'segmented--on-plate' : ''} ${className}`}
      style={{ '--count': options.length, '--index': index }}
      onKeyDown={onKeyDown}
    >
      <span className="segmented__thumb" aria-hidden="true" />
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => (refs.current[i] = el)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className="segmented__option"
          onClick={() => onChange(o.value)}
        >
          {o.icon && <Icon name={o.icon} size={20} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* Vehicle photo on a dark plate, with a graceful fallback. */
export function Plate({ vehicle, className = '', sizes, eager = false, children }) {
  const src = imageUrl(vehicle?.image);
  const [shown, setShown] = useState({ src, loaded: false, failed: !src });
  // Reset when the photo changes (done during render so a cached image's load event can't be overwritten).
  if (shown.src !== src) setShown({ src, loaded: false, failed: !src });
  const markLoaded = () => setShown((s) => (s.loaded ? s : { ...s, loaded: true }));
  return (
    <div className={`plate ${className}`}>
      {!shown.failed && (
        <img
          key={src}
          ref={(el) => {
            if (el && el.complete && el.naturalWidth > 0) markLoaded();
          }}
          src={src}
          alt={vehicle ? `${vehicle.illustrated ? 'Illustration of ' : ''}${vehicle.brand} ${vehicle.name}` : ''}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          sizes={sizes}
          data-loaded={shown.loaded}
          onLoad={markLoaded}
          onError={() => setShown((s) => ({ ...s, failed: true }))}
        />
      )}
      {shown.failed && (
        <div className="plate__fallback" aria-hidden="true">
          <Icon name={vehicle?.category === 'bike' ? 'bike' : 'car'} size={56} strokeWidth={1.2} />
        </div>
      )}
      {vehicle?.illustrated && !shown.failed && (
        <span className="plate__note" aria-hidden="true">
          Illustration
        </span>
      )}
      {children}
    </div>
  );
}

export function Price({ amount, unit = 'day', className = '' }) {
  return (
    <span className={`price ${className}`}>
      <span className="price__amount">{inr(amount)}</span>
      {unit && <span className="price__unit">/{unit}</span>}
    </span>
  );
}

export function SpecList({ vehicle, compact = false }) {
  const items = [
    vehicle.seats && { icon: 'seat', text: `${vehicle.seats} ${vehicle.seats === 1 ? 'seat' : 'seats'}` },
    vehicle.transmission && { icon: 'gear', text: vehicle.transmission },
    vehicle.fuel && { icon: 'fuel', text: vehicle.fuel },
    !compact && vehicle.engine && { icon: 'bolt', text: vehicle.engine },
  ].filter(Boolean);
  if (!items.length) return null;
  return (
    <ul className="specs" aria-label="Specifications">
      {items.map((it) => (
        <li key={it.icon}>
          <Icon name={it.icon} size={16} />
          {it.text}
        </li>
      ))}
    </ul>
  );
}

export function Breakdown({ quote }) {
  if (!quote) return null;
  return (
    <dl className="breakdown">
      {quote.lines.map((l) => (
        <div className="breakdown__row" key={l.key}>
          <dt>{l.label}</dt>
          <dd>{inr(l.amount)}</dd>
        </div>
      ))}
      <div className="breakdown__total">
        <dt>Total</dt>
        <dd>{inr(quote.total)}</dd>
      </div>
    </dl>
  );
}

export function Spinner({ label = 'Loading' }) {
  return <span className="spinner" role="status" aria-label={label} />;
}

export function EmptyState({ icon = 'search', title, children, actions }) {
  return (
    <div className="state page-enter">
      <span className="state__icon">
        <Icon name={icon} size={28} />
      </span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {actions && <div className="state__actions">{actions}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <EmptyState
      icon="alert"
      title="That didn’t load"
      actions={
        onRetry && (
          <button type="button" className="btn btn--ghost" onClick={onRetry}>
            <Icon name="refresh" size={18} /> Try again
          </button>
        )
      }
    >
      {message}
    </EmptyState>
  );
}

export function Notice({ tone = '', icon = 'info', children, className = '' }) {
  return (
    <div className={`notice ${tone ? `notice--${tone}` : ''} ${className}`} role={tone === 'danger' ? 'alert' : undefined}>
      <Icon name={icon} size={18} />
      <div>{children}</div>
    </div>
  );
}

/* Accessible dialog: bottom sheet on phones, centered dialog on larger screens. */
export function Sheet({ title, open, onClose, children, footer }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const el = ref.current;
    const focusables = () =>
      el.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])');
    focusables()[0]?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const list = Array.from(focusables());
        if (!list.length) return;
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <>
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref}>
        <div className="sheet__head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="sheet__body">{children}</div>
        {footer && <div className="sheet__foot">{footer}</div>}
      </div>
    </>,
    document.body
  );
}

export function Toast({ message, onDone, duration = 3200 }) {
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(onDone, duration);
    return () => clearTimeout(t);
  }, [message, onDone, duration]);
  if (!message) return null;
  return createPortal(
    <div className="toast" role="status">
      <Icon name="check" size={18} />
      {message}
    </div>,
    document.body
  );
}
