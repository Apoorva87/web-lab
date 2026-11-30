// Geography of a made-up but recognisable San Francisco Bay.
// Units are metres; north is -z, east is +x. Everything here is plain math so the
// terrain mesh, the city, the trees and the shaders all agree on where land is.

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

function hash2(i, j) {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z);
  let u = x - i, v = z - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, z, oct = 5) {
  let s = 0, a = .5, f = 1, n = 0;
  for (let k = 0; k < oct; k++) { s += a * vnoise(x * f + k * 17.3, z * f - k * 9.1); n += a; f *= 2.03; a *= .5; }
  return s / n;
}
export function ridged(x, z, oct = 5) {
  let s = 0, a = .5, f = 1, w = 1, n = 0;
  for (let k = 0; k < oct; k++) {
    let r = 1 - Math.abs(vnoise(x * f + k * 5.7, z * f + k * 3.3) * 2 - 1);
    r *= r; s += a * r * w; n += a; w = clamp(r * 1.7, 0, 1); f *= 2.1; a *= .5;
  }
  return s / n;
}

/* ---------- coastlines ---------- */
// San Francisco peninsula, Marin to the north-west, the East Bay shore to the east.
const PEN = [[-2300, 16000], [-2300, -2900], [-2240, -3260], [-2150, -3470], [-1900, -3440], [-1500, -3400], [-1000, -3360],
  [-500, -3340], [0, -3380], [450, -3440], [900, -3470], [1300, -3340], [1600, -3060], [1690, -2700], [1700, -2200], [1760, -1500],
  [1900, -800], [1850, 400], [2100, 2000], [2300, 16000]];
const MARIN = [[-4400, -2500], [-4150, -3200], [-3990, -3470], [-4000, -3720], [-3880, -4150], [-3500, -4650], [-3100, -5050],
  [-2400, -5350], [-1500, -5650], [-600, -5950], [500, -6200], [1500, -6450], [2500, -7100], [3400, -8100], [3500, -40000],
  [-40000, -40000], [-40000, -1600], [-9000, -1700], [-6000, -2050]];
const EAST = [[6400, -40000], [6300, -8000], [6600, -5600], [6850, -4400], [7100, -3000], [6950, -1400], [7200, 600],
  [7700, 4000], [8200, 16000], [40000, 16000], [40000, -40000]];
const SOUTH = [[-40000, 15000], [40000, 15000], [40000, 40000], [-40000, 40000]];
function prep(P) {
  const e = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[i], [bx, bz] = P[j];
    e.push([ax, az, bx - ax, bz - az, 1 / ((bx - ax) ** 2 + (bz - az) ** 2)]);
    x0 = Math.min(x0, ax); x1 = Math.max(x1, ax); z0 = Math.min(z0, az); z1 = Math.max(z1, az);
  }
  return { e, x0, x1, z0, z1 };
}
const POLYS = [PEN, MARIN, EAST, SOUTH].map(prep);
function sdPoly({ e }, x, z) {
  let d = 1e18, inside = false;
  for (const [ax, az, ex, ez, inv] of e) {
    const t = clamp(((x - ax) * ex + (z - az) * ez) * inv, 0, 1);
    const dx = x - ax - ex * t, dz = z - az - ez * t, q = dx * dx + dz * dz;
    if (q < d) d = q;
    if ((az > z) !== (az + ez > z) && x < ax + (z - az) / ez * ex) inside = !inside;
  }
  d = Math.sqrt(d);
  return inside ? d : -d;
}
// Islands: Angel, Alcatraz, Yerba Buena; Treasure Island is a flat rectangle.
export const ISLES = [
  { k: 'angel', x: 250, z: -5300, rx: 760, rz: 560, rot: .35, h: 236 },
  { k: 'alcatraz', x: -520, z: -4720, rx: 190, rz: 80, rot: .2, h: 36 },
  { k: 'ybi', x: 3980, z: -3660, rx: 440, rz: 330, rot: .1, h: 105 }
];
const TI = { x0: 3520, x1: 4460, z0: -4720, z1: -3990 };
function sdIsle(I, x, z) {
  const c = Math.cos(I.rot), s = Math.sin(I.rot), dx = x - I.x, dz = z - I.z;
  const u = (dx * c - dz * s) / I.rx, v = (dx * s + dz * c) / I.rz, r = Math.hypot(u, v);
  return (1 - r) * Math.min(I.rx, I.rz);
}

