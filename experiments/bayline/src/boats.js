// Boats on the bay: two sailing yachts, a motor yacht, a commuter ferry and a container
// ship, each on its own slow loop. The water shader draws their wakes from the uBoatA/B
// uniforms (see world.js); this module moves the hulls, sails and running lights.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lit, rng, U, COMMON } from './gl.js';
import { lightCloud, WARM, WHITE, RED } from './world.js';

const GREEN = [.2, 1, .45];
const V = (x, z) => new THREE.Vector3(x, 0, z);
const ell = (cx, cz, rx, rz, n = 12) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return V(cx + Math.cos(a) * rx, cz + Math.sin(a) * rz); });
const WIND = new THREE.Vector2(1, .15).normalize();   // an onshore westerly, as in the afternoons

// Every piece carries its colour as a vertex attribute, so a boat is a couple of draw calls.
function piece(list, geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scl)));
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  list.push(g);
}
// A deck plan with a fine bow (forward is -z) and a flat transom.
function plan(L, B, transom = .45) {
  const s = new THREE.Shape();
  s.moveTo(0, -L / 2);
  s.quadraticCurveTo(B * .5, -L * .24, B * .5, L * .08);
  s.lineTo(B * transom, L / 2); s.lineTo(-B * transom, L / 2); s.lineTo(-B * .5, L * .08);
  s.quadraticCurveTo(-B * .5, -L * .24, 0, -L / 2);
  return s;
}
// The plan extruded downward: top at y=top, bottom at y=top-depth.
const slab = (shape, depth, top) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, top, 0);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function sailboat(hullColor) {
  const g = [], sails = [], L = 13, B = 4;
  piece(g, slab(plan(L, B), 1.9, 1.2), hullColor);
  piece(g, slab(plan(L * 1.005, B * 1.02), .22, -.3), 0x1d2a44);                     // boot stripe at the waterline
  piece(g, slab(plan(L * .9, B * .86), .1, 1.3), 0x9a7650);                          // teak deck
  piece(g, box(2.2, .9, 3.6), 0xeeebe4, [0, 1.75, .6]);                              // coachroof
  piece(g, box(2.24, .24, 2.6), 0x10141e, [0, 1.9, .6]);                             // its windows
  piece(g, new THREE.CylinderGeometry(.08, .12, 17.5, 6), 0xd8d8d8, [0, 10, -1.2]);   // mast
  piece(g, new THREE.CylinderGeometry(.07, .07, 5.4, 5), 0xcfcfcf, [0, 3.1, 1.5], [Math.PI / 2, 0, 0]); // boom
  const main = new THREE.Shape(); main.moveTo(0, 0); main.lineTo(0, 15.5); main.quadraticCurveTo(2.2, 7, 5.2, .15); main.closePath();
  const jib = new THREE.Shape(); jib.moveTo(-5.1, 0); jib.lineTo(-.3, 13.6); jib.quadraticCurveTo(.5, 6, 1.1, .6); jib.closePath();
  piece(sails, new THREE.ShapeGeometry(main, 8).rotateY(-Math.PI / 2), 0xf3efe5, [0, 3.2, -1.1]);
  piece(sails, new THREE.ShapeGeometry(jib, 8).rotateY(-Math.PI / 2), 0xf6f2ea, [0, 1.6, -1.2]);
  return {
    parts: g, sails, L: L * 1.25, B: B * 1.25, scale: 1.25, bob: .18, roll: .04, sail: true,
    lights: [[0, 18.9, -1.2, WHITE, 2.6], [-B * .52, 1.5, -4.3, RED, 2], [B * .52, 1.5, -4.3, GREEN, 2], [0, 1.4, L / 2, WHITE, 1.8], [0, 1.95, .6, WARM, 1.6]]
  };
}
function motorYacht() {
  const g = [], glow = [], L = 30, B = 7;
  piece(g, slab(plan(L, B, .48), 2.8, 1.9), 0xf2f0ea);
  piece(g, slab(plan(L * 1.004, B * 1.015), .5, -.1), 0x182440);
  piece(g, slab(plan(L * .96, B * .94), .12, 2), 0xe2ddd2);
  piece(g, box(5.6, 2.4, 14), 0xf4f2ec, [0, 3.2, 2.2]);
  piece(g, box(5.7, .95, 13), 0x0c1018, [0, 3.35, 2]);
  piece(g, box(5.2, 1.6, 2.2), 0x0c1018, [0, 3.5, -5.1], [-.5, 0, 0]);               // raked windscreen
  piece(g, box(4.6, 2, 8), 0xf4f2ec, [0, 5.4, 3.6]);
  piece(g, box(4.7, .7, 6.8), 0x0c1018, [0, 5.5, 3.3]);
  piece(g, box(5, .2, 5.4), 0xe9e6df, [0, 7, 4.8]);                                 // hardtop
  piece(g, box(.3, 2, .3), 0xdedbd4, [0, 8, 3.4]);
  piece(g, box(2.2, .16, .45), 0x30343c, [0, 9, 3.4]);                              // radar
  piece(glow, box(5.74, .36, 11), 0xffd9a0, [0, 3.3, 2.2]);
  piece(glow, box(4.74, .3, 5.6), 0xffd9a0, [0, 5.5, 3.6]);
  return {
    parts: g, glow, L, B, bob: .1, roll: .015,
    lights: [[0, 9.6, 3.4, WHITE, 3], [-3.6, 3.4, -3.2, RED, 2.6], [3.6, 3.4, -3.2, GREEN, 2.6], [0, 2.4, L / 2, WHITE, 2.4]]
  };
}
function ferry() {
  const g = [], glow = [], L = 62, B = 16;
  for (const s of [-1, 1]) piece(g, slab(plan(L, 4.6, .4), 3.4, 1.4), 0x1f2d47, [s * 5.6, 0, 0]);
  piece(g, box(16, 1.4, 52), 0xeceae4, [0, 2.4, 3]);
  piece(g, box(16.1, .55, 52.2), 0x1f7a8c, [0, 1.95, 3]);                           // the fleet's teal stripe
  piece(g, box(15, 3.1, 38), 0xf1efe9, [0, 4.6, 4]);
  piece(g, box(15.1, 1.5, 34), 0x0c111a, [0, 4.8, 4]);
  piece(g, box(12, 2.8, 22), 0xf1efe9, [0, 7.5, 6]);
  piece(g, box(12.1, 1.3, 19), 0x0c111a, [0, 7.7, 6]);
  piece(g, box(7, 2.2, 5), 0xf1efe9, [0, 10, -4]);
  piece(g, box(7.1, 1, 5.1), 0x0c111a, [0, 10.2, -4]);
  piece(g, box(.4, 4.5, .4), 0xdedede, [0, 13.4, -3]);
  piece(glow, box(15.14, .8, 32), 0xffd49a, [0, 4.8, 4]);
  piece(glow, box(12.14, .7, 17), 0xffd49a, [0, 7.7, 6]);
  return {
    parts: g, glow, L, B, bob: .06, roll: .006,
    lights: [[0, 15.8, -3, WHITE, 3.4], [-7.6, 10.2, -4, RED, 3], [7.6, 10.2, -4, GREEN, 3], [0, 4, 29, WHITE, 3],
      [-7.6, 3.4, -12, WARM, 2.4], [7.6, 3.4, -12, WARM, 2.4], [-7.6, 3.4, 18, WARM, 2.4], [7.6, 3.4, 18, WARM, 2.4]]
  };
}
function containerShip() {
  const g = [], glow = [], L = 236, B = 32, r = rng(41);
  piece(g, slab(plan(L, B, .46), 22, 12), 0x1b2131);
  piece(g, slab(plan(L * 1.003, B * 1.006), 2.2, .7), 0x7e2a20);                   // anti-fouling red at the waterline
  piece(g, box(B * .9, 1, 8), 0xd9d6cf, [0, 12.5, -L / 2 + 14]);                   // forecastle
  const tones = [0xa83a2a, 0x2d5f8f, 0xd39a2a, 0x3c7a4a, 0x8a8f96, 0xb55a2a, 0x2b3f6a, 0x6b2f3f, 0xc9c3b6];
  for (let z = -92; z < 74; z += 13.2) for (const x of [-9.6, 0, 9.6]) {
    const h = 2.6 * (2 + Math.floor(r() * 4));
    piece(g, box(9.3, h, 12.6), tones[Math.floor(r() * tones.length)], [x, 12 + h / 2, z]);
  }
  piece(g, box(30, 22, 12), 0xe7e4dd, [0, 23, 92]);                                // accommodation block
  piece(g, box(30.2, 1.6, 12.2), 0x0d1119, [0, 31.4, 92]);
  piece(g, box(42, 1.4, 5), 0xe7e4dd, [0, 32.8, 88]);                              // bridge wings
  piece(g, box(8, 11, 8), 0x2a2c31, [0, 39, 102]);                                 // funnel
  piece(g, box(8.1, 2, 8.1), 0xa8322a, [0, 42, 102]);
  piece(g, box(1, 12, 1), 0xd8d8d8, [0, 18, -104]);
  piece(glow, box(30.24, .9, 12.24), 0xffe0b0, [0, 31.4, 92]);
  piece(glow, box(30.24, .7, 12.24), 0xffd49a, [0, 26, 92]);
  return {
    parts: g, glow, L, B, bob: .03, roll: .002,
    lights: [[0, 24.6, -104, WHITE, 5], [0, 45.5, 96, WHITE, 5], [-21, 33.6, 88, RED, 4], [21, 33.6, 88, GREEN, 4], [0, 14, L / 2, WHITE, 4],
      [0, 46, 102, RED, 3.2, 2]]
  };
}

