#!/usr/bin/env node
// Generates vehicle plates and illustrations. Usage: node backend/scripts/build-assets.js [outDir]
const path = require('path');
const { buildAssets } = require('../lib/assets');

const outDir = path.resolve(process.argv[2] || path.join(__dirname, '..', 'images'));
buildAssets({ outDir, log: console.log }).catch((err) => {
  console.error(err);
  process.exit(1);
});