// Parks (no buildings). Forest parks also get dense trees.
export const PARKS = [
  { k: 'rect', x0: -2290, x1: -700, z0: -1370, z1: -1010, forest: .75 },   // Golden Gate Park
  { k: 'rect', x0: -700, x1: -300, z0: -1250, z1: -1160, forest: .9 },     // the Panhandle
  { k: 'circ', x: -1320, z: -3270, r: 170, forest: 0 },                     // Palace of Fine Arts (trees placed by hand)
  { k: 'circ', x: -1650, z: -3020, r: 560, forest: .85 },                   // Presidio
  { k: 'rect', x0: -2200, x1: -1150, z0: -3450, z1: -3330, forest: 0 },     // Crissy Field
  { k: 'circ', x: -2120, z: -2860, r: 230, forest: .8 },                    // Lands End
  { k: 'circ', x: -480, z: -520, r: 330, forest: .95 },                     // Sutro forest
  { k: 'circ', x: -380, z: -1270, r: 110, forest: .9 },                     // Buena Vista
  { k: 'circ', x: 1150, z: 2350, r: 430, forest: .55 },                     // McLaren
  { k: 'circ', x: 120, z: 180, r: 290, forest: .1 },                        // Twin Peaks summit
  { k: 'circ', x: -260, z: 1600, r: 240, forest: .8 },                      // Mt Davidson
  { k: 'circ', x: 1020, z: 1460, r: 170, forest: .15 },                     // Bernal Heights
  { k: 'circ', x: 700, z: -3230, r: 95, forest: .7 },                       // Telegraph Hill top
  { k: 'circ', x: 1650, z: -1830, r: 150, forest: 0 },                      // Oracle Park
  { k: 'rect', x0: 190, x1: 430, z0: -1540, z1: -1360, forest: .1 }        // Civic Center
];
// Open lawns inside Golden Gate Park.
const MEADOWS = [[-975, -1238, 50], [-990, -1302, 66], [-975, -1170, 62], [-1075, -1300, 16], [-1900, -1180, 125], [-1640, -1250, 85], [-1060, -1270, 60], [-800, -1150, 80], [-2140, -1100, 70], [-1450, -1080, 60]];
// Lakes: Stow Lake (a ring around Strawberry Hill), Spreckels, North and Middle lakes, the Palace lagoon.
export const LAKES = [
  { x: -1250, z: -1190, r: 125, island: 62, islandH: 42 },
  { x: -1830, z: -1300, r: 55 }, { x: -2160, z: -1285, r: 62 }, { x: -2020, z: -1150, r: 42 }, { x: -1290, z: -3266, r: 58 }
];
export function lakeAt(x, z) {
  for (const L of LAKES) if ((x - L.x) ** 2 + (z - L.z) ** 2 < (L.r + 8) ** 2) return L;
  return null;
}
export function park(x, z) {
  for (const p of PARKS) {
    if (p.k === 'rect' ? (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) : (x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r) return p;
  }
  return null;
}

const SF_HILLS = [[40, 140, 150, 290], [235, 250, 150, 290], [135, 195, 115, 640], [-480, -520, 205, 420], [-260, 1600, 230, 520], [1020, 1460, 110, 300],
  [500, -2650, 95, 330], [80, -3080, 80, 300], [700, -3230, 70, 150], [-700, -2650, 95, 520], [-400, -1270, 80, 200],
  [1600, -300, 70, 360], [-1500, 300, 120, 560], [1150, 2350, 120, 520], [-1700, -3000, 60, 480], [-2100, -2850, 55, 260],
  [600, 900, 70, 420], [-900, -1750, 45, 300], [2000, 4200, 190, 900], [-900, 4400, 160, 900], [1000, 7600, 380, 1500]];

/* ---------- height ---------- */
// Returns the land type at (x, z) and its signed distance from the shore (positive on land).
export function landAt(x, z) {
  let best = -1e9, kind = 'sea';
  const rough = (fbm(x / 850, z / 850, 4) - .5);
  for (let i = 0; i < POLYS.length; i++) {
    const P = POLYS[i];
    if (x < P.x0 - 3000 || x > P.x1 + 3000 || z < P.z0 - 3000 || z > P.z1 + 3000) continue;
    let d = sdPoly(P, x, z);
    // Natural coasts wander; the city's waterfront is a straight seawall.
    const k = i === 0 ? (x > -1300 && z < -2400 ? .12 : x > 1300 ? .2 : .8) : i === 3 ? 0 : 1;
    d += rough * 340 * k;
    if (d > best) { best = d; kind = ['sf', 'marin', 'east', 'south'][i]; }
  }
  for (const I of ISLES) {
    if (Math.abs(x - I.x) > 1500 || Math.abs(z - I.z) > 1500) continue;
    const d = sdIsle(I, x, z) + rough * 90;
    if (d > best) { best = d; kind = I.k; }
  }
  if (x > TI.x0 - 400 && x < TI.x1 + 400 && z > TI.z0 - 400 && z < TI.z1 + 400) {
    const d = Math.min(x - TI.x0, TI.x1 - x, z - TI.z0, TI.z1 - z);
    if (d > best) { best = d; kind = 'ti'; }
  }
  return { d: best, kind };
}

function landHeight(x, z, kind, d) {
  switch (kind) {
    case 'sf': {
      let h = 6 + 16 * fbm(x / 1300, z / 1300, 3);
      for (const [hx, hz, hh, r] of SF_HILLS) {
        const q = ((x - hx) ** 2 + (z - hz) ** 2) / (r * r);
        if (q < 9) h += hh * Math.exp(-q);
      }
      return h;
    }
    case 'marin': {
      const inland = clamp(d / 750, 0, 1);
      const r = ridged(x / 2100 + 3.1, z / 1500 - 1.7, 6);
      let h = 25 + Math.pow(inland, .65) * (90 + 420 * r);
      h += 720 * Math.exp(-((x + 7600) ** 2 + (z + 8800) ** 2) / (2800 * 2800));
      return h;
    }
    case 'east': {
      const t = smooth(8000, 11500, x);
      return 4 + 8 * fbm(x / 600, z / 600, 3) + t * (260 + 260 * ridged(x / 2400, z / 1800, 5));
    }
    case 'south': return 40 + 260 * ridged(x / 2600, z / 2600, 5);
    case 'angel': return 20 + 215 * Math.max(0, d / 500) ** .7 * (.75 + .5 * fbm(x / 400, z / 400, 3));
    case 'alcatraz': return 34;
    case 'ybi': return 30 + 75 * Math.min(1, d / 260) * (.8 + .4 * fbm(x / 300, z / 300, 3));
    case 'ti': return 3.5;
    default: return 0;
  }
}

// Headlands that carry the bridge anchorages, so the bridges always land on rock.
export const PADS = [
  { x: -1820, z: -3420, r: 300, h: 62 },     // Golden Gate, city side (Fort Point bluff)
  { x: -4330, z: -3560, r: 380, h: 88 },     // Golden Gate, Marin side
  { x: 1560, z: -2540, r: 220, h: 26 },      // Bay Bridge anchorage on Rincon Hill
  { x: -1320, z: -3275, r: 180, h: 6, flat: true }   // the Palace of Fine Arts sits on flat Marina fill
];

// Terrain height (negative is seabed), plus the land type and distance from shore.
export function lakeLevel(L) {
  if (L.level === undefined) {
    let lo = 1e9;
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; lo = Math.min(lo, terrainInfo(L.x + Math.cos(a) * L.r * 1.05, L.z + Math.sin(a) * L.r * 1.05, false).h); }
    L.level = lo - .6;
  }
  return L.level;
}
export function terrainInfo(x, z, lakes = true) {
  const info = landAt(x, z);
  let h = terrainBase(x, z, info);
  for (const p of PADS) {
    const q = Math.hypot(x - p.x, z - p.z);
    if (q < p.r) {
      const f = smooth(p.r, p.r * .5, q);
      const want = p.flat ? p.h + (vnoise(x / 30, z / 30) - .5) * 1.2 : Math.max(h, p.h + (vnoise(x / 30, z / 30) - .5) * 8);
      h += (want - h) * f;
      if (f > .5 && info.d < 20) { info.d = 20; if (info.kind === 'sea') info.kind = 'pad'; }
    }
  }
  if (lakes) for (const L of LAKES) {
    const q = Math.hypot(x - L.x, z - L.z);
    if (q > L.r * 1.2) continue;
    const lv = lakeLevel(L);
    if (L.island && q < L.island) { h = Math.max(h, lv + L.islandH * (1 - (q / L.island) ** 2)); continue; }
    const rim = L.island ? Math.min(L.r - q, q - L.island) : L.r - q;
    h = Math.min(h, lv - 2.5 * smooth(-6, 14, rim) + Math.max(0, -rim) * .4);
  }
  info.h = h;
  return info;
}
export const terrain = (x, z) => terrainInfo(x, z).h;
function terrainBase(x, z, { d, kind }) {
  const seabed = -9 - Math.min(70, Math.max(0, -d) * .035);
  if (d < -60) return seabed;
  const steep = kind === 'marin' || kind === 'angel' || kind === 'alcatraz' ? 1 : kind === 'sf' && x < -1750 ? .8 : kind === 'ybi' ? .7 : 0;
  const w = 25 + (1 - steep) * 150;
  let t = clamp((d + 12) / w, 0, 1);
  t = steep > .5 ? 1 - Math.pow(1 - t, 2.6) : t * t * (3 - 2 * t);
  let h = landHeight(x, z, kind, Math.max(d, 0));
  // Cliff faces get a rocky, uneven edge.
  if (steep > .5 && d > -10 && d < 260) h += (vnoise(x / 38, z / 38) - .5) * 18 * steep;
  return lerp(seabed, h, t);
}

