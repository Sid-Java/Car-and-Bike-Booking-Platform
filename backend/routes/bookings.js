const express = require('express');
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Vehicle = require('../models/Vehicle');
const User = require('../models/User');
const config = require('../config');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { validateRange, formatDay, todayIST } = require('../lib/dates');
const { blockingByVehicle, rangeOf, overlaps } = require('../lib/availability');
const { quote } = require('../lib/pricing');
const sendEmail = require('../utils/sendEmail');
const { bookingConfirmationEmail, bookingCancellationEmail } = require('../utils/emailTemplates');

const router = express.Router();
const PHONE_RE = /^[6-9]\d{9}$/; // Indian mobile numbers

function present(b, { admin = false } = {}) {
  const r = rangeOf(b);
  const v = b.vehicleId && b.vehicleId._id ? Vehicle.normalize(b.vehicleId) : null;
  const today = todayIST();
  return {
    id: String(b._id),
    reference: b.reference || `CB-${String(b._id).slice(-6).toUpperCase()}`,
    status: b.status || 'confirmed',
    vehicle: v,
    pickupLocation: b.pickupLocation || null,
    start: r ? formatDay(r.start) : null,
    end: r ? formatDay(r.end) : null,
    days: b.days || (r ? 1 : null),
    rate: b.rate ?? v?.price ?? null,
    lines: b.lines?.length ? b.lines : [{ key: 'rental', label: 'Rental', amount: b.total ?? b.price ?? 0 }],
    total: b.total ?? b.price ?? 0,
    name: b.name,
    phone: b.phone,
    email: b.email,
    createdAt: b.createdAt || null,
    cancellable: (b.status || 'confirmed') === 'confirmed' && !!r && r.start > today,
    upcoming: !!r && r.end > today,
    ...(admin ? { user: b.user ? String(b.user) : null } : {}),
  };
}

/* ---------- POST /api/bookings/quote ---------- */
router.post('/quote', async (req, res, next) => {
  try {
    const { vehicleId, start, end } = req.body;
    if (!mongoose.isValidObjectId(vehicleId)) return res.status(400).json({ error: 'Unknown vehicle' });
    const vehicle = await Vehicle.findById(vehicleId).lean();
    if (!vehicle || vehicle.active === false) return res.status(404).json({ error: 'This vehicle isn’t available any more' });
    const r = validateRange(start, end, config.pricing);
    if (r.error) return res.status(400).json({ error: r.error, field: r.field });
    const blocking = (await blockingByVehicle([vehicle._id], r.start, r.end)).get(String(vehicle._id));
    return res.json({ available: blocking.length === 0, quote: quote(Vehicle.normalize(vehicle), r.days) });
  } catch (err) {
    return next(err);
  }
});

/* ---------- POST /api/bookings ---------- */
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { vehicleId, start, end } = req.body;
    const name = String(req.body.name || '').trim();
    const phone = String(req.body.phone || '').replace(/[\s-]/g, '').replace(/^\+?91/, '');
    const pickupLocation = String(req.body.location || '').trim();

    const fields = {};
    if (name.length < 2) fields.name = 'Enter the driver’s full name';
    if (!PHONE_RE.test(phone)) fields.phone = 'Enter a 10-digit Indian mobile number';
    const r = validateRange(start, end, config.pricing);
    if (r.error) fields[r.field] = r.error;
    if (!mongoose.isValidObjectId(vehicleId)) return res.status(400).json({ error: 'Unknown vehicle' });

    const vehicleDoc = await Vehicle.findById(vehicleId);
    if (!vehicleDoc || vehicleDoc.active === false) return res.status(404).json({ error: 'This vehicle isn’t available any more' });
    const vehicle = Vehicle.normalize(vehicleDoc);
    if (vehicle.locations.length) {
      if (!pickupLocation) fields.location = 'Choose a pickup location';
      else if (!vehicle.locations.includes(pickupLocation)) fields.location = `Not available in ${pickupLocation}`;
    }
    if (Object.keys(fields).length) return res.status(400).json({ error: 'Check the highlighted fields', fields });

    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ error: 'Please sign in again' });

    const blocking = (await blockingByVehicle([vehicle.id], r.start, r.end)).get(vehicle.id);
    if (blocking.length) {
      return res.status(409).json({ error: 'Someone just booked these dates. Pick different dates or another vehicle.', code: 'UNAVAILABLE' });
    }

    const q = quote(vehicle, r.days);
    const booking = await Booking.create({
      reference: Booking.newReference(),
      user: user._id,
      vehicleId: vehicle.id,
      name,
      email: user.email,
      phone,
      pickupLocation: pickupLocation || null,
      startDate: r.start,
      endDate: r.end,
      days: r.days,
      rate: q.rate,
      lines: q.lines,
      total: q.total,
    });

    // Guard against a race between two simultaneous checkouts: the earliest booking wins.
    const rivals = await Booking.find({
      vehicleId: vehicle.id,
      status: 'confirmed',
      startDate: { $lt: r.end },
      endDate: { $gt: r.start },
    })
      .sort({ _id: 1 })
      .select('_id')
      .lean();
    if (rivals.length > 1 && String(rivals[0]._id) !== String(booking._id)) {
      await Booking.deleteOne({ _id: booking._id });
      return res.status(409).json({ error: 'Someone just booked these dates. Pick different dates or another vehicle.', code: 'UNAVAILABLE' });
    }

    if (!user.phone) {
      user.phone = phone;
      await user.save();
    }

    const { subject, html } = bookingConfirmationEmail(booking, vehicle);
    sendEmail(user.email, subject, html).catch((e) => console.error('Confirmation email failed:', e.message));

    await booking.populate('vehicleId');
    return res.status(201).json(present(booking.toObject()));
  } catch (err) {
    return next(err);
  }
});

