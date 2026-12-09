const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const Vehicle = require('../models/Vehicle');
const Booking = require('../models/Booking');
const config = require('../config');
const { normalize } = Vehicle;
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { validateRange, formatDay } = require('../lib/dates');
const { blockingByVehicle, upcomingRanges } = require('../lib/availability');
const { quote } = require('../lib/pricing');
const crypto = require('crypto');
const { makePlate, sniffImage } = require('../lib/images');

const router = express.Router();

/* ---------- uploads ---------- */
// Files stay in memory, are checked by their real contents (magic bytes) and re-encoded,
// then stored under a random name: in Vercel Blob in production, on local disk otherwise.
const MAX_UPLOAD = 4 * 1024 * 1024; // Vercel functions accept ~4.5 MB request bodies
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD, files: 1, fields: 30 },
});

async function processUpload(file) {
  if (process.env.VERCEL && !process.env.BLOB_READ_WRITE_TOKEN) {
    throw Object.assign(new Error('Photo uploads need a Vercel Blob store connected to this project. Save without a photo for now.'), {
      statusCode: 503,
    });
  }
  const format = await sniffImage(file.buffer);
  if (!format) throw Object.assign(new Error('Upload a JPG, PNG or WebP image'), { statusCode: 400 });
  const plate = await makePlate(file.buffer);
  const name = `${crypto.randomUUID()}.jpg`;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = require('@vercel/blob');
    const blob = await put(`vehicles/${name}`, plate, { access: 'public', contentType: 'image/jpeg', addRandomSuffix: false });
    return { image: blob.url, imageOriginal: null, illustrated: false };
  }
  const dest = path.join(config.imagesDir, 'plates', name);
  await fs.promises.mkdir(path.dirname(dest), { recursive: true });
  await fs.promises.writeFile(dest, plate);
  return { image: `/images/plates/${name}`, imageOriginal: null, illustrated: false };
}

/* ---------- helpers ---------- */
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function categoryFilter(category) {
  if (category === 'bike') return { $or: [{ category: 'bike' }, { category: { $exists: false }, type: /^bike$/i }] };
  if (category === 'car') return { $or: [{ category: 'car' }, { category: { $exists: false }, type: { $not: /^bike$/i } }] };
  return {};
}

function facetsFor(list) {
  const uniq = (key) => [...new Set(list.map((v) => v[key]).filter(Boolean))].sort();
  const prices = list.map((v) => v.price).filter((n) => Number.isFinite(n));
  return {
    bodyTypes: uniq('bodyType'),
    transmissions: uniq('transmission'),
    fuels: uniq('fuel'),
    seats: [...new Set(list.map((v) => v.seats).filter(Boolean))].sort((a, b) => a - b),
    price: prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null,
  };
}

/* ---------- GET /api/vehicles  (search) ---------- */
router.get('/', async (req, res, next) => {
  try {
    // Only accept plain strings from the query string (blocks `?location[$ne]=x` style operator injection).
    const q = Object.fromEntries(Object.entries(req.query).map(([k, v]) => [k, typeof v === 'string' ? v : '']));
    const category = ['car', 'bike'].includes(q.type) ? q.type : null;
    const filter = { active: { $ne: false }, ...categoryFilter(category) };
    const and = [];
    if (q.location) and.push({ $or: [{ locations: { $size: 0 } }, { locations: { $exists: false } }, { locations: q.location }] });
    if (q.q) {
      const re = new RegExp(escapeRegex(String(q.q).slice(0, 60)), 'i');
      and.push({ $or: [{ name: re }, { brand: re }] });
    }
    if (and.length) filter.$and = and;

    let list = (await Vehicle.find(filter).lean()).map(normalize);
    const facets = facetsFor(list); // facets reflect the category + location, before refinements

    const pick = (v) => (v ? String(v).split(',').filter(Boolean) : []);
    const bodies = pick(q.body);
    const trans = pick(q.transmission);
    const fuels = pick(q.fuel);
    const minSeats = Number(q.seats) || 0;
    const maxPrice = Number(q.maxPrice) || 0;
    if (bodies.length) list = list.filter((v) => bodies.includes(v.bodyType));
    if (trans.length) list = list.filter((v) => trans.includes(v.transmission));
    if (fuels.length) list = list.filter((v) => fuels.includes(v.fuel));
    if (minSeats) list = list.filter((v) => (v.seats || 0) >= minSeats);
    if (maxPrice) list = list.filter((v) => v.price <= maxPrice);

    let range = null;
    if (q.start || q.end) {
      const r = validateRange(q.start, q.end, config.pricing);
      if (r.error) return res.status(400).json({ error: r.error, field: r.field });
      range = r;
      const blocking = await blockingByVehicle(list.map((v) => v.id), r.start, r.end);
      list = list.map((v) => {
        const blocked = blocking.get(v.id) || [];
        return { ...v, available: blocked.length === 0, quote: quote(v, r.days) };
      });
    }

    const sort = q.sort || 'recommended';
    const byPrice = (dir) => (a, b) => dir * (a.price - b.price) || a.name.localeCompare(b.name);
    list.sort(sort === 'price_desc' ? byPrice(-1) : byPrice(1));
    if (range) list.sort((a, b) => Number(b.available) - Number(a.available)); // stable: available first

    return res.json({
      results: list,
      total: list.length,
      availableCount: range ? list.filter((v) => v.available).length : null,
      days: range ? range.days : null,
      facets,
    });
  } catch (err) {
    return next(err);
  }
});

