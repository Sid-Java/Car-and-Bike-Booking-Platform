const router = require('express').Router();
const Vehicle = require('../models/Vehicle');
const config = require('../config');
const { formatDay, todayIST } = require('../lib/dates');

// Everything the search UI needs to render honest controls: real locations and booking limits.
router.get('/', async (_req, res, next) => {
  try {
    const vehicles = await Vehicle.find({ active: { $ne: false } }).select('locations category type').lean();
    const locations = [...new Set(vehicles.flatMap((v) => v.locations || []))].sort();
    const counts = vehicles.reduce(
      (acc, v) => {
        const cat = v.category || ((v.type || '').toLowerCase() === 'bike' ? 'bike' : 'car');
        acc[cat] += 1;
        return acc;
      },
      { car: 0, bike: 0 }
    );
    res.json({
      locations,
      counts,
      today: formatDay(todayIST()),
      limits: { maxRentalDays: config.pricing.maxRentalDays, maxAdvanceDays: config.pricing.maxAdvanceDays },
      currency: config.pricing.currency,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
