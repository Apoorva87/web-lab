// The city's hero buildings and park features, modelled in more detail than the blocks.
import * as THREE from 'three';
import { lit, U, COMMON } from './gl.js';
import { WARM, WHITE, RED, COOL, SODIUM } from './world.js';

// Sites the block generator keeps clear: [x, z, radius]
export const RESERVED = [[1180, -2330, 50], [880, -2950, 52], [1265, -2395, 32], [1090, -2425, 32], [950, -2760, 40],
  [1330, -2830, 42], [1400, -2870, 42], [1470, -2905, 42], [1540, -2940, 42], [700, -3230, 40]];
export const isReserved = (x, z) => RESERVED.some(([rx, rz, r]) => (x - rx) ** 2 + (z - rz) ** 2 < r * r);

const UP = new THREE.Vector3(0, 1, 0);
function seeded(geo, seed) {
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(seed), 1));
  return geo;
}
// Rings of a rounded square (superellipse) stacked into a tower; r(t) and n(t) shape it.
function ringTower(h, rings, seg, radius, power) {
  const pos = [], idx = [];
  for (let k = 0; k <= rings; k++) {
    const t = k / rings, y = t * h - h / 2, r = radius(t), n = power(t);
    for (let m = 0; m <= seg; m++) {
      const a = m / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(r * Math.sign(c) * Math.abs(c) ** (2 / n), y, r * Math.sign(s) * Math.abs(s) ** (2 / n));
    }
  }
  for (let k = 0; k < rings; k++) for (let m = 0; m < seg; m++) {
    const a = k * (seg + 1) + m, b = a + seg + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function buildLandmarks(scene, T, lights) {
  const hAt = T.hAt;
  const spin = [];
  const solid = (geo, x, z, color, o = {}) => {
    geo.computeBoundingBox();
    const bb = geo.boundingBox, h = bb.max.y - bb.min.y;
    const me = new THREE.Mesh(seeded(geo, o.type ?? 0), o.mat ?? lit({ color, h, emis: o.emis ?? 0, glow: o.glow ?? 0, flute: o.flute ?? 0, side: o.side }));
    const y0 = o.y ?? hAt(x, z) - 2;
    me.position.set(x, y0 - bb.min.y, z);
    if (o.rot) me.rotation.y = o.rot;
    scene.add(me);
    return y0 + h;
  };

  /* ---------- Salesforce Tower: a rounded obelisk with an LED crown ---------- */
  {
    const x = 1180, z = -2330, H = 300;
    const g = ringTower(H, 30, 64, t => 25 * (1 - .05 * t) * (1 - .34 * Math.pow(Math.max(0, (t - .42) / .58), 1.4)), t => 4.2 - 1.4 * t);
    const top = solid(g, x, z, 0xa9b8cc, { type: 2.37, flute: 3.2 });
    const crownG = ringTower(30, 6, 64, t => 16.4 * (1 - .22 * t), () => 2.9);
    const crown = new THREE.Mesh(crownG, new THREE.ShaderMaterial({
      uniforms: U, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vW, vL; void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: COMMON + /* glsl */`
        varying vec3 vW, vL;
        void main(){
          CLIP_REFLECTION(vW)
          float a=atan(vL.z,vL.x), y=vL.y+15.;
          vec2 g=vec2(a*26./PI, y/1.5); vec2 f=fract(g);
          if(f.x<.16 || f.y<.18) discard;                               // an open lattice
          float wave=.5+.5*sin(a*2.+uTime*.45+y*.12);
          float flick=noise(vec2(floor(g.x)*.7, floor(g.y)*.5)+uTime*.35);
          float pat=smoothstep(.25,.95,wave*.7+flick*.5);
          vec3 c=vec3(.86,.93,1.)*(.18+1.6*pat)*(.35+.65*uLightsK);
          gl_FragColor=vec4(atmos(c,vW),1.);
        }`
    }));
    crown.position.set(x, top + 13, z); scene.add(crown);
    lights.add(x, top + 31, z, RED, 34, null, 2);
    // Transit Center: a long low hall with a park on its roof.
    const tc = new THREE.Mesh(seeded(new THREE.BoxGeometry(420, 18, 46), 3.15), lit({ color: 0xd6d2cc, h: 18 }));
    tc.position.set(x + 60, hAt(x + 60, z + 90) + 7, z + 90); tc.rotation.y = Math.atan2(.8513, .5247); scene.add(tc);
  }

  /* ---------- Transamerica Pyramid ---------- */
  {
    const x = 880, z = -2950;
    const top = solid(new THREE.ConeGeometry(37, 212, 4, 10).rotateY(Math.PI / 4), x, z, 0xece6dc, { type: 3.61 });
    const y0 = hAt(x, z) - 2;
    for (const s of [-1, 1]) {   // the elevator "wings", leaning with the faces
      const w = new THREE.Mesh(seeded(new THREE.CylinderGeometry(6, 9, 78, 4).rotateY(Math.PI / 4), 3.3), lit({ color: 0xe3ddd2, h: 78 }));
      w.position.set(x + s * 13.5, y0 + 150, z); w.rotation.z = s * .1; scene.add(w);
    }
    const spire = new THREE.Mesh(seeded(new THREE.ConeGeometry(5, 50, 4).rotateY(Math.PI / 4), 0), lit({ color: 0xfff3dc, emis: 1.3, flat: true }));
    spire.position.set(x, top + 22, z); scene.add(spire);
    lights.add(x, top + 48, z, RED, 30, null, 2); lights.add(x, top + 10, z, WHITE, 44);
    const base = new THREE.Mesh(seeded(new THREE.BoxGeometry(84, 8, 84), 0), lit({ color: 0xd9d2c6, emis: .25 }));
    base.position.set(x, y0 + 2, z); base.rotation.y = Math.PI / 4; scene.add(base);
  }

  /* ---------- the rest of the skyline ---------- */
  {
    const g = ringTower(245, 12, 4, t => 21 * (1 - .3 * t), () => 2).rotateY(Math.PI / 4);
    const top = solid(g, 1265, -2395, 0xb8c4d0, { type: 2.83, flute: 4 });                          // 181 Fremont, braced
    const brace = [];
    for (let y = -110; y < 110; y += 40) for (const [a, b] of [[-1, 1], [1, -1]]) brace.push(1265 - 14, hAt(1265, -2395) + 122 + y, -2395 + 14 * a, 1265 - 14, hAt(1265, -2395) + 162 + y, -2395 + 14 * b);
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(brace, 3)); seeded(bg, 0);
    scene.add(new THREE.LineSegments(bg, lit({ color: 0xdfe6ee, flat: true, emis: .7 })));
    lights.add(1265, top + 18, -2395, RED, 26, null, 2);
    solid(new THREE.CylinderGeometry(19, 20, 197, 20), 1090, -2425, 0x9eacc0, { type: 2.12 });          // Millennium Tower
    solid(new THREE.BoxGeometry(46, 237, 30), 950, -2760, 0x2e2a2d, { type: 3.44, rot: .2 });          // 555 California
    [[1330, -2830, 150], [1400, -2870, 135], [1470, -2905, 120], [1540, -2940, 100]].forEach(([x, z, h], i) => {   // Embarcadero Center
      const t = solid(new THREE.BoxGeometry(62, h, 22), x, z, 0xd8d2c8, { type: 3.2 + i * .1, rot: .45 });
      const c = Math.cos(.45), s = Math.sin(.45);
      for (let y = hAt(x, z); y < t; y += 6) for (const [a, b] of [[-31, -11], [31, -11], [-31, 11], [31, 11]]) lights.add(x + a * c + b * s, y, z - a * s + b * c, WHITE, 9);
      for (let a = -31; a <= 31; a += 5) for (const b of [-11, 11]) lights.add(x + a * c + b * s, t, z - a * s + b * c, WHITE, 9);
    });
  }

  {
    // Conservatory of Flowers: a white greenhouse glowing from inside.
    const x = -720, z = -1305, y = hAt(x, z);
    const glass = { emis: .75 };
    solid(new THREE.BoxGeometry(70, 9, 11), x, z, 0xf2efe6, { ...glass, y });
    for (const s of [-1, 1]) solid(new THREE.BoxGeometry(11, 8, 22), x + s * 35, z + 6, 0xf2efe6, { ...glass, y });
    solid(new THREE.CylinderGeometry(9, 10, 8, 16), x, z, 0xf4f1e8, { ...glass, y: y + 6 });
    const d = new THREE.Mesh(seeded(new THREE.SphereGeometry(9, 20, 8, 0, 6.283, 0, 1.5), 0), lit({ color: 0xf6f3ea, emis: .9 }));
    d.position.set(x, y + 14, z); d.scale.y = 1.25; scene.add(d);
    for (let k = -3; k <= 3; k++) lights.add(x + k * 10, y + 4, z + 12, [1, .9, .7], 14);
    // The two windmills at the Ocean Beach end, sails turning slowly.
    for (const [wx, wz, ph] of [[-2245, -1345, 0], [-2245, -1030, 1.3]]) {
      const wy = hAt(wx, wz);
      const top = solid(new THREE.CylinderGeometry(3.6, 6, 24, 8), wx, wz, 0xe8e2d4, { y: wy - 1, emis: .15 });
      solid(new THREE.ConeGeometry(4.6, 6, 8), wx, wz, 0x5a4a3c, { y: top });
      const hub = new THREE.Group(); hub.position.set(wx - 4.5, top + 1, wz); hub.rotation.order = 'YXZ';
      for (let k = 0; k < 4; k++) {
        const sail = new THREE.Mesh(seeded(new THREE.BoxGeometry(.4, 13, 2.6).translate(0, 7, 0), 0), lit({ color: 0xcfc4b0 }));
        sail.rotation.x = k * Math.PI / 2; hub.add(sail);
      }
      scene.add(hub); spin.push([hub, ph]);
      lights.add(wx - 6, top - 4, wz, WARM, 14);
    }
  }

  /* ---------- Twin Peaks lookout ---------- */
  for (let a = 0; a < 6.283; a += .16) {
    const x = 135 + Math.cos(a) * 175, z = 195 + Math.sin(a) * 120;
    lights.add(x, hAt(x, z) + 5, z, SODIUM, 13);
  }
  for (let k = 0; k < 6; k++) lights.add(150 + k * 6, hAt(150, 300) + 3, 300, WHITE, 12);

  return {
    update(t) { for (const [hub, ph] of spin) hub.rotation.x = t * .35 + ph; }
  };
}
