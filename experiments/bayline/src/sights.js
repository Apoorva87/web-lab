// The waypoint landmarks, modelled closely enough to hold a postcard shot: the Palace of
// Fine Arts and its lagoon, Lombard Street, Coit Tower, the Ferry Building, City Hall,
// Oracle Park, Alcatraz, Golden Gate Park's museums and Sutro Tower.
//
// Each landmark is a "kit": many small parts, each with its own colour, merged into a few
// meshes (plain stone, floodlit stone, and glowing parts), so a building costs 2–3 draws.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lit } from './gl.js';
import { WARM, WHITE, RED, SODIUM, waterMaterial } from './world.js';
import { LAKES, lakeLevel } from './geo.js';

const TAU = Math.PI * 2;
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
const toColor = c => Array.isArray(c) ? new THREE.Color().setRGB(c[0], c[1], c[2]) : new THREE.Color(c);
// Polar helper used throughout: angle a measured like three.js lathes (x = sin, z = cos).
const polar = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, n = 12, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open);
// An n-sided ring (a collar or entablature) from y=0 to y=h.
function ringGeo(n, ro, ri, h, ph = 0) {
  const s = new THREE.Shape(), hole = new THREE.Path();
  for (let i = 0; i < n; i++) { const a = ph + i / n * TAU; i ? s.lineTo(ro * Math.sin(a), -ro * Math.cos(a)) : s.moveTo(ro * Math.sin(a), -ro * Math.cos(a)); }
  for (let i = 0; i < n; i++) { const a = ph - i / n * TAU; i ? hole.lineTo(ri * Math.sin(a), -ri * Math.cos(a)) : hole.moveTo(ri * Math.sin(a), -ri * Math.cos(a)); }
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2);
}
// A flat plan (list of [x, z]) extruded upward from y=0 to y=h.
function prismGeo(pts, h) {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2);
}
// A hipped roof: a box whose top is pulled in to a ridge (k = 0 gives a pyramid).
function hipGeo(w, h, d, k = .4) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (k * w < d ? (d - w * (1 - k)) / d : k)); }
  g.computeVertexNormals();
  return g;
}
// A pagoda roof: wide, thin and swept up at the eaves.
function eaveGeo(w, h) {
  const g = new THREE.CylinderGeometry(w * .18, w * .72, h, 4, 2, false, Math.PI / 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) + h * .55 * Math.min(1, Math.hypot(p.getX(i), p.getZ(i)) / (w * .6)) ** 3);
  g.computeVertexNormals();
  return g;
}

// fade: [y0, y1, k] darkens floodlit parts with height, as uplights fall off.
// A strip laid on the ground along a path: pts are [x, z]; width w; lifted `lift` above the
// rendered terrain. Returns a geometry in world coordinates.
function ribbonGeo(T, pts, w, lift = .3) {
  const pos = [], idx = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i], [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(bz - az), nz = bx - ax; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    for (const s of [-1, 1]) { const px = x + nx * w / 2 * s, pz = z + nz * w / 2 * s; pos.push(px, T.meshAt(px, pz) + lift, pz); }
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// A sector of sloped ring (stadium seating) between angles t0..t1 (from +x toward +z), from
// radius r0 at height y0 out to r1 at y1, facing inward and up. `paint(i, j)` colours vertices.
function bowlGeo(t0, t1, r0, r1, y0, y1, n, rows, paint) {
  const pos = [], col = [];
  const P = (i, j) => { const t = t0 + (t1 - t0) * i / n, f = j / rows, r = r0 + (r1 - r0) * f; return [Math.cos(t) * r, y0 + (y1 - y0) * f, Math.sin(t) * r]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
    const c = paint ? paint(i, j) : [1, 1, 1];                                   // one colour per quad: a seating section
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { pos.push(...P(i + a, j + b)); col.push(...c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// A vertical curved wall between angles t0..t1 at radius r, facing outward (or inward).
function wallGeo(t0, t1, r, y0, y1, n, out = true) {
  const g = bowlGeo(t0, t1, r, r + .001, y0, y1, n, 1);
  if (out) { const p = g.attributes.position.array; for (let k = 0; k < p.length; k += 9) for (let q = 0; q < 3; q++) { const t = p[k + 3 + q]; p[k + 3 + q] = p[k + 6 + q]; p[k + 6 + q] = t; } }
  g.computeVertexNormals();
  return g;
}

// Orientation (Euler YXZ, for the kit's `r`) that turns +y to point along d.
const alongY = d => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), 'YXZ'); return [e.x, e.y, e.z]; };
// A square beam from p to q (arrays), w thick.
const strut = (K, layer, p, q, w, color) => {
  const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), d = b.clone().sub(a);
  K.add(layer, box(w, d.length(), w), color, { p: a.add(b).multiplyScalar(.5).toArray(), r: alongY(d) });
};

export function kit(fade = null) {
  const layers = new Map();
  // o: { p: [x,y,z], r: [x,y,z] (applied yaw last), s: number | [x,y,z], seed }
  function put(layer, geo, color, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(o.keep && k === 'color')) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    const s = o.s ?? 1, r = o.r ?? [0, 0, 0];
    g.applyMatrix4(M4.compose(V.set(...(o.p ?? [0, 0, 0])), Q.setFromEuler(EU.set(r[0], r[1], r[2], 'YXZ')), typeof s === 'number' ? S.set(s, s, s) : S.set(...s)));
    const n = g.attributes.position.count, c = toColor(color), cols = o.keep ? g.attributes.color.array : new Float32Array(n * 3), py = g.attributes.position;
    for (let i = 0; i < n; i++) {
      const f = fade && layer === 'flood' ? 1 - fade[2] * THREE.MathUtils.smoothstep(py.getY(i), fade[0], fade[1]) : 1;
      if (o.keep) { cols[i * 3] *= c.r * f; cols[i * 3 + 1] *= c.g * f; cols[i * 3 + 2] *= c.b * f; } else { cols[i * 3] = c.r * f; cols[i * 3 + 1] = c.g * f; cols[i * 3 + 2] = c.b * f; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(n).fill(o.seed ?? 0), 1));
    (layers.get(layer) ?? layers.set(layer, []).get(layer)).push(g);
  }
  return {
    add: put,
    stone: (g, c, o) => put('stone', g, c, o),
    flood: (g, c, o) => put('flood', g, c, o),
    glow: (g, c, o) => put('glow', g, c, o),
    // mats: per-layer overrides, e.g. { flood: { emis: .6, glow: 1 } }
    build(scene, at = {}, mats = {}) {
      const out = {};
      const base = { stone: {}, flood: { emis: .42, glow: .6 }, glow: { flat: true, emis: 1 } };
      for (const [name, list] of layers) {
        const mesh = new THREE.Mesh(mergeGeometries(list), lit({ vc: true, h: 0, ...base[name], ...mats[name] }));
        mesh.position.set(at.x ?? 0, at.y ?? 0, at.z ?? 0); mesh.rotation.y = at.rot ?? 0;
        scene.add(mesh); out[name] = mesh;
      }
      return out;
    }
  };
}

