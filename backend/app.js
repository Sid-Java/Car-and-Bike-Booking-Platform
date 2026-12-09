const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const config = require('./config');
const { requestLogger } = require('./middleware/logger');
const { errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // one hop: the platform proxy (Vercel / Render) that sets X-Forwarded-For

  // Security headers on every response. The same policy is mirrored in vercel.json for static files.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          // Add the exact Blob host (e.g. https://abc123.public.blob.vercel-storage.com) once a store is connected.
          imgSrc: ["'self'", 'data:', 'blob:', ...(process.env.BLOB_PUBLIC_ORIGIN ? [process.env.BLOB_PUBLIC_ORIGIN] : [])],
          fontSrc: ["'self'"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: [],
        },
      },
      strictTransportSecurity: { maxAge: 63072000, includeSubDomains: true },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    next();
  });

  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  if (config.env !== 'test') app.use(requestLogger);
  // API responses are per-user; never let a shared cache keep them.
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

  app.use('/api/auth', require('./routes/authRoutes'));
  app.use('/api/meta', require('./routes/meta'));
  app.use('/api/vehicles', require('./routes/vehicles'));
  app.use('/api/bookings', require('./routes/bookings').router);

  // Only vehicle photos are public. (Previously the whole backend folder, source included, was served.)
  app.use('/images', express.static(config.imagesDir, { maxAge: '7d', fallthrough: true, index: false, dotfiles: 'deny' }));

  // Serve the built frontend when it sits next to the backend (single-host deploys).
  const dist = path.join(__dirname, '..', 'frontend', 'dist');
  if (config.env === 'production' && fs.existsSync(dist)) {
    app.use(express.static(dist, { maxAge: '1h' }));
    app.get(/^\/(?!api|images|health).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use(errorHandler);
  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  return app;
}

module.exports = { createApp };
