// The Golden Gate and Bay bridges, built along their own axes from boxes, tubes and lines.
import * as THREE from 'three';
import { lit, rng } from './gl.js';
import { WARM, SODIUM, WHITE, COOL, RED } from './world.js';

const UP = new THREE.Vector3(0, 1, 0);
// A bridge axis from a to b: P(s, y, t) is s metres along, y up, t to the right.
function axis(a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
  const P = (s, y, t = 0) => new THREE.Vector3(a[0] + ux * s - uz * t, y, a[1] + uz * s + ux * t);
  return { len, ux, uz, rot: Math.atan2(-uz, ux), P };
}
// Instanced boxes for one material.
function parts(scene, mat) {
  const list = [];
  return {
    box(A, s, y, t, ls, h, lt, extraRot = 0) { list.push([A.P(s, y, t), A.rot, ls, h, lt, extraRot]); },
    // A strut from p to q (world points) with a square section.
    beam(p, q, w) { list.push([p.clone().add(q).multiplyScalar(.5), null, w, p.distanceTo(q), w, 0, q.clone().sub(p).normalize()]); },
    build() {
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, list.length);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), s = new THREE.Vector3();
      list.forEach(([p, rot, a, h, b, xr, dir], i) => {
        if (dir) q.setFromUnitVectors(UP, dir);
        else { q.setFromAxisAngle(UP, rot); if (xr) q.multiply(q2.setFromAxisAngle(new THREE.Vector3(1, 0, 0), xr)); }
        mesh.setMatrixAt(i, m.compose(p, q, s.set(a, h, b)));
      });
      mesh.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1));
      mesh.computeBoundingSphere();
      scene.add(mesh);
    }
  };
}
function lines(scene, pts, color, emis) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(new Float32Array(pts.length / 3), 1));
  const l = new THREE.LineSegments(g, lit({ color, flat: true, emis }));
  scene.add(l);
}
function tube(scene, pts, r, mat) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .05);
  const g = new THREE.TubeGeometry(curve, pts.length * 2, r, 6);
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  scene.add(new THREE.Mesh(g, mat));
}
// Main cable height: parabolic sag between supports (s, y).
function cableFn(sup, sag) {
  return s => {
    let i = 0; while (i < sup.length - 2 && s > sup[i + 1][0]) i++;
    const [s0, y0] = sup[i], [s1, y1] = sup[i + 1], t = Math.min(1, Math.max(0, (s - s0) / (s1 - s0)));
    const lin = y0 + (y1 - y0) * t;
    return lin - 4 * sag[i] * t * (1 - t);
  };
}
function traffic(lights, A, s0, s1, y, n, r, lane = 6) {
  const p = A.P(s0, y, lane), q = A.P(s1, y, lane), p2 = A.P(s1, y, -lane), q2 = A.P(s0, y, -lane);
  for (let i = 0; i < n; i++) {
    const sp = (.010 + r() * .007) * 1800 / (s1 - s0);
    lights.add(p.x, p.y, p.z, WHITE, 12, [q.x - p.x, q.y - p.y, q.z - p.z, sp]);
    lights.add(p2.x, p2.y, p2.z, RED, 10, [q2.x - p2.x, q2.y - p2.y, q2.z - p2.z, sp]);
  }
}

