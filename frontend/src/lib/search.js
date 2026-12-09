// Search criteria live in the URL so they survive refresh, sharing and the back button.
import { addDays, diffDays } from './format';

const KEY = 'carbook.search';
export const FILTER_KEYS = ['body', 'transmission', 'fuel', 'seats', 'maxPrice'];

export function readCriteria(params) {
  const get = (k) => params.get(k) || '';
  return {
    type: get('type') === 'bike' ? 'bike' : 'car',
    location: get('location'),
    start: get('start'),
    end: get('end'),
  };
}

export function readFilters(params) {
  const list = (k) => (params.get(k) ? params.get(k).split(',').filter(Boolean) : []);
  return {
    body: list('body'),
    transmission: list('transmission'),
    fuel: list('fuel'),
    seats: params.get('seats') || '',
    maxPrice: params.get('maxPrice') || '',
    sort: params.get('sort') || 'recommended',
  };
}

export function toQuery(obj) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) {
    if (Array.isArray(v)) {
      if (v.length) p.set(k, v.join(','));
    } else if (v !== undefined && v !== null && v !== '' && !(k === 'sort' && v === 'recommended')) {
      p.set(k, String(v));
    }
  }
  return p.toString();
}

export const criteriaQuery = (c) => toQuery({ type: c.type, location: c.location, start: c.start, end: c.end });

export function remember(criteria) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(criteria));
  } catch {
    /* ignore */
  }
}

export function recall() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
}

/** Default trip: pickup tomorrow, return two days later. */
export function defaultDates(today) {
  const start = addDays(today, 1);
  return { start, end: addDays(start, 2) };
}

/** Client-side mirror of the server's rules, for instant feedback. The server stays authoritative. */
export function validateDates(start, end, { today, limits }) {
  const errors = {};
  if (!start) errors.start = 'Choose a pickup date';
  else if (today && start < today) errors.start = 'Pickup date can’t be in the past';
  else if (today && limits && diffDays(today, start) > limits.maxAdvanceDays)
    errors.start = `Bookings open up to ${limits.maxAdvanceDays} days ahead`;
  if (!end) errors.end = 'Choose a return date';
  else if (start && end <= start) errors.end = 'Return date must be after pickup';
  else if (start && limits && diffDays(start, end) > limits.maxRentalDays)
    errors.end = `Rentals can be up to ${limits.maxRentalDays} days`;
  return errors;
}
