// Serverless entry (used by api/index.js on Vercel): the Express API, with one database connection reused per instance.
const mongoose = require('mongoose');
const config = require('./config');
const { createApp } = require('./app');
const { syncFleet, ensureAdmin } = require('./lib/fleetSync');

let app;
let ready;

async function init() {
  if (!config.mongoUri) throw new Error('MONGODB_URI is not set');
  if (!config.jwtSecret) throw new Error('JWT_SECRET is not set');
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 5 });
  }
  await syncFleet({ log: console.log }).catch((e) => console.error('Fleet sync failed:', e.message));
  await ensureAdmin().catch((e) => console.error('Admin bootstrap failed:', e.message));
}

module.exports = async (req, res) => {
  app ||= createApp();
  try {
    ready ||= init();
    await ready;
  } catch (err) {
    ready = null; // retry on the next request
    console.error('API init failed:', err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    return res.end(JSON.stringify({ error: 'Carbook is temporarily unavailable. Please try again in a minute.' }));
  }
  return app(req, res);
};
