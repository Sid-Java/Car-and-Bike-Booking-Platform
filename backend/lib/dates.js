// Day-granularity date helpers. Rentals are whole days: pickup on `start`, return on `end`.
// A booking occupies the half-open range [start, end). All dates are stored as UTC midnight.
const DAY = 24 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseDay(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) return null;
  return d;
}

function formatDay(date) {
  return new Date(date).toISOString().slice(0, 10);
}

// "Today" in India, since the service operates there.
function todayIST() {
  const now = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return parseDay(now.toISOString().slice(0, 10));
}

function addDays(date, n) {
  return new Date(date.getTime() + n * DAY);
}

function diffDays(start, end) {
  return Math.round((end.getTime() - start.getTime()) / DAY);
}

/**
 * Validate a pickup/return pair. Returns { start, end, days } or { error, field }.
 */
function validateRange(startStr, endStr, { maxRentalDays, maxAdvanceDays }) {
  if (!startStr) return { error: 'Choose a pickup date', field: 'start' };
  if (!endStr) return { error: 'Choose a return date', field: 'end' };
  const start = parseDay(startStr);
  const end = parseDay(endStr);
  if (!start) return { error: 'Pickup date is not a valid date', field: 'start' };
  if (!end) return { error: 'Return date is not a valid date', field: 'end' };
  const today = todayIST();
  if (start < today) return { error: 'Pickup date can’t be in the past', field: 'start' };
  if (diffDays(today, start) > maxAdvanceDays) {
    return { error: `Bookings open up to ${maxAdvanceDays} days ahead`, field: 'start' };
  }
  if (end <= start) return { error: 'Return date must be after the pickup date', field: 'end' };
  const days = diffDays(start, end);
  if (days > maxRentalDays) return { error: `Rentals can be up to ${maxRentalDays} days`, field: 'end' };
  return { start, end, days };
}

module.exports = { DAY, parseDay, formatDay, todayIST, addDays, diffDays, validateRange };