/* ---------- GET /api/bookings/mine ---------- */
router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).lean();
    if (!user) return res.status(401).json({ error: 'Please sign in again' });
    // Older bookings were linked by email only.
    const docs = await Booking.find({ $or: [{ user: user._id }, { user: { $exists: false }, email: user.email }] })
      .populate('vehicleId')
      .sort({ startDate: -1, createdAt: -1 })
      .lean();
    return res.json(docs.map((b) => present(b)));
  } catch (err) {
    return next(err);
  }
});

async function loadOwned(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: 'Booking not found' });
    return null;
  }
  const booking = await Booking.findById(req.params.id).populate('vehicleId');
  if (!booking) {
    res.status(404).json({ error: 'Booking not found' });
    return null;
  }
  const isAdmin = req.user.role === 'admin';
  const user = isAdmin ? null : await User.findById(req.user.id).lean();
  const owns =
    isAdmin ||
    (user && ((booking.user && String(booking.user) === String(user._id)) || (!booking.user && booking.email === user.email)));
  if (!owns) {
    res.status(404).json({ error: 'Booking not found' });
    return null;
  }
  return booking;
}

/* ---------- GET /api/bookings/:id ---------- */
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const booking = await loadOwned(req, res);
    if (booking) res.json(present(booking.toObject(), { admin: req.user.role === 'admin' }));
  } catch (err) {
    next(err);
  }
});

/* ---------- POST /api/bookings/:id/cancel ---------- */
router.post('/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    const booking = await loadOwned(req, res);
    if (!booking) return undefined;
    const view = present(booking.toObject());
    if (view.status === 'cancelled') return res.status(409).json({ error: 'This booking is already cancelled' });
    if (!view.cancellable && req.user.role !== 'admin') {
      return res.status(409).json({ error: 'Bookings can be cancelled until the day before pickup' });
    }
    booking.status = 'cancelled';
    booking.cancelledAt = new Date();
    await booking.save();

    const vehicle = booking.vehicleId ? Vehicle.normalize(booking.vehicleId) : null;
    const { subject, html } = bookingCancellationEmail(
      { ...booking.toObject(), startDate: view.start && new Date(view.start), endDate: view.end && new Date(view.end) },
      vehicle
    );
    sendEmail(booking.email, subject, html).catch((e) => console.error('Cancellation email failed:', e.message));
    return res.json(present(booking.toObject()));
  } catch (err) {
    return next(err);
  }
});

/* ---------- admin: GET /api/bookings ---------- */
router.get('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status === 'cancelled') filter.status = 'cancelled';
    if (req.query.status === 'confirmed') filter.status = { $ne: 'cancelled' };
    const docs = await Booking.find(filter).populate('vehicleId').sort({ createdAt: -1, _id: -1 }).lean();
    res.json(docs.map((b) => present(b, { admin: true })));
  } catch (err) {
    next(err);
  }
});

// Kept for older clients: admin hard-delete.
router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const deleted = await Booking.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Booking not found' });
    return res.json({ message: 'Booking deleted' });
  } catch (err) {
    return next(err);
  }
});

module.exports = { router, present, overlaps };
