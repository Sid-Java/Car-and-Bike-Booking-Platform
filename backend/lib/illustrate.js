// Studio-style side-profile illustrations for vehicles that don't have a photo yet.
// Rendered to the same 1600×1000 plate as photos, so cards stay consistent. Admins can
// replace any of them by uploading a real photo.
const W = 1600;
const H = 1000;
const GROUND = 780;

const PAINTS = {
  graphite: ['#6d7078', '#2a2c31'],
  silver: ['#c9cbce', '#6f7277'],
  white: ['#f1eee8', '#9d9a94'],
  red: ['#c2312b', '#5e1310'],
  blue: ['#3a63b8', '#162a57'],
  orange: ['#d9682c', '#6b2a0b'],
  green: ['#3f6b53', '#16291f'],
  sand: ['#cbb592', '#6c5b40'],
  black: ['#4a4a4e', '#121214'],
  teal: ['#2f8a8a', '#0f3a3b'],
};

// Catmull-Rom → cubic Bézier through points, closed.
function smoothPath(pts, tension = 0.5) {
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const t = tension / 3;
    const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
    const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + ' Z';
}

const poly = (pts) => 'M' + pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L') + ' Z';

function defs(paint) {
  const [hi, lo] = PAINTS[paint] || PAINTS.graphite;
  return `<defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#2a2622"/><stop offset="0.6" stop-color="#171412"/><stop offset="1" stop-color="#0c0b0a"/></radialGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1a17"/><stop offset="1" stop-color="#0d0c0b"/></linearGradient>
    <linearGradient id="paint" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset="0.55" stop-color="${lo}"/><stop offset="1" stop-color="#0b0b0c"/></linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b4250"/><stop offset="0.5" stop-color="#14171c"/><stop offset="1" stop-color="#0a0b0d"/></linearGradient>
    <radialGradient id="tyre" cx="50%" cy="50%" r="50%"><stop offset="0.62" stop-color="#2c2c2e"/><stop offset="0.66" stop-color="#121213"/><stop offset="1" stop-color="#050505"/></radialGradient>
    <radialGradient id="rim" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#d9d6cf"/><stop offset="0.7" stop-color="#77746e"/><stop offset="1" stop-color="#3a3835"/></radialGradient>
    <radialGradient id="shadow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity="0.85"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  </defs>`;
}

function stage(inner, paint, shadow) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${defs(paint)}
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect y="${GROUND - 40}" width="${W}" height="${H - GROUND + 40}" fill="url(#floor)" opacity="0.9"/>
  <g transform="translate(${W / 2} ${GROUND}) scale(${shadow.scale || 1.2}) translate(${-W / 2} ${-GROUND})">
    <ellipse cx="${shadow.cx}" cy="${GROUND + 6}" rx="${shadow.rx}" ry="34" fill="url(#shadow)"/>
    ${inner}
  </g>
</svg>`;
}

function wheel(cx, cy, r, spokes = 5) {
  const rimR = r * 0.6;
  let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#tyre)"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="${rimR}" fill="url(#rim)"/>`;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2 - Math.PI / 2;
    const x2 = cx + Math.cos(a) * rimR * 0.92;
    const y2 = cy + Math.sin(a) * rimR * 0.92;
    s += `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#2b2a28" stroke-width="${(r * 0.12).toFixed(1)}" stroke-linecap="round"/>`;
  }
  s += `<circle cx="${cx}" cy="${cy}" r="${rimR * 0.36}" fill="#3a3835"/><circle cx="${cx}" cy="${cy}" r="${rimR * 0.18}" fill="#9a968e"/>`;
  return s;
}

/* ───────── Cars ───────── */
const CAR_SHAPES = {
  hatchback: { L: 900, r: 92, clear: 20, roof: 400, belt: 505, hood: 0.25, ws: 0.17, rear: 0.02, rw: 0.13, deck: 455, nose: 560 },
  sedan: { L: 1120, r: 94, clear: 20, roof: 410, belt: 515, hood: 0.27, ws: 0.17, rear: 0.15, rw: 0.15, deck: 500, nose: 565 },
  suv: { L: 1080, r: 108, clear: 42, roof: 345, belt: 490, hood: 0.25, ws: 0.13, rear: 0.03, rw: 0.06, deck: 370, nose: 540 },
  muv: { L: 1180, r: 104, clear: 34, roof: 335, belt: 485, hood: 0.2, ws: 0.13, rear: 0.02, rw: 0.04, deck: 350, nose: 545 },
  offroad: { L: 980, r: 120, clear: 60, roof: 330, belt: 480, hood: 0.27, ws: 0.06, rear: 0.01, rw: 0.02, deck: 335, nose: 520 },
};

