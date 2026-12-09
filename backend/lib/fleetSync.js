// Brings any database (empty, legacy or current) up to the current fleet without deleting anything.
// Runs once per fleet version: the version is stored in the `settings` collection.
const mongoose = require('mongoose');
const Vehicle = require('../models/Vehicle');
const Booking = require('../models/Booking');
const User = require('../models/User');
const { vehicles: FLEET } = require('../scripts/seed-data');
const { imagePathFor } = require('./assets');
const { rangeOf } = require('./availability');
const { diffDays } = require('./dates');

const FLEET_VERSION = 3;
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

async function syncFleet({ log = () => {} } = {}) {
  const settings = mongoose.connection.db.collection('settings');
  const state = await settings.findOne({ _id: 'fleet' });
  if (state && state.version >= FLEET_VERSION) return { skipped: true };
  // Only one instance syncs at a time (cold starts can overlap).
  const now = new Date();
  try {
    await settings.updateOne(
      { _id: 'fleet-lock', $or: [{ until: { $lt: now } }, { until: { $exists: false } }] },
      { $set: { until: new Date(now.getTime() + 60000) } },
      { upsert: true }
    );
  } catch (err) {
    if (err.code === 11000) return { skipped: true, locked: true };
    throw err;
  }

  const existing = await Vehicle.find();
  let added = 0;
  let updated = 0;

  for (const spec of FLEET) {
    // Old records sometimes repeat the brand in the name ("Kawasaki Ninja H2").
    const full = norm(`${spec.brand}${spec.name}`);
    const match =
      existing.find((v) => norm(v.brand) === norm(spec.brand) && (norm(v.name) === norm(spec.name) || norm(v.name) === full)) ||
      existing.find((v) => norm(v.name) === full) ||
      existing.find((v) => norm(v.name).endsWith(norm(spec.name)) && norm(v.brand) === norm(spec.brand));
    const fields = {
      category: spec.category,
      type: spec.type,
      seats: spec.seats,
      transmission: spec.transmission,
      fuel: spec.fuel,
      engine: spec.engine,
      description: spec.description,
      locations: spec.locations,
    };
    if (!match) {
      await Vehicle.create({
        ...fields,
        name: spec.name,
        brand: spec.brand,
        price: spec.price,
        image: imagePathFor(spec),
        illustrated: !spec.image,
        featured: !!spec.featured,
      });
      added += 1;
      continue;
    }
    // Fill gaps only; never overwrite what an admin has set.
    const set = {};
    for (const [k, v] of Object.entries(fields)) {
      const cur = match.get(k);
      const empty = cur === undefined || cur === null || cur === '' || (Array.isArray(cur) && cur.length === 0);
      const legacyType = k === 'type' && ['car', 'bike'].includes(String(cur || '').toLowerCase());
      if ((empty || legacyType) && v !== undefined) set[k] = v;
    }
    // Old bike records stored showroom prices (e.g. ₹79,00,000) as the daily rate.
    if (spec.category === 'bike' && match.price > 50000) set.price = spec.price;
    if (spec.image && (!match.image || !String(match.image).includes('/plates/') && !/^https?:/.test(match.image))) {
      set.image = imagePathFor(spec);
    }
    if (match.featured === undefined && spec.featured) set.featured = true;
    if (Object.keys(set).length) {
      match.set(set);
      await match.save({ validateBeforeSave: false });
      updated += 1;
    }
  }

  // Legacy single-day bookings → date ranges with references.
  for (const b of await Booking.find({ startDate: { $exists: false } })) {
    const r = rangeOf(b);
    if (!r) continue;
    await Booking.updateOne(
      { _id: b._id },
      {
        $set: {
          reference: b.reference || Booking.newReference(),
          startDate: r.start,
          endDate: r.end,
          days: diffDays(r.start, r.end),
          total: b.total ?? b.price,
          rate: b.rate ?? b.price,
          status: b.status || 'confirmed',
        },
      }
    );
  }

  await settings.updateOne({ _id: 'fleet' }, { $set: { version: FLEET_VERSION, syncedAt: new Date() } }, { upsert: true });
  await settings.deleteOne({ _id: 'fleet-lock' });
  log(`Fleet synced: ${added} added, ${updated} updated`);
  return { added, updated };
}

/** Create the first admin from ADMIN_EMAIL / ADMIN_PASSWORD if that account doesn't exist yet. */
async function ensureAdmin({ email = process.env.ADMIN_EMAIL, password = process.env.ADMIN_PASSWORD } = {}) {
  if (!email || !password || password.length < 12) return false;
  const lower = email.toLowerCase();
  if (await User.exists({ email: lower })) return false;
  await new User({ name: 'Admin', email: lower, password, role: 'admin' }).save();
  return true;
}

module.exports = { syncFleet, ensureAdmin, FLEET_VERSION };
