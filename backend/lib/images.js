// Turns any vehicle photo into a consistent 16:10 "plate": the vehicle is fitted whole into the frame
// over a darkened, blurred extension of the same photo, so portrait shots, tiny thumbnails and
// wide studio shots all present with the same crop, ratio and tone.
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');

const PLATE_W = 1600;
const PLATE_H = 1000;

// Crop away flat dark/plain borders (common in low-key teaser shots) so the vehicle, not the void, fills the frame.
async function trimmed(src) {
  const original = await sharp(src).rotate().toBuffer({ resolveWithObject: true });
  try {
    const t = await sharp(original.data).trim({ threshold: 28 }).toBuffer({ resolveWithObject: true });
    const kept = (t.info.width * t.info.height) / (original.info.width * original.info.height);
    if (kept > 0.02 && kept < 0.97) {
      // Leave a little breathing room around the trimmed subject.
      const padX = Math.round(t.info.width * 0.08);
      const padY = Math.round(t.info.height * 0.12);
      const left = Math.max(0, -t.info.trimOffsetLeft - padX);
      const top = Math.max(0, -t.info.trimOffsetTop - padY);
      const width = Math.min(original.info.width - left, t.info.width + padX * 2);
      const height = Math.min(original.info.height - top, t.info.height + padY * 2);
      const data = await sharp(original.data).extract({ left, top, width, height }).toBuffer();
      return { data, width, height };
    }
  } catch {
    /* uniform image: fall through */
  }
  return { data: original.data, width: original.info.width, height: original.info.height };
}

/**
 * Build a plate from a file path or Buffer. Writes to destPath when given, otherwise returns a JPEG Buffer.
 */
async function makePlate(src, destPath) {
  const subject = await trimmed(src);
  const meta = { width: subject.width, height: subject.height };
  // Don't blow small images past 2.5x; they sit smaller in the frame instead of turning to mush.
  const maxScale = 2.5;
  const scale = Math.min((PLATE_W * 0.86) / meta.width, (PLATE_H * 0.86) / meta.height, maxScale);
  const w = Math.max(1, Math.round(meta.width * scale));
  const h = Math.max(1, Math.round(meta.height * scale));

  const background = await sharp(src)
    .rotate()
    .resize(PLATE_W, PLATE_H, { fit: 'cover' })
    .blur(40)
    .modulate({ brightness: 0.45, saturation: 0.6 })
    .toBuffer();

  // Soft-edged foreground so letterbox seams disappear into the blurred backdrop.
  const fg = await sharp(subject.data).resize(w, h).toBuffer();
  const feather = Math.round(Math.min(w, h) * 0.06);
  const mask = Buffer.from(
    `<svg width="${w}" height="${h}"><defs><filter id="f"><feGaussianBlur stdDeviation="${feather / 2}"/></filter></defs>` +
      `<rect x="${feather}" y="${feather}" width="${Math.max(1, w - feather * 2)}" height="${Math.max(1, h - feather * 2)}" fill="#fff" filter="url(#f)"/></svg>`
  );
  const fgMasked = await sharp(fg)
    .ensureAlpha()
    .composite([{ input: await sharp(mask).resize(w, h).toBuffer(), blend: 'dest-in' }])
    .png()
    .toBuffer();

  const vignette = Buffer.from(
    `<svg width="${PLATE_W}" height="${PLATE_H}"><defs><radialGradient id="g" cx="50%" cy="48%" r="70%">` +
      `<stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.55"/>` +
      `</radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`
  );

  const out = sharp(background)
    .composite([
      { input: fgMasked, left: Math.round((PLATE_W - w) / 2), top: Math.round((PLATE_H - h) / 2) },
      { input: vignette },
    ])
    .jpeg({ quality: 80, mozjpeg: true });
  if (!destPath) return out.toBuffer();
  await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
  await out.toFile(destPath);
  return destPath;
}

/** Render an SVG illustration to a plate-sized JPEG. */
async function renderSvg(svg, destPath) {
  const out = sharp(Buffer.from(svg)).resize(PLATE_W, PLATE_H).jpeg({ quality: 82, mozjpeg: true });
  if (!destPath) return out.toBuffer();
  await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
  await out.toFile(destPath);
  return destPath;
}

/** Check real file contents (magic bytes), not the extension or the client's MIME type. */
async function sniffImage(buffer) {
  try {
    const meta = await sharp(buffer).metadata();
    if (!['jpeg', 'png', 'webp'].includes(meta.format)) return null;
    if (!meta.width || !meta.height || meta.width * meta.height > 40e6) return null;
    return meta.format;
  } catch {
    return null;
  }
}

module.exports = { makePlate, renderSvg, sniffImage, PLATE_W, PLATE_H };