export function buildBridges(scene, lights) {
  const r = rng(99);

  /* ---------- Golden Gate ---------- */
  {
    const A = axis([-1700, -3410], [-4520, -3575]);
    const deckY = 67, topY = 232, W = 27, legT = 17.5;
    const sT = 630, nT = 630 + 1380, sAnc = 300, nAnc = 2360;
    const orange = parts(scene, lit({ color: 0xc8401f, emis: .16, glow: .55, flute: 2.2 }));
    const steel = parts(scene, lit({ color: 0xb23a1e, emis: .1 }));
    const concrete = parts(scene, lit({ color: 0x8d8680 }));
    for (const s of [sT, nT]) {
      concrete.box(A, s, -2, 0, 46, 36, 80);                                    // pier and fender
      // Each leg steps in at every portal: [bottom, top, along, across]
      const secs = [[16, deckY - 4, 13, 19], [deckY - 4, 118, 11.5, 16.5], [118, 162, 10.5, 15], [162, 202, 9.5, 13.5], [202, topY, 8.5, 12]];
      for (const side of [-1, 1]) for (const [y0, y1, la, ta] of secs) orange.box(A, s, (y0 + y1) / 2, side * legT, la, y1 - y0, ta);
      // Portal struts above the deck, with chamfered art-deco corners.
      const struts = [[deckY + 44, 8], [deckY + 92, 8], [deckY + 132, 7], [topY - 4, 9]];
      for (const [y, h] of struts) {
        orange.box(A, s, y, 0, 7, h, legT * 2 - 8);
        for (const side of [-1, 1]) orange.box(A, s, y - h / 2 - 3, side * (legT - 9), 6.5, 9, 9, side * .78);
      }
      orange.box(A, s, deckY - 10, 0, 9, 10, legT * 2);                        // under-deck strut
      for (const side of [-1, 1]) orange.beam(A.P(s, 18, side * legT), A.P(s, deckY - 16, -side * legT), 4.5);   // X bracing below the deck
      for (const side of [-1, 1]) {
        lights.add(...A.P(s, topY + 5, side * legT).toArray(), RED, 40, null, 2);
        lights.add(...A.P(s, topY - 60, side * (legT + 7)).toArray(), RED, 22, null, 2);
        lights.add(...A.P(s - 12, deckY + 6, side * legT).toArray(), [1, .6, .3], 30);
      }
    }
    // Deck: roadway, stiffening truss, and the truss web drawn as lines.
    const L = A.len;
    steel.box(A, L / 2, deckY, 0, L, 2.6, W);
    steel.box(A, L / 2, deckY - 5, 0, L, 7.5, W - 4);
    const web = [];
    for (let s = 0; s < L; s += 15) for (const side of [-1, 1]) {
      const p = A.P(s, deckY + 1, side * W / 2), q = A.P(s + 7.5, deckY - 8, side * W / 2), o = A.P(s + 15, deckY + 1, side * W / 2);
      web.push(...p.toArray(), ...q.toArray(), ...q.toArray(), ...o.toArray());
    }
    lines(scene, web, 0xa8361c, .55);
    // Approach piers on land and the anchorages.
    for (let s = 40; s < sAnc; s += 60) concrete.box(A, s, 20, 0, 8, 44, 22);
    for (let s = nAnc + 60; s < L; s += 60) concrete.box(A, s, 40, 0, 8, 60, 22);
    concrete.box(A, sAnc, 40, 0, 40, 50, 60); concrete.box(A, nAnc, 60, 0, 40, 60, 60);
    // Main cables and suspenders.
    const sup = [[sAnc, deckY + 4], [sT, topY + 2], [nT, topY + 2], [nAnc, deckY + 12]];
    const cy = cableFn(sup, [18, topY - deckY - 6 - 0, 18]);
    const cyMain = s => {
      if (s > sT && s < nT) { const t = (s - sT) / (nT - sT); return deckY + 6 + (topY + 2 - deckY - 6) * (2 * t - 1) ** 2; }
      return cy(s);
    };
    const cableMat = lit({ color: 0xc0431f, emis: .22 });
    const hang = [];
    for (const side of [-1, 1]) {
      const pts = [];
      for (let s = sAnc; s <= nAnc; s += 15) pts.push(A.P(s, cyMain(s), side * legT));
      tube(scene, pts, 1.7, cableMat);
      for (let s = sAnc + 15; s < nAnc; s += 15) {
        if (Math.abs(s - sT) < 8 || Math.abs(s - nT) < 8) continue;
        hang.push(...A.P(s, cyMain(s), side * legT).toArray(), ...A.P(s, deckY + 1, side * (W / 2)).toArray());
      }
    }
    lines(scene, hang, 0xb04020, .5);
    for (let s = 20; s < L; s += 46) for (const side of [-1, 1]) lights.add(...A.P(s, deckY + 9, side * (W / 2 - 1)).toArray(), SODIUM, 19);
    for (const side of [-1, 1]) for (const s of [sT + 120, sT + 260, nT - 120, nT - 260]) lights.add(...A.P(s, cyMain(s) + 2, side * legT).toArray(), RED, 16, null, 2);
    traffic(lights, A, 0, L, deckY + 2.5, 60, r);
    orange.build(); steel.build(); concrete.build();
  }

  /* ---------- Bay Bridge, west span ---------- */
  {
    const A = axis([1560, -2540], [3610, -3555]);
    const deckY = 60, topY = 158, half = 13;
    const grey = parts(scene, lit({ color: 0xa9b1bc, emis: .05 }));
    const concrete = parts(scene, lit({ color: 0x8d8984 }));
    const towers = [330, 950, 1330, 1950], ancs = [150, 1140, 2140];
    for (const s of towers) {
      concrete.box(A, s, 2, 0, 30, 30, 56);
      for (const side of [-1, 1]) grey.box(A, s, topY / 2 + 5, side * half, 7, topY - 10, 7);
      // Stacked X-bracing, the bridge's signature.
      const tiers = [[deckY + 8, deckY + 38], [deckY + 38, deckY + 66], [deckY + 66, topY - 6], [14, deckY - 10]];
      for (const [y0, y1] of tiers) for (const side of [-1, 1]) grey.beam(A.P(s, y0, side * half), A.P(s, y1, -side * half), 2.4);
      for (const y of [deckY + 8, deckY + 38, deckY + 66, topY - 4]) grey.box(A, s, y, 0, 4, 3, half * 2);
      lights.add(...A.P(s, topY + 5, 0).toArray(), RED, 34, null, 2);
      for (const side of [-1, 1]) for (let y = deckY + 10; y < topY; y += 12) lights.add(...A.P(s, y, side * (half + 4)).toArray(), WHITE, 13);
    }
    for (const s of ancs) concrete.box(A, s, 22, 0, s === 1140 ? 70 : 45, s === 1140 ? 90 : 50, 50);
    // Two decks with a truss between them.
    grey.box(A, A.len / 2, deckY, 0, A.len, 2.4, 22);
    grey.box(A, A.len / 2, deckY - 9, 0, A.len, 2.4, 20);
    const web = [];
    for (let s = 0; s < A.len; s += 12) for (const side of [-1, 1]) {
      web.push(...A.P(s, deckY, side * 11).toArray(), ...A.P(s + 6, deckY - 9, side * 11).toArray(), ...A.P(s + 6, deckY - 9, side * 11).toArray(), ...A.P(s + 12, deckY, side * 11).toArray());
    }
    lines(scene, web, 0x8f97a3, .45);
    for (let s = 40; s < 150; s += 40) concrete.box(A, s, 18, 0, 10, 40, 20);
    // Cables: anchorage to tower to tower to anchorage, twice.
    const cableMat = lit({ color: 0xb8c0cc, emis: .2 });
    const hang = [];
    for (const [a0, t0, t1, a1] of [[150, 330, 950, 1140], [1140, 1330, 1950, 2140]]) {
      const f = s => {
        if (s < t0) { const t = (s - a0) / (t0 - a0); return deckY + 4 + (topY - deckY - 4) * t * t; }
        if (s > t1) { const t = (a1 - s) / (a1 - t1); return deckY + 4 + (topY - deckY - 4) * t * t; }
        const t = (s - t0) / (t1 - t0); return deckY + 5 + (topY - deckY - 5) * (2 * t - 1) ** 2;
      };
      for (const side of [-1, 1]) {
        const pts = [];
        for (let s = a0; s <= a1; s += 10) pts.push(A.P(s, f(s), side * half));
        tube(scene, pts, 1.1, cableMat);
        for (let s = a0 + 10; s < a1; s += 10) {
          const top = f(s);
          hang.push(...A.P(s, top, side * half).toArray(), ...A.P(s, deckY + 1, side * half).toArray());
          lights.add(...A.P(s, top + 1.5, side * half).toArray(), [1, .93, .82], 12);                 // the cable "necklace"
          if (side === -1) for (let y = deckY + 4; y < top - 2; y += 6) lights.add(...A.P(s, y, side * half - 1).toArray(), [.95, .97, 1], 7, null, 1);  // the Bay Lights
        }
      }
    }
    lines(scene, hang, 0xaab2bd, .35);
    for (let s = 10; s < A.len; s += 30) for (const side of [-1, 1]) lights.add(...A.P(s, deckY + 7, side * 10).toArray(), WARM, 13);
    traffic(lights, A, 0, A.len, deckY + 2, 50, r, 5);
    traffic(lights, A, 0, A.len, deckY - 7, 30, r, 5);
    grey.build(); concrete.build();
  }

  /* ---------- Bay Bridge, east span: one white tower, then the skyway ---------- */
  {
    const A = axis([4300, -3790], [7050, -4560]);
    const deckY = 50, tS = 180, topY = 162;
    const white = parts(scene, lit({ color: 0xe9ecef, emis: .12, glow: .4 }));
    const concrete = parts(scene, lit({ color: 0x8e8b86 }));
    for (const [a, b] of [[-5, -7], [5, -7], [-5, 7], [5, 7]]) white.box(A, tS + a, topY / 2, b, 5, topY, 4);
    for (const y of [deckY + 30, deckY + 70, topY - 10]) white.box(A, tS, y, 0, 13, 3, 16);
    concrete.box(A, tS, 0, 0, 30, 20, 40);
    const end = A.len;
    const deckAt = s => s < 600 ? deckY : deckY - (deckY - 12) * Math.min(1, (s - 600) / (end - 600));
    for (const t of [-14, 14]) {
      for (let s = 0; s < end; s += 40) {
        const y = deckAt(s + 20);
        white.box(A, s + 20, y, t, 40.5, 3.4, 23);
        if (s >= 560 && (s / 40) % 4 === 0) concrete.box(A, s + 20, y / 2 - 6, t, 6, y + 10, 6);
      }
      for (let s = 15; s < end; s += 35) lights.add(...A.P(s, deckAt(s) + 8, t + (t > 0 ? 9 : -9)).toArray(), WHITE, 14);
    }
    const cable = s => s < tS ? deckY + 2 + (topY - deckY - 2) * (s / tS) ** 1.6 : deckY + 2 + (topY - deckY - 2) * Math.pow(1 - (s - tS) / (600 - tS), 1.9);
    const hang = [], cableMat = lit({ color: 0xeef1f4, emis: .3 });
    for (const t of [-4, 4]) {
      const pts = [];
      for (let s = 0; s <= 600; s += 10) pts.push(A.P(s, cable(s), t));
      tube(scene, pts, 1, cableMat);
      for (let s = 10; s < 600; s += 10) {
        hang.push(...A.P(s, cable(s), t).toArray(), ...A.P(s, deckY + 1, t * 4).toArray());
        lights.add(...A.P(s, cable(s) + 1.2, t).toArray(), COOL, 11);
      }
    }
    lines(scene, hang, 0xdfe4ea, .5);
    lights.add(...A.P(tS, topY + 4, 0).toArray(), RED, 34, null, 2);
    const onDeck = t => ({ P: (s, y, tt) => A.P(s, deckAt(s) + 3, t + tt) });
    for (const t of [-14, 14]) { traffic(lights, onDeck(t), 0, 600, 0, 10, r, 4); traffic(lights, onDeck(t), 600, end, 0, 22, r, 4); }
    white.build(); concrete.build();
  }
}