export function buildSights(scene, T, lights, trees) {
  const hAt = T.hAt;
  const spin = [];
  const tree = (x, z, s, kind = 0, tint = [.1, .17, .09]) => trees.push({ x, y: hAt(x, z) - 1, z, s, kind, tint });

  /* ---------- lakes (Golden Gate Park and the Palace lagoon) ---------- */
  let lagoon = null;
  LAKES.forEach((L, i) => {
    const lv = lakeLevel(L);
    const g = L.island ? new THREE.RingGeometry(L.island - 4, L.r + 4, 48, 1) : new THREE.CircleGeometry(L.r + 4, 48);
    const lake = new THREE.Mesh(g.rotateX(-Math.PI / 2), waterMaterial(lv, i === 4 ? .08 : .18));
    lake.position.set(L.x, lv, L.z); lake.layers.set(2); scene.add(lake);
    if (i === 4) lagoon = { mesh: lake, level: lv, uniforms: lake.material.uniforms };
  });

  /* ---------- Palace of Fine Arts: rotunda, curved colonnades, the lagoon ---------- */
  {
    const X = -1360, Z = -3295, Y = hAt(X, Z);
    const K = kit([4, 52, .55]);
    const st = 0xcf9e70, stL = 0xddb388, stD = 0xa77d58, domeC = 0xb46c45, ribC = 0xd49764;
    // Rotunda: an open octagon of clustered columns under an entablature, drum and ribbed dome.
    K.flood(cyl(21.5, 22.5, 3.6, 8), stD);
    K.stone(cyl(13.5, 13.5, .3, 24), 0x3a2a24, { p: [0, 1.95, 0] });
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const at = (rad, tan, y) => [sa * rad + ca * tan, y, ca * rad - sa * tan];
      K.flood(box(4.2, 1.3, 3.8), st, { p: at(16.5, 0, 2.45), r: [0, a, 0] });
      for (const [dr, dt] of [[-1.1, -1.35], [-1.1, 1.35], [1.1, -1.35], [1.1, 1.35]]) {
        K.flood(cyl(.66, .78, 15, 10), st, { p: at(16.5 + dr, dt, 3.1 + 7.5) });
        K.flood(box(1.9, .9, 1.9), stL, { p: at(16.5 + dr, dt, 18.55), r: [0, a, 0] });
      }
      K.flood(box(2.2, 3.6, 2.2), stL, { p: at(19.2, 0, 23.2 + 1.8), r: [0, a, 0] });        // a sculpture group on each corner
      K.flood(box(1.3, 1.6, 1.3), stL, { p: at(19.2, 0, 23.2 + 4.4), r: [0, a, 0] });
      const f = a + TAU / 16;                                                             // relief panels on the drum faces
      K.flood(box(7.2, 4.6, .5), stL, { p: polar(f, 14.95, 27.8), r: [0, f, 0] });
    }
    K.flood(ringGeo(8, 19.8, 14.2, 3.5), st, { p: [0, 18.95, 0] });                       // entablature
    K.flood(ringGeo(8, 20.8, 14.2, .8), stL, { p: [0, 22.4, 0] });                          // cornice
    K.flood(cyl(14.7, 15.2, 9, 8), st, { p: [0, 23.2 + 4.5, 0] });                          // drum
    K.flood(cyl(16.2, 15.4, 1.2, 8), stL, { p: [0, 32.8, 0] });
    const prof = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12 * Math.PI / 2; prof.push(new THREE.Vector2(Math.max(.01, 15 * Math.cos(t)), 33.4 + 16 * Math.sin(t))); }
    K.flood(new THREE.LatheGeometry(prof, 16), domeC);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU, pts = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI * .46; pts.push(new THREE.Vector3(...polar(a, 15.3 * Math.cos(t), 33.4 + 16.3 * Math.sin(t)))); }
      K.flood(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .42, 4), ribC);
    }
    K.flood(cyl(2.5, 2.7, 3.2, 8), stL, { p: [0, 50.6, 0] });
    K.flood(new THREE.ConeGeometry(3, 2.6, 8), domeC, { p: [0, 53.5, 0] });
    for (let k = 0; k < 8; k++) lights.add(X + Math.sin(k / 8 * TAU) * 21, Y + 1.5, Z + Math.cos(k / 8 * TAU) * 21, WARM, 7);

    // Colonnades: two arcs of paired columns wrapping the lagoon, with planter boxes on top.
    const L = LAKES[4], cx = L.x - X, cz = L.z - Z;
    const ar = Math.atan2(-cx, -cz), R1 = 84, R2 = 91.5, Rm = (R1 + R2) / 2;
    const bay = 6.6 / Rm;
    for (const side of [-1, 1]) for (let b = 0; b < 12; b++) {
      const a = ar + side * (.29 + (b + .5) * bay), ca = Math.cos(a), sa = Math.sin(a);
      const P = (rad, tan, y) => [cx + sa * rad + ca * tan, y, cz + ca * rad - sa * tan];
      const chord = 2 * Rm * Math.sin(bay / 2);
      K.flood(box(chord + .1, 2.4, 10.5), stD, { p: P(Rm, 0, -.6), r: [0, a, 0] });
      for (const R of [R1, R2]) for (const t of [-1, 1]) {
        K.flood(box(1.5, .8, 1.5), stL, { p: P(R, t * .85, .9), r: [0, a, 0] });
        K.flood(cyl(.52, .6, 12, 8), st, { p: P(R, t * .85, 1.3 + 6) });
        K.flood(box(1.4, .7, 1.4), stL, { p: P(R, t * .85, 13.65), r: [0, a, 0] });
      }
      K.flood(box(chord * R2 / Rm + .2, 2.2, 9.4), st, { p: P(Rm, 0, 15.1), r: [0, a, 0] });
      K.flood(box(chord * R2 / Rm + .5, .7, 10.2), stL, { p: P(Rm, 0, 16.55), r: [0, a, 0] });
      if (b % 3 === 1) {                                                                  // a planter box, its corners held by figures
        K.flood(box(3.8, 3.6, 5), st, { p: P(Rm, 0, 18.7), r: [0, a, 0] });
        K.stone(box(3.4, .7, 4.6), 0x32402a, { p: P(Rm, 0, 20.8), r: [0, a, 0] });
        for (const [dt, dr] of [[-1.9, -2.5], [-1.9, 2.5], [1.9, -2.5], [1.9, 2.5]]) K.flood(box(.8, 2.8, .8), stL, { p: P(Rm + dr, dt, 18.4), r: [0, a, 0] });
      }
      if (b % 2 === 0) lights.add(X + P(R1 - 2, 0, 0)[0], Y + 1, Z + P(R1 - 2, 0, 0)[2], WARM, 6);
    }
    // The exhibition hall: a long curved shed behind the colonnade.
    for (let a = ar - .85; a < ar + .85; a += .05) {
      const P = (rad, y) => [cx + Math.sin(a) * rad, y, cz + Math.cos(a) * rad];
      K.stone(box(7, 17, 22), 0x6e5240, { p: P(132, 6.5), r: [0, a, 0] });
      K.stone(box(7, 2.5, 20), 0x4e3a2e, { p: P(132, 16), r: [0, a, 0] });
    }
    K.build(scene, { x: X, y: Y, z: Z }, { flood: { emis: .3, glow: .7 } });
    // Paths and lamps around the lagoon, willows and eucalyptus behind.
    for (let k = 0; k < 28; k++) {
      const a = k / 28 * TAU, x = L.x + Math.sin(a) * (L.r + 7), z = L.z + Math.cos(a) * (L.r + 7);
      if (Math.abs(((a - ar + Math.PI) % TAU + TAU) % TAU - Math.PI) < .5) continue;
      lights.add(x, hAt(x, z) + 3.2, z, [1, .78, .5], 6);
    }
    for (let k = 0; k < 18; k++) {
      const a = ar + Math.PI + (k / 17 - .5) * 3.6, rr = L.r + 14 + (k % 3) * 5;
      if (Math.abs(a - ar - Math.PI) < .7) continue;                                       // keep the view across the water open
      tree(L.x + Math.sin(a) * rr, L.z + Math.cos(a) * rr, 5 + (k % 4), k % 3 ? 0 : 3, [.09, .16, .08]);
    }
    for (let k = 0; k < 26; k++) {
      const a = ar + (k / 25 - .5) * 2.4, rr = 140 + (k % 4) * 9;
      tree(L.x + Math.sin(a) * rr, L.z + Math.cos(a) * rr, 7 + (k % 5), 2, [.06, .12, .08]);
    }
  }

  /* ---------- Lombard Street: eight hairpins down one block of Russian Hill ---------- */
  {
    const z0 = -3128, xa = 137, xb = 238, legs = 9;
    const K = kit();
    const path = [];
    for (let i = 0; i <= 360; i++) {
      const u = i / 360, ph = u * legs * Math.PI - Math.PI / 2;
      path.push([xa + (xb - xa) * u, z0 + 5.6 * (2 / Math.PI) * Math.asin(.97 * Math.sin(ph)) / (2 / Math.PI * Math.asin(.97))]);
    }
    const edge = (side, w) => Array.from({ length: 41 }, (_, i) => [xa - 2 + (xb - xa + 4) * i / 40, z0 + side * (10 - w / 2)]);
    K.stone(ribbonGeo(T, edge(0, 0).map(([x]) => [x, z0]), 15.4, .18), 0x23391f);                  // gardens
    for (const side of [-1, 1]) {
      K.stone(ribbonGeo(T, edge(side, 2.4), 2.4, .26), 0x8d8780);                                  // stepped sidewalks
      for (let x = xa; x < xb; x += 1.6) K.stone(box(2.4, .12, .18), 0x5e5954, { p: [x, T.meshAt(x, z0 + side * 8.8) + .38, z0 + side * 8.8] });
      K.stone(ribbonGeo(T, edge(side, .5).map(([x, z]) => [x, z - side * 1.45]), .5, .7), 0x1c2d19);   // boxwood hedge
    }
    K.stone(ribbonGeo(T, path, 4.4, .36), 0x7c3022);                                                // red brick roadway
    const r = (i => () => (i = (i * 16807) % 2147483647) / 2147483647)(42);
    const FLOWERS = [0xb84a72, 0x9c2a36, 0xc77a98, 0x6e4a90, 0xd9b2c0, 0xa8405e, 0x34502a, 0x2a4224, 0x3d5c30];
    for (let k = 0; k < 520; k++) {
      const x = xa + r() * (xb - xa), z = z0 + (r() - .5) * 14;
      const u = (x - xa) / (xb - xa), ph = u * legs * Math.PI - Math.PI / 2;
      const zr = z0 + 5.6 * (2 / Math.PI) * Math.asin(.97 * Math.sin(ph)) / (2 / Math.PI * Math.asin(.97));
      if (Math.abs(z - zr) < 3.4) continue;
      const s = .45 + r() * .55;
      K.stone(new THREE.IcosahedronGeometry(s, 1), FLOWERS[(r() * FLOWERS.length) | 0], { p: [x, T.meshAt(x, z) + .25 + s * .5, z], s: [1.2, .7, 1.2] });
    }
    K.build(scene);
    for (let k = 0; k <= 360; k += 30) { const [x, z] = path[k]; lights.add(x, T.meshAt(x, z) + 3.4, z + (k % 60 ? 2.6 : -2.6), [1, .74, .45], 5); }
    for (let leg = 0; leg < legs; leg++) {                                                         // a slow line of cars, downhill only
      const [x1, z1] = path[Math.round(leg / legs * 360) + 4], [x2, z2] = path[Math.round((leg + 1) / legs * 360) - 4];
      const y1 = T.meshAt(x1, z1) + 1, y2 = T.meshAt(x2, z2) + 1;
      lights.add(x1, y1, z1, [1, .92, .8], 4, [x2 - x1, y2 - y1, z2 - z1, .07]);
      lights.add(x1, y1, z1, [1, .12, .06], 3.4, [x2 - x1, y2 - y1, z2 - z1, .07]);
    }
    for (const [x, z] of [[134, z0 - 11], [241, z0 + 11], [190, z0 - 11.5]]) tree(x, z, 3.2, 1, [.08, .15, .08]);
  }

  /* ---------- Coit Tower: a fluted column on Telegraph Hill ---------- */
  {
    const X = 700, Z = -3230, Y = hAt(X, Z);
    const K = kit([4, 70, .32]);
    const st = 0xe6d8bf, stL = 0xf0e6d2, win = [1.3, .86, .5];
    K.flood(box(36, 3, 26), 0xd2c4aa, { p: [0, -.5, 0] });                                         // terrace
    K.flood(box(28, 7, 19), st, { p: [0, 3.5, 0] });                                               // the base building
    K.flood(box(29, 1, 20), stL, { p: [0, 7.4, 0] });
    for (let k = -3; k <= 3; k++) for (const s of [-1, 1]) K.glow(box(2, 3.6, .3), win, { p: [k * 3.6, 3, s * 9.6] });   // arched windows (murals inside)
    for (let k = -2; k <= 2; k++) for (const s of [-1, 1]) K.glow(box(.3, 3.6, 2), win, { p: [s * 14.1, 3, k * 3.4] });
    K.add('fluted', cyl(5.3, 5.7, 50, 32), st, { p: [0, 8 + 25, 0] });                             // the shaft
    for (let k = 0; k < 8; k++) for (const y of [16, 26, 36, 46]) {                                // slit windows up the flutes
      const a = (k + .5) / 8 * TAU;
      K.glow(box(.45, 3.2, .3), [.9, .62, .36], { p: polar(a, 5.42 - (y - 8) * .008, 8 + y - 8), r: [0, a, 0] });
    }
    K.flood(cyl(6.1, 5.6, 1.4, 32), stL, { p: [0, 58.7, 0] });                                       // observation level: 16 arches
    K.flood(cyl(5.8, 5.8, 6.2, 32), st, { p: [0, 62.5, 0] });
    for (let k = 0; k < 16; k++) { const a = (k + .5) / 16 * TAU; K.glow(box(1.25, 3.8, .3), [1.4, .98, .62], { p: polar(a, 5.86, 62.3), r: [0, a, 0] }); }
    K.flood(cyl(6.5, 6.1, 1.1, 32), stL, { p: [0, 66.1, 0] });
    for (let k = 0; k < 32; k++) { const a = k / 32 * TAU; if (k % 2) K.flood(box(1.1, 1.1, .6), stL, { p: polar(a, 6.15, 67.2), r: [0, a, 0] }); }   // crenellated parapet
    K.flood(cyl(4.6, 5.2, 1.4, 32), 0xcfc2aa, { p: [0, 67.3, 0] });
    K.build(scene, { x: X, y: Y, z: Z }, { flood: { emis: .3, glow: .5 }, fluted: { emis: .3, glow: .5, flute: 1.05 } });
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; lights.add(X + Math.sin(a) * 22, Y + 1.5, Z + Math.cos(a) * 22, WARM, 9); }
    lights.add(X, Y + 69, Z, [1, .9, .7], 10);
  }

  /* ---------- Ferry Building: the long arcade and its clock tower ---------- */
  {
    const X = 1650, Z = -2955, Y = 1.5;
    const K = kit([10, 90, .3]);
    const st = 0xdcd0b8, stL = 0xebe2cf, win = [1.25, .82, .46], winHi = [.9, .62, .36];
    K.stone(box(232, 4, 58), 0x45423f, { p: [0, -2, 2] });                                            // the pier
    K.flood(box(196, 13, 30), st, { p: [0, 6.5, 0] });
    K.flood(box(198, 1.2, 31.4), stL, { p: [0, 13.4, 0] });
    K.stone(box(186, 3.6, 11), 0x575c63, { p: [0, 15.6, 0] });                                         // clerestory over the nave
    K.glow(box(180, .6, 11.2), [.8, .62, .4], { p: [0, 16.4, 0] });
    for (const e of [-1, 1]) { K.flood(box(16, 16.5, 32.4), stL, { p: [e * 91, 8.25, 0] }); K.flood(box(17, 1.2, 33.4), stL, { p: [e * 91, 17, 0] }); }
    for (let x = -80; x <= 80; x += 5.2) {
      if (Math.abs(x) < 10) continue;
      for (const s of [-1, 1]) {
        K.glow(box(2.6, 5.4, .3), win, { p: [x, 4.2, s * 15.05] });                                      // ground-floor arcade
        K.flood(box(3.4, .6, .5), stL, { p: [x, 7.2, s * 15.1] });
        K.glow(box(1.7, 2.6, .3), winHi, { p: [x, 10.2, s * 15.05] });
      }
    }
    for (const s of [-60, -20, 25, 62]) { K.stone(box(7, 3, 24), 0x34312f, { p: [s, 1.2, 27] }); lights.add(X + Math.sin(1.35) * 38 + Math.cos(1.35) * s, Y + 4, Z + Math.cos(1.35) * 38 - Math.sin(1.35) * s, WHITE, 6); }
    // The tower, after Seville's Giralda: shaft, clock stage, belfry, lantern.
    K.flood(box(15, 44, 15), st, { p: [0, 22, 0] });
    for (const f of [0, 1, 2, 3]) {
      const a = f * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
      const at = (t, y, d = 7.6) => [sa * d + ca * t, y, ca * d - sa * t];
      for (const t of [-5.6, -1.9, 1.9, 5.6]) K.flood(box(1.1, 30, .7), stL, { p: at(t, 29), r: [0, a, 0] });   // pilasters
      for (const t of [-3.7, 0, 3.7]) for (const y of [20, 27, 34]) K.glow(box(.9, 3, .3), winHi, { p: at(t, y), r: [0, a, 0] });
      K.stone(new THREE.CircleGeometry(4.3, 32), 0x8a7f6c, { p: at(0, 49.5, 7.62), r: [0, a, 0] });       // clock bezel and face
      K.glow(new THREE.CircleGeometry(3.6, 32), [1.7, 1.55, 1.25], { p: at(0, 49.5, 7.66), r: [0, a, 0] });
      K.stone(box(.25, 2.7, .1), 0x2a2622, { p: at(.5, 50.3, 7.72), r: [0, a, -.55] });               // the hands
      K.stone(box(.25, 2, .1), 0x2a2622, { p: at(-.7, 49.1, 7.72), r: [0, a, 2.2] });
      for (const t of [-3.2, 0, 3.2]) K.glow(box(1.8, 5.2, .3), [1.3, .95, .6], { p: at(t, 59.5, 6.05), r: [0, a, 0] });   // belfry arches
      for (const t of [-1.8, 1.8]) K.glow(box(1.3, 3.4, .3), [1.3, .95, .6], { p: at(t, 68.8, 4.05), r: [0, a, 0] });
    }
    K.flood(box(15.4, 11, 15.4), stL, { p: [0, 49.5, 0] });
    K.flood(box(17, 1.3, 17), stL, { p: [0, 55.7, 0] });
    K.flood(box(12, 9, 12), st, { p: [0, 60.8, 0] });
    K.flood(box(13.6, 1, 13.6), stL, { p: [0, 65.8, 0] });
    K.flood(box(8, 5.6, 8), st, { p: [0, 69.1, 0] });
    K.flood(box(9.2, .8, 9.2), stL, { p: [0, 72.3, 0] });
    K.flood(cyl(3.4, 3.8, 3.6, 8), stL, { p: [0, 74.5, 0] });
    K.flood(new THREE.SphereGeometry(3.6, 16, 6, 0, TAU, 0, Math.PI / 2), 0xc9b48a, { p: [0, 76.3, 0], s: [1, 1.15, 1] });
    K.flood(cyl(.9, 1.1, 3, 8), stL, { p: [0, 81.8, 0] });
    K.stone(cyl(.12, .14, 9, 4), 0x9a948a, { p: [0, 87.5, 0] });
    K.build(scene, { x: X, y: Y, z: Z, rot: 1.35 }, { flood: { emis: .34, glow: .4 } });
    lights.add(X, Y + 92, Z, RED, 14, null, 2);
    for (let s = -95; s <= 95; s += 10) for (const d of [-17, 17]) lights.add(X + Math.sin(1.35) * d + Math.cos(1.35) * s, Y + 5.5, Z + Math.cos(1.35) * d - Math.sin(1.35) * s, [1, .8, .52], 5);
  }

  /* ---------- City Hall: Beaux-Arts wings, a colonnaded drum and the gilded dome ---------- */
  {
    const X = 310, Z = -1450, Y = hAt(X, Z) - 1;
    const K = kit([10, 95, .38]);
    const st = 0xd9cfbc, stL = 0xe9e0cf, gold = 0xc89a52, goldL = 0xf0c870, win = [1.15, .76, .42];
    K.flood(box(126, 10, 84), 0xc7bca9, { p: [0, 5, 0] });                                                  // rusticated base
    K.flood(box(122, 15, 80), st, { p: [0, 17.5, 0] });                                                     // piano nobile
    for (const side of [-1, 1]) for (let x = -42.7; x <= 43; x += 5.4) {
      if (Math.abs(x) < 21) continue;
      K.glow(box(2.2, 5.6, .3), win, { p: [x, 18, side * 40.1] });
      K.glow(box(1.9, 3, .3), [.85, .56, .32], { p: [x, 5.6, side * 42.1] });
    }
    for (const e of [-1, 1]) for (let z = -36; z <= 36; z += 6) for (const y of [6, 18]) K.glow(box(.3, y > 10 ? 5.2 : 3, 2), y > 10 ? win : [.85, .56, .32], { p: [e * 64.1, y, z] });
    K.flood(box(127, 1.6, 85), stL, { p: [0, 25.8, 0] });                                                   // cornice and balustrade
    K.flood(box(124, 1.6, 82), st, { p: [0, 27.4, 0] });
    for (const e of [-1, 1]) {                                                                              // corner pavilions
      K.flood(box(22, 29, 88), st, { p: [e * 53, 14.5, 0] });
      for (const side of [-1, 1]) for (const x of [-6, 0, 6]) for (const y of [6, 18]) K.glow(box(2, y > 10 ? 5.2 : 3, .3), y > 10 ? win : [.85, .56, .32], { p: [e * 53 + x, y, side * 44.1] });
      K.flood(box(23.5, 1.6, 89.5), stL, { p: [e * 53, 29.6, 0] });
    }
    for (const side of [-1, 1]) for (let x = -40; x <= 40; x += 5.4) {                                     // engaged columns along the long fronts
      if (Math.abs(x) < 20) continue;
      K.flood(cyl(.75, .85, 14, 10), stL, { p: [x, 17.5, side * 40.8] });
    }
    for (const side of [-1, 1]) {                                                                           // the central porticos
      K.flood(box(42, 26, 6), st, { p: [0, 13, side * 43] });
      for (let k = -2.5; k <= 2.5; k++) K.flood(cyl(1.25, 1.4, 17, 12), stL, { p: [k * 6.8, 18.5, side * 46.6] });
      K.flood(box(44, 3.4, 8), stL, { p: [0, 28.7, side * 45.6] });
      K.flood(box(20, 5, 5), st, { p: [0, 32.9, side * 45] });
      K.flood(box(9, 3.2, 3), stL, { p: [0, 37, side * 45] });                                              // sculpture group
      K.flood(box(38, 1.5, 14), 0xd8d0c2, { p: [0, 1, side * 50] });                                       // steps
      K.flood(box(34, 1.5, 10), 0xd8d0c2, { p: [0, 2.5, side * 49] });
      for (let k = -2; k <= 2; k++) K.glow(box(3, 6.5, .3), [1.25, .86, .52], { p: [k * 6.8, 9.5, side * 46.1] });
    }
    K.flood(box(48, 9, 48), st, { p: [0, 31.5, 0] });                                                       // dome base
    for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) K.flood(box(9, 5, 9), stL, { p: [a * 21, 38, b * 21] });
    K.flood(cyl(17.6, 17.6, 15, 32), 0xd9d2c4, { p: [0, 43.5, 0] });                                       // drum
    for (let k = 0; k < 32; k++) {
      const a = (k + .5) / 32 * TAU;
      K.flood(cyl(.62, .7, 12.4, 8), stL, { p: polar(a, 19.9, 43.4) });                                      // peristyle
      if (k % 2) K.glow(box(2, 5.6, .3), [1.3, .9, .55], { p: polar(a, 17.7, 43), r: [0, a, 0] });
    }
    K.flood(ringGeo(32, 21.2, 17, 2.2), stL, { p: [0, 49.6, 0] });
    K.flood(cyl(18.6, 19.4, 4.4, 32), st, { p: [0, 54, 0] });                                              // attic
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; K.glow(new THREE.CircleGeometry(.9, 12), [1.2, .85, .5], { p: polar(a, 18.75, 54), r: [0, a, 0] }); }
    const prof = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14 * Math.PI / 2; prof.push(new THREE.Vector2(Math.max(.01, 18.4 * Math.cos(t)), 56.2 + 25 * Math.sin(t))); }
    K.flood(new THREE.LatheGeometry(prof, 32), gold);
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * TAU, pts = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI * .44; pts.push(new THREE.Vector3(...polar(a, 18.65 * Math.cos(t), 56.2 + 25.3 * Math.sin(t)))); }
      K.flood(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .38, 4), goldL);
    }
    K.flood(cyl(4.4, 4.6, 6.5, 16), stL, { p: [0, 83.3, 0] });                                             // lantern
    for (let k = 0; k < 8; k++) K.glow(box(1.2, 3.6, .3), [1.5, 1.1, .65], { p: polar((k + .5) / 8 * TAU, 4.45, 83.3), r: [0, (k + .5) / 8 * TAU, 0] });
    K.flood(new THREE.SphereGeometry(4.6, 16, 6, 0, TAU, 0, Math.PI / 2), goldL, { p: [0, 86.6, 0], s: [1, .8, 1] });
    K.flood(cyl(1.2, 1.5, 3.6, 8), goldL, { p: [0, 91.8, 0] });
    K.flood(new THREE.ConeGeometry(1.3, 4, 8), goldL, { p: [0, 95.6, 0] });
    K.build(scene, { x: X, y: Y, z: Z }, { flood: { emis: .24, glow: .6 } });
    lights.add(X, Y + 98, Z, [1, .85, .55], 14);
    for (let x = -50; x <= 50; x += 10) for (const z of [72, 92]) { lights.add(X + x, hAt(X + x, Z + z) + 4, Z + z, [1, .82, .55], 6); tree(X + x + 5, Z + z + 5, 3.4, 0, [.1, .17, .09]); }
  }

  /* ---------- Oracle Park: a brick ballpark on the cove ---------- */
  {
    const X = 1650, Z = -1830;
    let Y = 3;
    for (let a = 0; a < TAU; a += .4) for (const r of [0, 40, 80]) Y = Math.max(Y, hAt(X + Math.cos(a) * r, Z + Math.sin(a) * r));
    const K = kit();
    const r = (i => () => (i = (i * 16807) % 2147483647) / 2147483647)(7);
    const crowd = (i, j) => { const k = r(), b = j % 5 === 4 ? .7 : 1; return (k < .62 ? [.12, .19, .16] : k < .8 ? [.2, .24, .22] : k < .9 ? [.34, .24, .18] : [.3, .3, .34]).map(v => v * b); };
    K.flood(new THREE.CircleGeometry(84, 64).rotateX(-Math.PI / 2), 0x2d7436, { p: [0, .55, 0] });          // the outfield
    for (let k = -6; k <= 6; k += 2) K.flood(box(5.6, .05, Math.sqrt(Math.max(1, 80 * 80 - (k * 6) ** 2)) * 2 - 6), 0x37853f, { p: [k * 6 + 3, .6, 0] });   // mowing stripes
    K.flood(ringGeo(48, 84, 78, .08), 0x9a6a44, { p: [0, .6, 0] });                                        // warning track
    K.flood(box(34, .09, 34), 0xa4704a, { p: [-44, .64, 0], r: [0, Math.PI / 4, 0] });                       // infield dirt, grass, bases
    K.flood(box(24, .1, 24), 0x2f7a3a, { p: [-44, .66, 0], r: [0, Math.PI / 4, 0] });
    K.flood(cyl(3, 3, .14, 16), 0xa4704a, { p: [-44, .7, 0] });
    K.flood(cyl(4, 4, .12, 16), 0xa4704a, { p: [-62, .68, 0] });
    for (const [bx, bz] of [[-62, 0], [-44, -18], [-26, 0], [-44, 18]]) K.glow(box(.8, .2, .8), [1.3, 1.3, 1.25], { p: [bx + (bx === -62 ? 1.5 : 0), .8, bz], r: [0, Math.PI / 4, 0] });
    for (const s of [-1, 1]) K.glow(box(70, .12, .25), [1.1, 1.1, 1.05], { p: [-62 + 24.7, .78, s * 24.7], r: [0, -s * Math.PI / 4, 0] });
    const lo = 40 * Math.PI / 180, hi = 320 * Math.PI / 180;
    K.flood(bowlGeo(lo, hi, 86, 108, 1, 13, 64, 10, crowd), 0xffffff, { keep: true });                    // lower deck
    K.flood(wallGeo(lo, hi, 86, 0, 2.6, 64, false), 0x2a4a3a);
    K.flood(wallGeo(lo, hi, 108.2, 12.6, 16.4, 64, false), 0x3a3a40);                                      // club level fascia
    K.glow(wallGeo(lo, hi, 108.4, 13.6, 15.2, 64, false), [.9, .7, .45]);
    const ua = 95 * Math.PI / 180, ub = 265 * Math.PI / 180;
    K.flood(bowlGeo(ua, ub, 110, 126, 16.4, 32, 40, 8, crowd), 0xffffff, { keep: true });                   // upper deck
    K.flood(wallGeo(lo, hi, 130, -2, 30, 72), 0x8e4b34);                                                   // the brick outer wall
    for (let a = lo + .04; a < hi; a += .055) {                                                              // its arches, lit from within
      for (const y of [4, 12, 20]) K.glow(box(.3, y === 4 ? 6 : 4.4, 3.2), y === 4 ? [1.2, .78, .42] : [.75, .5, .3], { p: [Math.cos(a) * 130.3, y, Math.sin(a) * 130.3], r: [0, -a, 0] });
    }
    K.flood(wallGeo(-lo, lo, 92, 0, 4, 12, false), 0x2a3b33);                                              // the right-field wall on the cove
    { const sx = 106, sz = 40, dx = -62 - sx, dz = -sz, l = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);   // scoreboard, facing home plate
      K.stone(box(2.4, 16, 36), 0x1c2226, { p: [sx, 14, sz], r: [0, yaw, 0] });
      K.glow(box(.3, 12, 32), [.42, .55, .5], { p: [sx + dx / l * 1.3, 15, sz + dz / l * 1.3], r: [0, yaw, 0] }); }
    // The giant glove in left field.
    K.flood(new THREE.SphereGeometry(5.4, 16, 10), 0x7a4a2a, { p: [96, 16, -50], s: [1, 1.15, .62], r: [0, .5, 0] });
    for (let k = 0; k < 4; k++) K.flood(new THREE.CapsuleGeometry(1.15, 5, 4, 8), 0x7a4a2a, { p: [96 - 1.5 + k * 1.1, 23 + Math.sin(k * .9) * .8, -50 + (k - 1.5) * 2.4], r: [0, .5, (k - 1.5) * .12] });
    K.flood(cyl(1.6, 2, 10, 8), 0x51545a, { p: [96, 6, -50] });
    K.build(scene, { x: X, y: Y, z: Z }, { flood: { emis: .3, glow: .3 } });
    for (let k = 0; k < 8; k++) {                                                                            // light banks on the roof
      const t = (60 + k * 34) * Math.PI / 180, px = X + Math.cos(t) * 124, pz = Z + Math.sin(t) * 124;
      for (let i = 0; i < 12; i++) lights.add(px + (i % 4 - 1.5) * 2.4, Y + 44 + (i >> 2) * 2.2, pz, [1, 1, .95], 18);
    }
  }

  /* ---------- Alcatraz: the cellhouse, lighthouse, water tower and dock ---------- */
  {
    const X = -520, Z = -4720, rot = .2, c = Math.cos(rot), s = Math.sin(rot);
    const W = (u, v) => [X + u * c + v * s, Z - u * s + v * c];
    const g = (u, v) => hAt(...W(u, v));
    const K = kit([0, 60, .25]);
    const shore = (u, side = 1) => { let v = 0; while (v < 140 && g(u, v * side) > 2.5) v += 2; return v * side; };   // first point near sea level
    const top = g(0, -6);
    K.flood(box(84, 15, 26), 0xc9c0ae, { p: [4, top + 5.5, -6], seed: 3.83 });                             // the cellhouse
    K.stone(box(86, 1.4, 28), 0x6a6862, { p: [4, top + 13.6, -6] });
    K.stone(box(70, 1.6, 8), 0x55585c, { p: [4, top + 14.8, -6] });
    K.flood(box(14, 18, 20), 0xd2c9b8, { p: [-40, top + 7, -6], seed: 3.2 });                              // administration wing
    const lb = g(-56, -2);
    K.flood(cyl(1.7, 2.4, 25, 8), 0xf0ebe0, { p: [-56, lb + 12.5, -2] });                                // lighthouse
    K.stone(cyl(3, 3, .6, 12), 0x3c3a38, { p: [-56, lb + 25.3, -2] });
    K.glow(cyl(1.4, 1.4, 2.6, 12), [2, 1.9, 1.6], { p: [-56, lb + 27, -2] });
    K.stone(new THREE.ConeGeometry(1.8, 1.8, 12), 0x2c2a28, { p: [-56, lb + 29.2, -2] });
    const wh = g(-40, 12);
    for (const [a, b] of [[0, 0], [9, 0], [0, 7], [9, 7]]) K.stone(box(.9, 9, .9), 0x4a4644, { p: [-44.5 + a, wh + 4, 8.5 + b] });   // the warden's house, a ruin
    K.stone(box(10, 3.5, 8), 0x55504c, { p: [-40, wh + 1.5, 12] });
    const wt = g(56, -22);
    for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) K.stone(cyl(.35, .45, 18, 6), 0x9a8e84, { p: [56 + a, wt + 9, -22 + b] });   // water tower
    K.flood(cyl(4.4, 4.4, 7, 16), 0xe2ddd2, { p: [56, wt + 21.5, -22] });
    K.flood(new THREE.ConeGeometry(4.6, 2.4, 16), 0xb8b0a4, { p: [56, wt + 26.2, -22] });
    const ph = g(78, -8);
    K.flood(box(13, 9, 10), 0xb8ae9e, { p: [78, ph + 4, -8] });                                            // power house and its chimney
    K.stone(cyl(1.2, 1.5, 22, 10), 0x7a706a, { p: [84, ph + 11, -10] });
    const sv = shore(62);
    K.flood(box(46, 16, 15), 0xcfc6b4, { p: [62, 6, sv - 6], seed: 3.44 });                                // Building 64 at the dock
    K.stone(box(47, 1, 16), 0x55524e, { p: [62, 14.4, sv - 6] });
    K.glow(box(30, 1.6, .3), [1.5, 1.35, 1.1], { p: [62, 11.6, sv + 1.6] });                                // its sign board, lit
    K.stone(box(44, 2.4, 12), 0x44423f, { p: [64, .4, sv + 8] });                                          // dock
    K.flood(box(5, 6, 5), 0xd6cec0, { p: [38, 9, sv + 6] });                                               // guard tower on stilts
    for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) K.stone(box(.5, 7, .5), 0x55524e, { p: [38 + a, 3, sv + 6 + b] });
    for (const u of [-30, -10, 10]) { const v = shore(u); K.flood(box(18, 7, 10), 0xbfb6a6, { p: [u, Math.max(2, g(u, v - 6)) + 2, v - 6], seed: 3.6 }); }   // workshops along the shore
    K.build(scene, { x: X, z: Z, rot }, { flood: { emis: .36, glow: .4 } });                    // parts are in island (u, v) coordinates
    lights.add(...(([x, z]) => [x, lb + 27.5, z])(W(-56, -2)), [1, .95, .8], 70, null, 2);
    lights.add(...(([x, z]) => [x, wt + 26, z])(W(56, -22)), RED, 16, null, 2);
    for (let k = 0; k < 9; k++) { const u = -20 + k * 10, v = shore(u) - 14, [x, z] = W(u, v); lights.add(x, g(u, v) + 4, z, SODIUM, 7); }
    for (let k = 0; k < 6; k++) { const [x, z] = W(42 + k * 8, sv + 12); lights.add(x, 2.8, z, [1, .82, .55], 6); }
    for (const [u, v] of [[-20, 18], [-8, 22], [20, 20], [30, -24], [-30, -24], [-62, 14], [70, 12]]) { const [x, z] = W(u, v); tree(x, z, 4.5, 3, [.08, .14, .08]); }
  }

  /* ---------- Golden Gate Park: the Music Concourse, de Young, the Academy, the Tea Garden ---------- */
  {
    const CX = -975, CZ = -1238, CY = hAt(CX, CZ);
    // de Young: a long copper hall under a cantilevered roof, and its twisting tower.
    {
      const X = -995, Z = -1302, Y = hAt(X, Z) - .5, K = kit();
      const cu = 0x8a5f40, cuD = 0x553a2a;
      K.add('copper', box(118, 13, 50), cu, { p: [0, 6.5, 0] });
      K.stone(box(134, 1.2, 64), cuD, { p: [0, 13.6, 2] });
      K.glow(box(96, 1.6, .3), [.95, .66, .38], { p: [-4, 3.4, 25.1] });
      K.glow(box(12, 7, .3), [1.15, .82, .5], { p: [-30, 4.5, 25.1] });                                      // the entrance court
      const TX = 46, TZ = 6;
      for (let k = 0; k < 22; k++) {
        const sc = 1 - k * .006;
        K.add('copper', box(15 * sc, 2.04, 13 * sc), k % 2 ? cu : 0x664633, { p: [TX, 1 + k * 2, TZ], r: [0, k * .026, 0] });
      }
      K.glow(box(15.1, 3, 13.1), [.95, .9, .75], { p: [TX, 45.5, TZ], r: [0, .58, 0] });                    // observation floor
      K.stone(box(15.6, .8, 13.6), cuD, { p: [TX, 47.4, TZ], r: [0, .58, 0] });
      K.build(scene, { x: X, y: Y, z: Z }, { copper: { flute: 1.3, emis: .16, glow: .4 } });
      lights.add(X + TX, Y + 48, Z + TZ, RED, 12, null, 2);
    }
    // California Academy of Sciences: glass walls, a white canopy and a living roof of seven hills.
    {
      const X = -975, Z = -1168, Y = hAt(X, Z) - .5, K = kit();
      K.stone(box(104, 11, 68), 0x6f7f8a, { p: [0, 5.5, 0], seed: 2.41 });
      K.flood(box(118, .9, 82), 0xe6e6e2, { p: [0, 11.6, 0] });
      for (const [x, z] of [[-58, -40], [58, -40], [-58, 40], [58, 40], [0, -40], [0, 40]]) K.flood(cyl(.35, .35, 11, 6), 0xe6e6e2, { p: [x, 5.5, z] });
      K.stone(box(112, 1.2, 76), 0x3d5a30, { p: [0, 12.6, 0] });
      const hills = [[-26, -8, 17], [22, 6, 15], [-2, 22, 8], [40, -22, 8], [-46, 20, 7], [4, -24, 7], [-40, -26, 6]];
      const q = new THREE.Quaternion(), e = new THREE.Euler(), Z0 = new THREE.Vector3(0, 0, 1);
      hills.forEach(([hx, hz, r], i) => {
        K.stone(new THREE.SphereGeometry(r, 20, 8, 0, TAU, 0, Math.PI / 2), i % 2 ? 0x4a6a38 : 0x43633a, { p: [hx, 13, hz], s: [1, .42, 1] });
        if (r > 10) for (let k = 0; k < 26; k++) {                                                          // porthole skylights
          const a = k * 2.4, el = .25 + (k % 5) * .24, n = new THREE.Vector3(Math.cos(el) * Math.sin(a), Math.sin(el) / .42, Math.cos(el) * Math.cos(a)).normalize();
          e.setFromQuaternion(q.setFromUnitVectors(Z0, n), 'YXZ');
          K.glow(new THREE.CircleGeometry(.8, 10), [1.05, .92, .7], { p: [hx + Math.cos(el) * Math.sin(a) * r * 1.01, 13 + Math.sin(el) * r * .42 * 1.01 + .05, hz + Math.cos(el) * Math.cos(a) * r * 1.01], r: [e.x, e.y, e.z] });
        }
      });
      K.build(scene, { x: X, y: Y, z: Z }, { flood: { emis: .3 } });
    }
    // The concourse: a sunken lawn, rows of pollarded plane trees, two fountains, the bandshell.
    {
      const K = kit();
      K.flood(box(84, .4, 46), 0x2d5228, { p: [0, .2, 0] });
      for (const fx of [-22, 22]) { K.stone(cyl(6, 6.4, .9, 24), 0x8f8a80, { p: [fx, .45, 0] }); K.glow(cyl(5.2, 5.2, .2, 24), [.35, .5, .62], { p: [fx, .95, 0] }); K.flood(cyl(.8, 1.2, 3, 10), 0xcfc8ba, { p: [fx, 2, 0] }); }
      K.flood(box(24, 18, 7), 0xd6ccb8, { p: [-58, 9, 0], r: [0, Math.PI / 2, 0] });                       // Spreckels Temple of Music
      K.glow(box(.3, 11, 10), [1.25, .86, .5], { p: [-54.3, 6.5, 0] });
      for (const z of [-9, -6, 6, 9]) K.flood(cyl(.7, .8, 13, 10), 0xe2d9c6, { p: [-53.6, 6.5, z] });
      K.flood(box(5, 5, 10), 0xe2d9c6, { p: [-58, 20.5, 0] });
      K.build(scene, { x: CX, y: CY - .2, z: CZ }, { flood: { emis: .3 } });
      for (let x = -36; x <= 36; x += 9) for (const z of [-17, -9, 9, 17]) tree(CX + x, CZ + z, 2.6, 0, [.12, .19, .1]);
      for (let x = -40; x <= 40; x += 10) for (const z of [-24, 24]) lights.add(CX + x, CY + 3.5, CZ + z, [1, .82, .55], 5);
    }
    // The Japanese Tea Garden pagoda.
    {
      const X = -1075, Z = -1300, Y = hAt(X, Z), K = kit();
      K.stone(box(7.5, 1, 7.5), 0x5a5048, { p: [0, .5, 0] });
      for (let i = 0; i < 5; i++) {
        const y = 1 + i * 2.9, w = 5.6 - i * .55;
        K.add('red', box(w, 1.9, w), 0x9c2c1e, { p: [0, y + .95, 0] });
        K.stone(eaveGeo(w * 1.9, 1), 0x2c3036, { p: [0, y + 2.4, 0] });
      }
      K.add('red', cyl(.18, .22, 4.5, 6), 0xd4a24a, { p: [0, 17.9, 0] });
      K.build(scene, { x: X, y: Y, z: Z }, { red: { emis: .25 } });
      lights.add(X, Y + 4, Z + 6, [1, .7, .4], 6);
      for (const [x, z] of [[-14, 8], [12, 10], [-10, -12], [14, -9]]) tree(X + x, Z + z, 3.2, 1, [.09, .15, .08]);
    }
  }

  /* ---------- Sutro Tower: three legs, two crossbars, three masts ---------- */
  {
    const X = -470, Z = -520, Y = hAt(X, Z) - 2;
    const K = kit(), red = 0xa8382c, white = 0xd6d2ca;
    const leg = (k, y) => { const a = k / 3 * TAU + Math.PI / 2, r = y < 200 ? 27 - y / 200 * 18 : 9 - (y - 200) / 50 * 2.5; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    const LV = [0, 25, 50, 75, 100, 125, 150, 175, 200, 225, 250];
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < LV.length - 1; i++) strut(K, 'stone', leg(k, LV[i]), leg(k, LV[i + 1]), 2.6, i % 2 ? white : red);
      for (let i = 0; i < LV.length - 1; i++) {                                                             // lattice between legs
        const j = (k + 1) % 3;
        strut(K, 'stone', leg(k, LV[i]), leg(j, LV[i + 1]), .5, 0x8c8a86);
        strut(K, 'stone', leg(j, LV[i]), leg(k, LV[i + 1]), .5, 0x8c8a86);
        if (i % 2 === 0) strut(K, 'stone', leg(k, LV[i + 1]), leg(j, LV[i + 1]), .7, 0x9a9894);
      }
      const top = leg(k, 250);
      strut(K, 'stone', top, [top[0] * .7, 292, top[2] * .7], 1.1, (k % 2) ? white : red);                // masts
      strut(K, 'stone', [top[0] * .7, 292, top[2] * .7], [top[0] * .7, 296, top[2] * .7], .5, 0x6a6a6a);
    }
    for (const y of [198, 246]) K.stone(cyl(y < 220 ? 13 : 10.5, y < 220 ? 13 : 10.5, 3.2, 3), red, { p: [0, y, 0], r: [0, Math.PI / 2, 0] });   // the crossbars
    K.build(scene, { x: X, y: Y, z: Z });
    for (let k = 0; k < 3; k++) for (const y of [60, 130, 200, 250]) { const p = leg(k, y); lights.add(X + p[0] * 1.05, Y + y, Z + p[2] * 1.05, RED, 13, null, 2); }
    for (let k = 0; k < 3; k++) { const p = leg(k, 250); lights.add(X + p[0] * .7, Y + 297, Z + p[2] * .7, RED, 18, null, 2); }
  }

  return {
    lagoon,
    update(t) { for (const [hub, ph] of spin) hub.rotation.x = t * .35 + ph; }
  };
}
