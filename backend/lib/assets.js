// Builds the fleet's display images: framed plates for real photos and illustrations
// for models without one. Runs locally (seed / dev) and during the Vercel build.
const path = require('path');
const fs = require('fs');
const { vehicles } = require('../scripts/seed-data');
const { makePlate, renderSvg } = require('./images');
const { illustrationFor } = require('./illustrate');

// Where original photos live in the public repo, used when they aren't on disk (e.g. in a Vercel build).
const RAW_BASE = process.env.ASSET_SOURCE_URL || 'https://raw.githubusercontent.com/Sid-Java/Car-and-Bike-Booking-Platform/main';
const REMOTE_PATHS = { 'thar.jpg': 'frontend/images/thar.jpg' };
const LEGACY_UPLOADS = ['image-1752999007392-52507379.jpg', 'image-1753165284818-619109169.jpg'];

const slug = (v) => `${v.brand} ${v.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/** Path (under /images) each seed vehicle should display. */
function imagePathFor(v) {
  if (v.image) return `/images/plates/${path.basename(v.image, path.extname(v.image))}.jpg`;
  return `/images/plates/gen-${slug(v)}.jpg`;
}

async function loadOriginal(file, imagesDir) {
  const local = path.join(imagesDir, file);
  if (fs.existsSync(local)) return local;
  const url = `${RAW_BASE}/${REMOTE_PATHS[file] || `backend/images/${file}`}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not fetch ${url}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/**
 * Write plates into `outDir/plates`. Originals are read from `imagesDir` or fetched from GitHub.
 * Skips files that already exist unless `force` is set.
 */
async function buildAssets({ outDir, imagesDir = path.join(__dirname, '..', 'images'), force = false, log = () => {} } = {}) {
  const platesDir = path.join(outDir, 'plates');
  await fs.promises.mkdir(platesDir, { recursive: true });
  let made = 0;
  const photoFiles = [...new Set([...vehicles.filter((v) => v.image).map((v) => v.image), ...LEGACY_UPLOADS])];
  await Promise.all(
    photoFiles.map(async (file) => {
      const dest = path.join(platesDir, `${path.basename(file, path.extname(file))}.jpg`);
      if (!force && fs.existsSync(dest)) return;
      await makePlate(await loadOriginal(file, imagesDir), dest);
      made += 1;
    })
  );
  for (const v of vehicles.filter((x) => !x.image)) {
    const dest = path.join(platesDir, `gen-${slug(v)}.jpg`);
    if (!force && fs.existsSync(dest)) continue;
    await renderSvg(illustrationFor({ category: v.category, bodyType: v.type }, v.paint), dest);
    made += 1;
  }
  log(`Images ready in ${platesDir} (${made} generated)`);
  return made;
}

module.exports = { buildAssets, imagePathFor, slug };
