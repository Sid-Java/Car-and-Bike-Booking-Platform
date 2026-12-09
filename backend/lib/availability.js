// Which bookings block a vehicle for a date range, across new and legacy booking shapes.
const Booking = require('../models/Booking');
const { parseDay, addDays, formatDay, todayIST } = require('./dates');

// Legacy bookings stored a single day in `bookingDate` (sometimes a full Date string).
function legacyRange(b) {
  if (!b.bookingDate) return null;
  let start = parseDay(String(b.bookingDate).slice(0, 10));
  if (!start) {
    const d = new Date(b.bookingDate);
    if (Number.isNaN(d.getTime())) return null;
    start = parseDay(d.toISOString().slice(0, 10));
  }
  return { start, end: addDays(start, 1) };
}

function rangeOf(b) {
  if (b.startDate && b.endDate) return { start: new Date(b.startDate), end: new Date(b.endDate) };
  return legacyRange(b);
}

const overlaps = (a, b) => a.start < b.end && a.end > b.start;

/** Map of vehicleId -> array of blocking ranges that overlap [start, end). */
async function blockingByVehicle(vehicleIds, start, end, { excludeId } = {}) {
  const ids = vehicleIds.map(String);
  const filter = {
    vehicleId: { $in: ids },
    status: { $ne: 'cancelled' },
    $or: [
      { startDate: { $lt: end }, endDate: { $gt: start } },
      { startDate: { $exists: false } },
    ],
  };
  if (excludeId) filter._id = { $ne: excludeId };
  const docs = await Booking.find(filter).select('vehicleId startDate endDate bookingDate').lean();
  const map = new Map(ids.map((id) => [id, []]));
  const want = { start, end };
  for (const b of docs) {
    const r = rangeOf(b);
    if (r && overlaps(r, want)) map.get(String(b.vehicleId)).push(r);
  }
  return map;
}

/** Upcoming booked ranges for one vehicle (no personal data), for display on the details page. */
async function upcomingRanges(vehicleId, limit = 12) {
  const today = todayIST();
  const docs = await Booking.find({ vehicleId, status: { $ne: 'cancelled' } })
    .select('startDate endDate bookingDate')
    .lean();
  return docs
    .map(rangeOf)
    .filter((r) => r && r.end > today)
    .sort((a, b) => a.start - b.start)
    .slice(0, limit)
    .map((r) => ({ start: formatDay(r.start), end: formatDay(r.end) }));
}

module.exports = { blockingByVehicle, upcomingRanges, rangeOf, overlaps };