/* ---------- generated illustration for vehicles without a photo ---------- */
const { illustrationFor, PAINTS } = require('../lib/illustrate');
router.get('/illustration.svg', (req, res) => {
  const c = req.query.c === 'bike' ? 'bike' : 'car';
  const b = typeof req.query.b === 'string' ? req.query.b.slice(0, 40) : '';
  const p = typeof req.query.p === 'string' && PAINTS[req.query.p] ? req.query.p : 'graphite';
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  res.send(illustrationFor({ category: c, bodyType: b }, p));
});

/* ---------- admin listing (includes inactive) ---------- */
router.get('/admin/all', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const list = (await Vehicle.find().sort({ createdAt: -1 }).lean()).map(normalize);
    res.json(list);
  } catch (err) {
    next(err);
  }
});

/* ---------- GET /api/vehicles/:id ---------- */
router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'This vehicle isn’t available any more' });
    const doc = await Vehicle.findById(req.params.id).lean();
    if (!doc || doc.active === false) return res.status(404).json({ error: 'This vehicle isn’t available any more' });
    const vehicle = normalize(doc);
    const payload = { vehicle, booked: await upcomingRanges(doc._id) };

    if (req.query.start || req.query.end) {
      const r = validateRange(String(req.query.start || ''), String(req.query.end || ''), config.pricing);
      if (r.error) {
        payload.dateError = { error: r.error, field: r.field };
      } else {
        const blocking = (await blockingByVehicle([doc._id], r.start, r.end)).get(String(doc._id));
        payload.availability = {
          start: formatDay(r.start),
          end: formatDay(r.end),
          available: blocking.length === 0,
          quote: quote(vehicle, r.days),
        };
      }
    }
    if (typeof req.query.location === 'string' && vehicle.locations.length && !vehicle.locations.includes(req.query.location)) {
      payload.locationMismatch = true;
    }
    return res.json(payload);
  } catch (err) {
    return next(err);
  }
});

/* ---------- admin create/update/delete ---------- */
function vehicleInput(body) {
  const out = {};
  const str = (k) => (body[k] !== undefined ? String(body[k]).trim() : undefined);
  for (const k of ['name', 'brand', 'description', 'engine']) if (str(k) !== undefined) out[k] = str(k);
  if (body.category !== undefined) out.category = body.category === 'bike' ? 'bike' : 'car';
  if (body.bodyType !== undefined) out.type = str('bodyType');
  if (body.price !== undefined) out.price = Number(body.price);
  if (body.seats !== undefined) out.seats = body.seats === '' ? undefined : Number(body.seats);
  for (const k of ['transmission', 'fuel']) if (body[k] !== undefined) out[k] = str(k) || undefined;
  if (body.locations !== undefined) {
    const raw = Array.isArray(body.locations) ? body.locations : String(body.locations).split(',');
    out.locations = raw.map((s) => s.trim()).filter(Boolean);
  }
  if (body.active !== undefined) out.active = body.active === true || body.active === 'true';
  if (body.featured !== undefined) out.featured = body.featured === true || body.featured === 'true';
  return out;
}

router.post('/', requireAuth, requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    const data = vehicleInput(req.body);
    if (req.file) Object.assign(data, await processUpload(req.file));
    const vehicle = await Vehicle.create(data);
    res.status(201).json(normalize(vehicle));
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Vehicle not found' });
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    const data = vehicleInput(req.body);
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined) vehicle.set(k, undefined);
      else vehicle.set(k, v);
    }
    if (req.file) Object.assign(vehicle, await processUpload(req.file));
    await vehicle.save();
    return res.json(normalize(vehicle));
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Vehicle not found' });
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    // Vehicles with booking history are retired, not erased, so past bookings keep their details.
    if (await Booking.exists({ vehicleId: vehicle._id })) {
      vehicle.active = false;
      await vehicle.save();
      return res.json({ message: 'Vehicle retired (it has booking history)', retired: true });
    }
    await vehicle.deleteOne();
    return res.json({ message: 'Vehicle deleted', retired: false });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