function carSvg(kind, paint) {
  const s = CAR_SHAPES[kind] || CAR_SHAPES.sedan;
  const x0 = (W - s.L) / 2;
  const x1 = x0 + s.L;
  const wy = GROUND - s.r;
  const fw = x0 + s.L * 0.19;
  const rw = x0 + s.L * (kind === 'muv' ? 0.82 : 0.8);
  const sill = GROUND - s.clear - s.r * 0.55;
  const hoodY = s.belt - 10;
  const wsBase = x0 + s.L * s.hood;
  const roofF = wsBase + s.L * s.ws;
  const rearTop = x1 - s.L * s.rear;
  const roofR = rearTop - s.L * s.rw;

  const body = [
    [x0 + 10, sill],
    [x0 - 4, s.nose],
    [x0 + 18, hoodY + 8],
    [wsBase - s.L * 0.1, hoodY - 4],
    [wsBase, hoodY - 12],
    [roofF, s.roof],
    [(roofF + roofR) / 2, s.roof - 6],
    [roofR, s.roof + 4],
    [rearTop, s.deck],
    [x1, s.deck + 30],
    [x1 + 6, s.belt + 40],
    [x1 - 4, sill],
  ];
  const inset = 16;
  const glass = [
    [wsBase + 22, hoodY - 18],
    [roofF + 6, s.roof + inset],
    [roofR - 4, s.roof + inset + 2],
    [rearTop - 18, Math.min(s.deck + 14, hoodY - 18)],
    [rearTop - 30, hoodY - 18],
  ];
  const pillars = kind === 'muv' ? [0.42, 0.68] : kind === 'sedan' ? [0.52] : [0.5];
  const gl = glass[0][0];
  const gr = glass[3][0];
  const pillarSvg = pillars
    .map((t) => {
      const x = gl + (gr - gl) * t;
      return `<rect x="${(x - 9).toFixed(1)}" y="${s.roof}" width="18" height="${hoodY - s.roof}" fill="url(#paint)"/>`;
    })
    .join('');
  const arch = (cx) => `<circle cx="${cx}" cy="${wy}" r="${s.r * 1.16}" fill="#0c0b0a"/>`;
  const lamp = `<path d="M${x0 + 4},${s.nose - 18} q22,-14 52,-12 l-6,22 q-26,2 -44,6 z" fill="#f3eee4" opacity="0.85"/>`;
  const tail = `<rect x="${x1 - 18}" y="${(kind === 'sedan' ? s.deck : s.belt) + 6}" width="20" height="34" rx="6" fill="#b3261e"/>`;
  const handle = `<rect x="${(gl + (gr - gl) * 0.3).toFixed(1)}" y="${hoodY + 30}" width="46" height="8" rx="4" fill="#000" opacity="0.35"/>`;
  const inner = `
    <path d="${smoothPath(body, 0.42)}" fill="url(#paint)"/>
    <path d="${smoothPath(body, 0.42)}" fill="none" stroke="#f3eee4" stroke-opacity="0.18" stroke-width="3"/>
    <path d="${poly(glass)}" fill="url(#glass)" stroke="#000" stroke-opacity="0.4" stroke-width="2" stroke-linejoin="round"/>
    ${pillarSvg}
    <path d="M${x0 + 30},${hoodY + 22} L${x1 - 20},${hoodY + 22}" stroke="#fff" stroke-opacity="0.12" stroke-width="3"/>
    <path d="M${x0 + 40},${sill - 24} L${x1 - 40},${sill - 24}" stroke="#000" stroke-opacity="0.35" stroke-width="4"/>
    ${handle}${lamp}${tail}
    ${arch(fw)}${arch(rw)}
    ${wheel(fw, wy, s.r)}${wheel(rw, wy, s.r)}`;
  return stage(inner, paint, { cx: W / 2, rx: s.L * 0.62, scale: Math.min(1.2, 1380 / s.L) });
}

/* ───────── Two-wheelers ───────── */
const OUTLINE = 'stroke="#f3eee4" stroke-opacity="0.2" stroke-width="3"';