/* ---------- what grows where ---------- */
// Returns [urban, forest] in 0..1 for a point that is already known to be land.
export function cover(x, z, h, kind, d) {
  const n = fbm(x / 520, z / 520, 4), m = vnoise(x / 140, z / 140);
  switch (kind) {
    case 'sf': {
      const p = park(x, z);
      if (p) {
        if (lakeAt(x, z) || MEADOWS.some(([mx, mz, r]) => (x - mx) ** 2 + (z - mz) ** 2 < r * r)) return [0, 0];
        return [0, p.forest * (.55 + .6 * m)];
      }
      if (h > 210 || d < 35) return [0, h > 210 ? .25 : 0];
      return [1, 0];
    }
    case 'marin': {
      const town = (x > -3900 && x < -1700 && z < -4500 && z > -5900 && h < 150 && d < 700)
        || (x > 400 && x < 2700 && z < -6300 && z > -7600 && h < 160 && d < 900);
      if (town) return [.75 * smooth(20, 60, d), .35 * n];
      return [0, clamp((n - .5) * 3.2 + (h < 220 ? .2 : -.2), 0, .9)];
    }
    case 'east': return h < 70 ? [smooth(30, 120, d), 0] : h < 160 ? [.45 * (1 - smooth(90, 160, h)), .35 * n] : [0, clamp((n - .45) * 2.5, 0, .8)];
    case 'south': return [h < 120 ? .6 : 0, clamp((n - .45) * 2, 0, .7)];
    case 'angel': return [0, clamp(.35 + (n - .5) * 2.5, 0, .95)];
    case 'ybi': return [.15, .75];
    case 'ti': return [.9, .1];
    default: return [0, 0];
  }
}

