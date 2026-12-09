// Central runtime configuration. Everything here can be overridden with env vars.
const path = require('path');

const toList = (value, fallback) =>
  (value ? value.split(',') : fallback).map((s) => s.trim()).filter(Boolean);

const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
  corsOrigins: toList(process.env.FRONTEND_URL, ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:4173']),
  imagesDir: path.join(__dirname, '..', 'images'),

  // Mail: "smtp" sends through Gmail (EMAIL_USER / EMAIL_PASS); "log" prints emails to the console.
  // Defaults to "log" whenever credentials are missing, so dev/test never sends real email.
  mailMode: process.env.MAIL_MODE || (process.env.EMAIL_USER && process.env.EMAIL_PASS ? 'smtp' : 'log'),

  // Pricing. The per-day rate lives on each vehicle (Vehicle.price).
  // Optional extras are configured here so the quote, checkout and confirmation all share one source.
  pricing: {
    currency: 'INR',
    // Percentage-based fee lines, e.g. PRICING_FEES="GST:18" or "Service fee:5,GST:18". Empty by default.
    fees: toList(process.env.PRICING_FEES, [])
      .map((entry) => {
        const [label, pct] = entry.split(':');
        return { label: label.trim(), percent: Number(pct) };
      })
      .filter((f) => f.label && Number.isFinite(f.percent) && f.percent > 0),
    maxRentalDays: Number(process.env.MAX_RENTAL_DAYS) || 30,
    maxAdvanceDays: Number(process.env.MAX_ADVANCE_DAYS) || 180,
  },
};

// Refuse to run production with missing or guessable signing secrets.
if (config.env === 'production') {
  for (const [name, value] of [['JWT_SECRET', process.env.JWT_SECRET], ['JWT_REFRESH_SECRET', process.env.JWT_REFRESH_SECRET]]) {
    if (!value || value.length < 32) throw new Error(`${name} must be set to a random string of at least 32 characters`);
  }
  if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must differ');
}

module.exports = config;