function scooterSvg(paint) {
  const r = 96;
  const wy = GROUND - r;
  const fx = 560;
  const rx = 1070;
  const body = [
    [606, 640], [622, 430], [652, 356], [704, 360], [726, 450], [748, 598],
    [872, 610], [902, 524], [1020, 474], [1172, 482], [1214, 562], [1166, 642], [904, 666], [646, 668],
  ];
  const inner = `
    ${wheel(fx, wy, r, 6)}${wheel(rx, wy, r, 6)}
    <path d="M${fx - r * 0.85},${wy - r * 0.45} Q${fx},${wy - r * 1.35} ${fx + r * 0.85},${wy - r * 0.45}" stroke="url(#paint)" stroke-width="20" fill="none" stroke-linecap="round"/>
    <path d="M${fx},${wy} L668,${wy - r - 70}" stroke="#77746e" stroke-width="16" stroke-linecap="round"/>
    <path d="${smoothPath(body, 0.32)}" fill="url(#paint)" ${OUTLINE}/>
    <path d="M912,470 Q1040,436 1170,458 L1176,484 Q1040,470 920,500 Z" fill="#1b1918"/>
    <path d="M676,360 L690,316" stroke="#2a2826" stroke-width="16" stroke-linecap="round"/>
    <path d="M630,318 L752,318" stroke="#2a2826" stroke-width="14" stroke-linecap="round"/>
    <ellipse cx="660" cy="382" rx="20" ry="14" fill="#f3eee4" opacity="0.88"/>
    <rect x="1196" y="520" width="16" height="22" rx="5" fill="#b3261e"/>`;
  return stage(inner, paint, { cx: 815, rx: 470 });
}

const BIKE_STYLE = {
  commuter: { r: 108, tankTop: 430, seat: 452, bar: 372, low: false, tall: false, fairing: false },
  street: { r: 114, tankTop: 418, seat: 448, bar: 366, low: false, tall: false, fairing: false },
  sport: { r: 114, tankTop: 412, seat: 440, bar: 404, low: false, tall: false, fairing: true },
  cruiser: { r: 116, tankTop: 432, seat: 486, bar: 352, low: true, tall: false, fairing: false },
  adventure: { r: 126, tankTop: 396, seat: 420, bar: 330, low: false, tall: true, fairing: false },
};

