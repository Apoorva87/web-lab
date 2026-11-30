// The city: blocks of row houses around green yards, a downtown of glass and stone towers,
// landmarks, piers, the East Bay, Marin towns, street lamps, traffic and trees.
import * as THREE from 'three';
import { lit, rng } from './gl.js';
import { terrainInfo, park, isSoma, fromGrid, GRID_N, GRID_S, MKT, MARKET_LEN, downtown, clamp } from './geo.js';
import { WARM, SODIUM, WHITE, RED, COOL } from './world.js';
import { isReserved } from './landmarks.js';

const TILE = 1500;
// Collects instances, then emits one InstancedMesh per map tile so off-screen tiles are culled.
function batch(geo, mat, layer) {
  const tiles = new Map();
  const add = (x, y, z, w, h, d, rot, tint, seed) => {
    const key = Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
    (tiles.get(key) ?? tiles.set(key, []).get(key)).push([x, y, z, w, h, d, rot, tint, seed]);
  };
  const build = scene => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    let n = 0;
    for (const arr of tiles.values()) {
      const mesh = new THREE.InstancedMesh(geo, mat, arr.length);
      const seeds = new Float32Array(arr.length);
      arr.forEach(([x, y, z, w, h, d, rot, tint, seed], i) => {
        mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromAxisAngle(up, rot), s.set(w, h, d)));
        mesh.setColorAt(i, c.setRGB(tint[0], tint[1], tint[2])); seeds[i] = seed;
      });
      mesh.geometry = geo.clone();
      mesh.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
      mesh.computeBoundingSphere();
      mesh.layers.set(layer);
      scene.add(mesh); n += arr.length;
    }
    return n;
  };
  return { add, build };
}
function seeded(geo, seed) {
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(seed), 1));
  return geo;
}

const PASTEL = [[.95, .93, .88], [.93, .88, .76], [.96, .90, .70], [.80, .88, .86], [.78, .84, .92], [.94, .80, .74], [.88, .84, .90], [.98, .96, .93], [.86, .90, .78], [.90, .86, .80]];
const GLASS = [[.42, .52, .66], [.55, .60, .70], [.36, .44, .58], [.62, .66, .72], [.48, .58, .66], [.30, .36, .46]];
const STONE = [[.86, .82, .76], [.74, .70, .66], [.92, .90, .86], [.62, .58, .56], [.80, .76, .70], [.34, .31, .32]];
const SLATE = [[.30, .28, .32], [.40, .30, .27], [.26, .30, .34], [.36, .34, .33]];