export function buildBoats(scene, water) {
  const hullMat = lit({ vc: true, side: THREE.DoubleSide });
  // Sailcloth is translucent: lit from behind, it glows rather than going dark.
  const sailMat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide, vertexColors: true,
    vertexShader: `varying vec3 vW, vN, vC; void main(){ vC=color; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: COMMON + `varying vec3 vW, vN, vC;
      void main(){
        CLIP_REFLECTION(vW)
        vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
        float l=dot(n,uLight), sv=sunVis(vW);
        vec3 c=vC*(ambient(n)*1.15+SUNC*sv*(max(l,0.)*.85+max(-l,0.)*.5+.12));
        gl_FragColor=vec4(atmos(c,vW),1.);
      }`
  });
  const glowMat = lit({ vc: true, flat: true, emis: 1.5 });
  const fleet = [
    { name: 'sail-gate', make: () => sailboat(0xf4f1ea), path: ell(-3100, -3350, 230, 950), speed: 4.6, wake: .45, ph: .1 },
    { name: 'sail-bay', make: () => sailboat(0x1f3a5a), path: ell(-1900, -4280, 650, 200), speed: 4, wake: .4, ph: .55, reverse: true },
    { name: 'yacht', make: motorYacht, path: [V(1950, -3210), V(2400, -3330), V(2850, -3560), V(2500, -3900), V(1750, -3820), V(1600, -3450)], speed: 9, wake: .9, ph: .3 },
    { name: 'ferry', make: ferry, path: [V(1850, -3080), V(2250, -3150), V(2650, -3500), V(1900, -4150), V(400, -4330), V(-900, -4150), V(-300, -3850), V(900, -3700), V(1550, -3380)], speed: 12, wake: 1, ph: .62 },
    { name: 'ship', make: containerShip, path: ell(3700, -700, 350, 1800, 14), speed: 5.5, wake: .7, ph: .2 }
  ];
  const lights = lightCloud(), boats = [];
  for (const f of fleet) {
    const spec = f.make(), group = new THREE.Group();
    group.rotation.order = 'YXZ'; group.scale.setScalar(spec.scale ?? 1);
    group.add(new THREE.Mesh(mergeGeometries(spec.parts), hullMat));
    if (spec.glow) group.add(new THREE.Mesh(mergeGeometries(spec.glow), glowMat));
    let sails = null;
    if (spec.sails) { sails = new THREE.Mesh(mergeGeometries(spec.sails), sailMat); sails.position.z = -1.2; sails.geometry.translate(0, 0, 1.2); group.add(sails); }
    scene.add(group);
    const pts = f.reverse ? [...f.path].reverse() : f.path;
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    curve.arcLengthDivisions = 600;
    const len = curve.getLength();
    const first = lights.count();
    for (const [x, y, z, col, size, kind = 0] of spec.lights) lights.add(x, y, z, col, size, null, kind);
    boats.push({ ...f, ...spec, group, sails, curve, len, off: f.ph * len, first, n: spec.lights.length });
  }
  const mat = lights.build(scene);
  const posAttr = mat.userData.points.geometry.attributes.position;
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const uA = water.uBoatA.value, uB = water.uBoatB.value;
  const P = new THREE.Vector3(), T = new THREE.Vector3(), Lp = new THREE.Vector3();
  let now = 0;
  function update(t) {
    now = t;
    boats.forEach((b, i) => {
      const s = (((b.off + b.speed * t) % b.len) + b.len) % b.len, u = s / b.len;
      b.curve.getPointAt(u, P); b.curve.getTangentAt(u, T);
      const h = Math.atan2(T.x, -T.z), right = WIND.x * Math.cos(h) + WIND.y * Math.sin(h);
      const k = i * 1.7;
      b.group.position.set(P.x, Math.sin(t * 1.1 + k) * b.bob, P.z);
      b.group.rotation.set(Math.sin(t * .8 + k) * b.roll * .6, -h, (b.sail ? -.16 * right : 0) + Math.sin(t * .65 + k) * b.roll);
      if (b.sails) b.sails.rotation.y = .38 * THREE.MathUtils.clamp(right * 3, -1, 1);
      b.group.updateMatrixWorld();
      // The wake starts at the transom; the water shader draws the arms and the churn.
      const fx = Math.sin(h), fz = -Math.cos(h);
      uA[i].set(P.x - fx * b.L / 2, P.z - fz * b.L / 2, h, b.B);
      uB[i].set(b.B * 6 + b.speed * 26, b.wake, b.L, 0);
      for (let j = 0; j < b.n; j++) {
        const [x, y, z] = b.lights[j];
        Lp.set(x, y, z).applyMatrix4(b.group.matrixWorld);
        posAttr.setXYZ(b.first + j, Lp.x, Lp.y, Lp.z);
      }
    });
    posAttr.needsUpdate = true;
  }
  // Place a boat at the point of its loop nearest (x, z), so a postcard shot always has one.
  function feature(name, x, z) {
    const b = boats.find(o => o.name === name); if (!b) return;
    let best = 0, bd = Infinity;
    for (let i = 0; i < 500; i++) { b.curve.getPointAt(i / 500, P); const d = (P.x - x) ** 2 + (P.z - z) ** 2; if (d < bd) { bd = d; best = i / 500; } }
    b.off = best * b.len - b.speed * now;
  }
  return { update, feature, lights: mat };
}