function motorcycleSvg(style, paint) {
  const p = BIKE_STYLE[style] || BIKE_STYLE.street;
  const r = p.r;
  const wy = GROUND - r;
  const fx = p.low ? 480 : 520;
  const rx = p.low ? 1120 : 1080;
  const head = [fx + (p.low ? 170 : 140), p.bar + 50];
  const t = p.tankTop;
  const fork = `<path d="M${fx},${wy} L${head[0]},${head[1]}" stroke="#8d8a84" stroke-width="18" stroke-linecap="round"/>`;
  const swingarm = `<path d="M890,${wy - 40} L${rx},${wy}" stroke="#2b2927" stroke-width="18" stroke-linecap="round"/>`;
  const frame = `<path d="M${head[0]},${head[1]} L760,${t + 120} L870,${wy - 40} M${head[0] + 10},${head[1] + 30} L860,${t + 70} L1060,${p.seat + 10}" stroke="#2b2927" stroke-width="14" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const engine = `<path d="${smoothPath([[740, t + 115], [880, t + 105], [915, t + 175], [880, wy - 20], [760, wy - 16], [722, t + 175]], 0.3)}" fill="#3d3b38"/>
    <path d="M752,${t + 150} L895,${t + 150} M752,${t + 180} L898,${t + 180} M756,${t + 210} L892,${t + 210}" stroke="#1d1c1b" stroke-width="7"/>`;
  const tank = `<path d="${smoothPath([[head[0] + 20, t + 40], [head[0] + 70, t + 4], [820, t - 6], [905, t + 18], [912, t + 70], [820, t + 98], [head[0] + 40, t + 92]], 0.4)}" fill="url(#paint)" ${OUTLINE}/>`;
  const sidePanel = `<path d="${smoothPath([[905, p.seat + 6], [1010, p.seat + 4], [1000, p.seat + 70], [915, p.seat + 78]], 0.3)}" fill="url(#paint)"/>`;
  const seat = p.low
    ? `<path d="M890,${p.seat - 14} Q990,${p.seat + 12} 1060,${p.seat - 22} L1090,${p.seat - 10} Q1000,${p.seat + 40} 892,${p.seat + 22} Z" fill="#1b1918"/>`
    : `<path d="M900,${p.seat - 12} Q1020,${p.seat - 16} 1130,${p.seat - 44} L1140,${p.seat - 22} Q1030,${p.seat + 18} 904,${p.seat + 16} Z" fill="#1b1918"/>`;
  const tail = p.low
    ? `<path d="M1040,${p.seat - 4} Q1150,${p.seat - 20} ${rx + 70},${wy - r + 30}" stroke="url(#paint)" stroke-width="24" fill="none" stroke-linecap="round"/>`
    : `<path d="M1110,${p.seat - 46} L1200,${p.seat - 74} L1192,${p.seat - 50} L1080,${p.seat + 4} Z" fill="url(#paint)"/><rect x="1186" y="${p.seat - 72}" width="14" height="14" rx="4" fill="#b3261e"/>`;
  const exhaust = p.fairing
    ? `<path d="M880,${wy - 30} Q980,${wy - 10} 1050,${p.seat + 80} L1130,${p.seat + 50}" stroke="#a7a39b" stroke-width="20" fill="none" stroke-linecap="round"/>`
    : `<path d="M860,${wy - 20} Q960,${wy + 8} 1150,${wy - 40}" stroke="#b5b1a9" stroke-width="20" fill="none" stroke-linecap="round"/>`;
  const front = p.fairing
    ? `<path d="${smoothPath([[head[0] - 80, head[1] - 20], [head[0] - 10, head[1] - 70], [head[0] + 60, head[1] - 40], [820, t + 150], [760, wy - 30], [head[0] - 30, t + 170], [head[0] - 92, head[1] + 70]], 0.35)}" fill="url(#paint)" ${OUTLINE}/>
       <path d="M${head[0] - 50},${head[1] - 44} L${head[0] + 20},${head[1] - 92} L${head[0] + 44},${head[1] - 60} Z" fill="url(#glass)"/>
       <ellipse cx="${head[0] - 74}" cy="${head[1] + 10}" rx="22" ry="11" fill="#f3eee4" opacity="0.88"/>`
    : `<circle cx="${head[0] - 34}" cy="${head[1] + 4}" r="${p.tall ? 34 : 30}" fill="#2b2927"/><circle cx="${head[0] - 40}" cy="${head[1] + 4}" r="${p.tall ? 24 : 21}" fill="#f3eee4" opacity="0.88"/>`;
  const screen = p.tall
    ? `<path d="M${head[0] - 30},${head[1] - 20} L${head[0] - 6},${head[1] - 120} L${head[0] + 24},${head[1] - 110} L${head[0] + 6},${head[1] - 16} Z" fill="url(#glass)"/>
       <path d="M${fx - 40},${wy - r - 26} L${head[0] - 50},${head[1] + 60} L${head[0] - 14},${head[1] + 70} Z" fill="url(#paint)"/>`
    : '';
  const bar = `<path d="M${head[0]},${head[1]} L${head[0] + 10},${p.bar} M${head[0] - 30},${p.bar + 6} L${head[0] + 70},${p.bar - 6}" stroke="#1d1c1b" stroke-width="12" fill="none" stroke-linecap="round"/>`;
  const guard = `<path d="M${fx - r * 0.85},${wy - r * 0.42} Q${fx},${wy - r * 1.32} ${fx + r * 0.85},${wy - r * 0.48}" stroke="url(#paint)" stroke-width="15" fill="none" stroke-linecap="round"/>`;
  const inner = `${wheel(fx, wy, r, 5)}${wheel(rx, wy, r, 5)}${guard}${swingarm}${exhaust}${frame}${engine}${fork}${sidePanel}${screen}${tank}${seat}${tail}${front}${bar}`;
  return stage(inner, paint, { cx: (fx + rx) / 2, rx: 500 });
}

/** Pick an illustration from a vehicle's category + body style. */
function illustrationFor(v, paint = 'graphite') {
  const body = (v.bodyType || v.type || '').toLowerCase();
  if (v.category === 'bike') {
    if (body.includes('scooter')) return scooterSvg(paint);
    if (body.includes('cruiser')) return motorcycleSvg('cruiser', paint);
    if (body.includes('adventure')) return motorcycleSvg('adventure', paint);
    if (body.includes('sport') || body.includes('superbike')) return motorcycleSvg('sport', paint);
    if (body.includes('commuter')) return motorcycleSvg('commuter', paint);
    return motorcycleSvg('street', paint);
  }
  if (body.includes('hatch')) return carSvg('hatchback', paint);
  if (body.includes('sedan')) return carSvg('sedan', paint);
  if (body.includes('muv') || body.includes('mpv')) return carSvg('muv', paint);
  if (body.includes('off')) return carSvg('offroad', paint);
  return carSvg('suv', paint);
}

module.exports = { illustrationFor, PAINTS, W, H };