export function buildCity(scene, T, lights, trees, LOW) {
  const r = rng(1234);
  const pick = a => a[r() * a.length | 0];
  const box = new THREE.BoxGeometry(1, 1, 1);
  const tri = new THREE.Shape(); tri.moveTo(-.5, 0); tri.lineTo(.5, 0); tri.lineTo(0, 1); tri.closePath();
  const prism = new THREE.ExtrudeGeometry(tri, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5);
  const houses = batch(box, lit({}), 2), roofs = batch(prism, lit({}), 2), towers = batch(box, lit({}), 0);
  const hAt = T.hAt;
  // Places a building so its base follows the slope and its windows start near the street.
  const place = (B, x, z, w, h, d, rot, tint, seed) => {
    const c = Math.cos(rot), s = Math.sin(rot);
    let lo = 1e9, hi = -1e9;
    for (const [a, b] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) {
      const y = hAt(x + a * w * c + b * d * s, z - a * w * s + b * d * c); lo = Math.min(lo, y); hi = Math.max(hi, y);
    }
    const H = h + (hi - lo) + 2;
    B.add(x, lo - 2 + H / 2, z, w, H, d, rot, tint, seed);
    return lo - 2 + H;
  };

  /* ---------- San Francisco blocks ---------- */
  const lampsDone = new Set();
  for (const soma of [false, true]) {
    const G = soma ? GRID_S : GRID_N, rot = soma ? Math.atan2(-MKT.dz, MKT.dx) : 0;
    const span = 9000, nu = Math.ceil(span / G.bu), nv = Math.ceil(span / G.bv);
    for (let iu = -nu; iu < nu; iu++) for (let iv = -nv; iv < nv; iv++) {
      const [x, z] = fromGrid((iu + .5) * G.bu, (iv + .5) * G.bv, soma);
      if (x < -2300 || x > 2100 || z < -3500 || z > (LOW ? 2600 : 4400)) continue;
      if (isSoma(x, z) !== soma) continue;
      const info = terrainInfo(x, z);
      if (info.kind !== 'sf' || info.d < 45 || park(x, z) || info.h > 215) continue;
      const D = downtown(x, z);
      const toW = (u, v) => { const [px, pz] = fromGrid((iu + .5) * G.bu + u, (iv + .5) * G.bv + v, soma); return [px, pz]; };
      const iuLen = G.bu - G.st, ivLen = G.bv - G.st;
      // Street lamp at this block's corner (each intersection once).
      const key = `${soma}${iu},${iv}`;
      if (!lampsDone.has(key)) {
        lampsDone.add(key);
        const [lx, lz] = toW(-G.bu / 2, -G.bv / 2);
        lights.add(lx, hAt(lx, lz) + 8, lz, r() < .6 ? SODIUM : WHITE, 15);
        if (r() < .5) { const [mx, mz] = toW(0, -G.bv / 2); lights.add(mx, hAt(mx, mz) + 8, mz, r() < .6 ? SODIUM : WHITE, 13); }
      }
      if (D > .3 || (D > .12 && r() < D * 3)) {
        // Commercial block: a few large buildings on lots.
        const cols = r() < .5 ? 2 : 3, rows = 2;
        for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) {
          if (r() < .06) continue;
          const lw = iuLen / cols, ld = ivLen / rows;
          const [bx, bz] = toW(-iuLen / 2 + lw * (a + .5), -ivLen / 2 + ld * (b + .5));
          if (isReserved(bx, bz)) continue;
          const tall = D > .3 ? 24 + Math.pow(D, 1.8) * 270 * (.15 + .85 * Math.pow(r(), 2.2)) : 14 + r() * 36 * D * 3;
          const glassy = r() < .55 + D * .3;
          const tint = glassy ? pick(GLASS) : pick(STONE), type = glassy ? 2 : 3;
          const w = lw - 4 - r() * 6, d = ld - 4 - r() * 6;
          const top = place(towers, bx, bz, w, tall, d, rot, tint, type + r() * .98);
          if (tall > 100 && r() < .7) {
            const k = .55 + r() * .25, hh = tall * (.08 + r() * .18);
            towers.add(bx, top + hh / 2, bz, w * k, hh, d * k, rot, tint, type + r() * .98);
            if (r() < .45) towers.add(bx, top + hh + 10, bz, 2.5, 20 + r() * 25, 2.5, rot, [.6, .6, .62], 0);
          }
          if (tall > 150) lights.add(bx, top + 6, bz, RED, 26, null, 2);
        }
      } else {
        // Residential block: narrow row houses around the edges, a green yard in the middle.
        const f = LOW ? 15.2 : 7.6;
        const dp = Math.min(ivLen / 2 - 6, 17 + r() * 6);
        const tallish = D > .05 || r() < .08;
        for (const side of [-1, 1]) {
          const n = Math.floor(iuLen / f);
          for (let k = 0; k < n; k++) {
            if (r() < .04) continue;
            const u = -iuLen / 2 + f * (k + .5), v = side * (ivLen / 2 - dp / 2);
            const [hx, hz] = toW(u, v);
            if (isReserved(hx, hz)) continue;
            const h = (tallish ? 10 + r() * 14 : 6.5 + Math.floor(r() * 3) * 3.1) + r() * 1.2;
            const tint = pick(PASTEL);
            const top = place(houses, hx, hz, f - .5, h, dp, rot, tint, 1 + r() * .98);
            if (r() < .32) roofs.add(hx, top, hz, f - .3, 2.2 + r() * 1.6, dp + .3, rot, pick(SLATE), 0);
            if (r() < .22) { const [tx, tz] = toW(u + (r() - .5) * 3, side * (ivLen / 2 + 3)); trees.push({ x: tx, y: hAt(tx, tz), z: tz, s: 2.6 + r() * 1.8, kind: 0, tint: [.11, .19, .10] }); }
          }
        }
        for (const side of [-1, 1]) {
          const len = ivLen - 2 * dp, n = Math.floor(len / f);
          for (let k = 0; k < n; k++) {
            const v = -len / 2 + f * (k + .5), u = side * (iuLen / 2 - dp / 2);
            const [hx, hz] = toW(u, v);
            place(houses, hx, hz, dp, 6.5 + Math.floor(r() * 3) * 3.1, f - .5, rot, pick(PASTEL), 1 + r() * .98);
          }
        }
        const nt = LOW ? 1 : 2 + (r() * 3 | 0);
        for (let k = 0; k < nt; k++) {
          const [tx, tz] = toW((r() - .5) * (iuLen - 2 * dp - 4), (r() - .5) * (ivLen - 2 * dp));
          trees.push({ x: tx, y: hAt(tx, tz), z: tz, s: 3.5 + r() * 3, kind: r() < .2 ? 2 : 0, tint: r() < .5 ? [.10, .18, .09] : [.15, .21, .10] });
        }
      }
    }
  }

  /* ---------- waterfront ---------- */
  {
    const piers = [];
    for (let z = -2380; z > -3080; z -= 95) piers.push([1720, z, 1, 0, 180 + r() * 80]);
    for (let x = 1250; x > 250; x -= 120) piers.push([x, -3460, 0, -1, 150 + r() * 90]);
    for (const [x, z, dx, dz, len] of piers) {
      if (terrainInfo(x + dx * 60, z + dz * 60).h > 0) continue;
      const cx = x + dx * len / 2, cz = z + dz * len / 2, rot = dx ? 0 : Math.PI / 2;
      towers.add(cx, 2.5, cz, dx ? len : 32, 5, dx ? 32 : len, 0, [.55, .53, .5], 0);
      towers.add(cx, 9, cz, dx ? len * .8 : 24, 9, dx ? 24 : len * .8, 0, pick(STONE), 3 + r() * .98);
      lights.add(x + dx * len, 12, z + dz * len, WARM, 24);
      for (let t = 30; t < len; t += 40) lights.add(x + dx * t + dz * 17, 7, z + dz * t + dx * 17, SODIUM, 12);
    }
    // Marina yacht harbour: breakwater, slips and boats.
    const mx0 = -1250, mx1 = -720, mz = -3420;
    towers.add((mx0 + mx1) / 2, 2, mz - 120, mx1 - mx0 + 60, 4, 10, 0, [.6, .58, .55], 0);
    for (let x = mx0; x < mx1; x += 34) {
      towers.add(x, 1, mz - 55, 3, 1.4, 100, 0, [.5, .48, .45], 0);
      for (let k = 0; k < 12; k++) for (const s of [-1, 1]) {
        if (r() < .25) continue;
        const bx = x + s * 7, bz = mz - 10 - k * 8.5;
        towers.add(bx, 1.4, bz, 10, 2.2, 3.4, Math.PI / 2, [.95, .95, .96], 0);
        if (r() < .5) lights.add(bx, 13, bz, WHITE, 6);
      }
    }
  }

  /* ---------- Treasure Island, East Bay, Marin towns ---------- */
  for (let i = 0; i < (LOW ? 150 : 420); i++) {
    const x = 3560 + r() * 860, z = -4680 + r() * 650;
    place(houses, x, z, 14 + r() * 30, 6 + r() * 10, 12 + r() * 25, r() < .7 ? 0 : 1.57, pick(PASTEL), 1 + r() * .98);
    if (r() < .5) lights.add(x, 10, z, r() < .5 ? SODIUM : WHITE, 16);
  }
  // Oakland and Berkeley flats, downtown Oakland, and the hills behind.
  const eastN = LOW ? 2500 : 9000;
  for (let i = 0; i < eastN; i++) {
    const x = 6900 + r() * 5200, z = -9000 + r() * 12500, info = terrainInfo(x, z);
    if (info.kind !== 'east' || info.d < 60) continue;
    if (info.h < 80) {
      if (r() < .55) place(houses, x, z, 9 + r() * 14, 6 + r() * 8, 12 + r() * 14, r() < .5 ? 0 : .2, pick(PASTEL), 1 + r() * .98);
      lights.add(x, info.h + 8, z, r() < .65 ? SODIUM : WARM, 22);
    } else if (info.h < 380 && r() < .5) lights.add(x, info.h + 6, z, WARM, 18);
  }
  for (let i = 0; i < 26; i++) {
    const x = 8500 + (r() - .5) * 900, z = -1300 + (r() - .5) * 900, h = 40 + Math.pow(r(), 1.6) * 130;
    const g = r() < .6;
    place(towers, x, z, 26 + r() * 16, h, 24 + r() * 16, .1, g ? pick(GLASS) : pick(STONE), (g ? 2 : 3) + r() * .98);
    if (h > 110) lights.add(x, terrainInfo(x, z).h + h + 6, z, RED, 22, null, 2);
  }
  // Port cranes at the Oakland docks.
  for (let i = 0; i < 12; i++) {
    const x = 7250 + (i % 2) * 40, z = -2700 + i * 75, c = [.82, .80, .78];
    for (const [a, b] of [[-8, -12], [8, -12], [-8, 12], [8, 12]]) towers.add(x + a, 25, z + b, 2.2, 50, 2.2, 0, c, 0);
    towers.add(x, 50, z, 20, 4, 30, 0, c, 0);
    towers.add(x - 32, 62, z, 110, 3, 4, 0, c, 0);
    towers.add(x + 4, 70, z, 3, 20, 3, 0, c, 0);
    lights.add(x - 85, 64, z, RED, 22, null, 2); lights.add(x + 4, 82, z, RED, 20, null, 2);
  }
  // Sausalito and Tiburon hillsides.
  for (let i = 0; i < (LOW ? 700 : 2600); i++) {
    const tib = r() < .4;
    const x = tib ? 400 + r() * 2300 : -3900 + r() * 2200, z = tib ? -7600 + r() * 1300 : -5900 + r() * 1400, info = terrainInfo(x, z);
    if (info.kind !== 'marin' || info.d < 25 || info.h > 160 || info.d > 900) continue;
    if (r() < .6) place(houses, x, z, 9 + r() * 6, 6 + r() * 4, 10 + r() * 5, r() * 3, pick(PASTEL), 1 + r() * .98);
    lights.add(x, info.h + 6, z, r() < .8 ? WARM : WHITE, 18);
  }

  /* ---------- traffic ---------- */
  // Cars: each road is cut into short pieces so the headlights follow the hills.
  const road = (ax, az, bx, bz, n, y = 7) => {
    const len = Math.hypot(bx - ax, bz - az), pieces = Math.max(1, Math.round(len / 260));
    const nx = -(bz - az) / len * 5, nz = (bx - ax) / len * 5;
    for (let p = 0; p < pieces; p++) {
      const x0 = ax + (bx - ax) * p / pieces, z0 = az + (bz - az) * p / pieces;
      const x1 = ax + (bx - ax) * (p + 1) / pieces, z1 = az + (bz - az) * (p + 1) / pieces;
      const y0 = Math.max(hAt(x0, z0), 0) + y, y1 = Math.max(hAt(x1, z1), 0) + y, seg = len / pieces;
      for (let i = 0; i < Math.ceil(n / pieces); i++) {
        const sp = (.010 + r() * .01) * 1500 / seg;
        lights.add(x0 + nx, y0, z0 + nz, WHITE, 11, [x1 - x0, y1 - y0, z1 - z0, sp]);
        lights.add(x1 - nx, y1, z1 - nz, RED, 9, [x0 - x1, y0 - y1, z0 - z1, sp]);
      }
    }
  };
  const mk = t => [MKT.ax + MKT.dx * t, MKT.az + MKT.dz * t];
  road(...mk(0), ...mk(MARKET_LEN), 50);
  road(-20, -3300, -20, -700, 30); road(-2200, -2208, 600, -2208, 34); road(-1500, -1000, -1500, 3200, 30);
  road(1690, -2300, 1590, -2825, 14); road(1590, -2825, 1651, -3098, 8);   // the Embarcadero, along the Ferry Building's front
  road(1630, -3100, 1200, -3420, 14); road(1200, -3420, 300, -3450, 18);
  road(-1600, -3220, -1480, -3070, 3); road(-1480, -3070, -1160, -3070, 4); road(-1160, -3070, -1060, -3220, 3); road(-1060, -3220, 200, -3220, 14);   // round the Palace grounds
  road(1600, -600, 1850, 3600, 34, 14); road(-2200, -300, 1500, -300, 26);
  road(7000, -4300, 7400, 2000, 40, 10); road(-3300, -5000, -1500, -5700, 14, 9);

  /* ---------- natural forest ---------- */
  {
    const B = T.bounds;
    const sp = LOW ? 34 : 21;
    for (let z = B.Z0; z < B.Z1; z += sp) for (let x = B.X0; x < B.X1; x += sp) {
      const jx = x + (r() - .5) * sp, jz = z + (r() - .5) * sp;
      const f = T.coverAt(jx, jz)[1];
      if (f < .05 || r() > Math.min(1, f * 1.25)) continue;
      const h = hAt(jx, jz);
      if (h < 2) continue;
      const slope = Math.abs(hAt(jx + 8, jz) - h) + Math.abs(hAt(jx, jz + 8) - h);
      if (slope > 9) continue;
      const sf = jx > -2400 && jx < 2200 && jz > -3600;
      const kind = sf ? (r() < .12 ? 1 : r() < .25 ? 2 : 3) : (r() < .18 ? 2 : 3);
      const g = .75 + r() * .5, olive = r() < .3;
      trees.push({ x: jx, y: h - 1, z: jz, s: (kind === 3 ? 5 : 6) + r() * 4, kind,
        tint: kind === 2 ? [.06 * g, .12 * g, .08 * g] : kind === 1 ? [.08 * g, .14 * g, .08 * g] : olive ? [.17 * g, .20 * g, .10 * g] : [.10 * g, .17 * g, .09 * g] });
    }
  }

  const n = houses.build(scene) + roofs.build(scene) + towers.build(scene);
  return { instances: n };
}