/* ---------- streets ---------- */
// North of Market the grid runs north-south; south of Market it is turned to follow Market Street.
export const MKT = { ax: 160, az: -620, dx: .5247, dz: -.8513 };
export const GRID_N = { bu: 125, bv: 92, st: 20 };
export const GRID_S = { bu: 170, bv: 120, st: 26 };
export function isSoma(x, z) {
  return MKT.dx * (z - MKT.az) - MKT.dz * (x - MKT.ax) > 0 && x > -350 && z < 700;
}
// Converts a world point to lattice coordinates (u, v) and back.
export function toGrid(x, z, soma) {
  if (!soma) return [x, z];
  const px = x - MKT.ax, pz = z - MKT.az;
  return [px * MKT.dx + pz * MKT.dz, px * -MKT.dz + pz * MKT.dx];
}
export function fromGrid(u, v, soma) {
  if (!soma) return [u, v];
  return [MKT.ax + u * MKT.dx + v * -MKT.dz, MKT.az + u * MKT.dz + v * MKT.dx];
}
export const MARKET_LEN = 2730;

/* ---------- downtown ---------- */
export function downtown(x, z) {
  const a = Math.exp(-((x - 1080) ** 2 + (z + 2720) ** 2) / (2 * 230 ** 2));      // Financial District
  const b = Math.exp(-((x - 1230) ** 2 + (z + 2290) ** 2) / (2 * 200 ** 2)) * .95; // Transbay / Rincon Hill
  const c = Math.exp(-((x - 700) ** 2 + (z + 2250) ** 2) / (2 * 480 ** 2)) * .3;   // Union Square to Civic Center
  return Math.min(1, a + b + c);
}
