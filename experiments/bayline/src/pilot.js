// The aircraft and its pilot. The pilot is any VRM character: the humanoid skeleton is
// standard, so one sitting pose works for every model, and its hair and clothes are
// spring-bone physics that we push with the wind.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

export const PILOTS = [
  { id: 'shinobi', name: 'Shinobi', url: 'assets/pilots/shinobi.vrm', credit: 'AvatarSample_C by pixiv (VRoid)' },
  { id: 'hoodie', name: 'Hoodie', url: 'assets/pilots/hoodie.vrm', credit: 'HairSample_Male by pixiv (VRoid), CC0' },
  { id: 'student', name: 'Student', url: 'assets/pilots/student.vrm', credit: 'Sakurada Fumiriya by pixiv (VRoid), CC0' }
];

const ramp = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 120, 120, 120, 255, 175, 175, 175, 255, 225, 225, 225, 255, 255, 255, 255, 255]), 5, 1);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
const toon = c => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp });
const metal = (c, rough = .3, met = .85) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: met, envMapIntensity: 1.2 });
const hot = c => new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...c) });

function part(parent, geo, mat, pos, rot = [0, 0, 0], scl = [1, 1, 1]) {
  const me = new THREE.Mesh(geo, mat);
  me.position.set(...pos); me.rotation.set(...rot); me.scale.set(...scl);
  parent.add(me); return me;
}

export function buildCraft(rig) {
  const craft = new THREE.Group(); craft.rotation.order = 'YXZ'; rig.add(craft);
  const sphere = new THREE.SphereGeometry(1, 40, 24);
  const pearl = metal(0xe9ebf2, .24, .85), dark = metal(0x141a2c, .35, .8), glassM = metal(0x060a16, .05, 1), amber = metal(0xf08a1c, .4, .45);
  const seam = metal(0x2a3046, .5, .6), steel = metal(0x8a90a0, .3, .95), soot = metal(0x0b0d14, .6, .7);
  pearl.side = dark.side = amber.side = THREE.DoubleSide;
  const prof = [[0, -2.0], [.07, -1.85], [.2, -1.45], [.36, -.8], [.47, -.1], [.5, .5], [.44, 1.1], [.3, 1.5], [.12, 1.66], [0, 1.68]].map(([r, y]) => new THREE.Vector2(r, y));
  const radiusAt = z => { for (let i = 1; i < prof.length; i++) if (prof[i].y >= z) { const a = prof[i - 1], b = prof[i]; return a.x + (b.x - a.x) * (z - a.y) / (b.y - a.y); } return 0; };
  const hull = new THREE.LatheGeometry(prof, 64).rotateX(Math.PI / 2);
  part(craft, hull, pearl, [0, -.27, 0], [0, 0, 0], [1.3, .44, 1]);
  part(craft, hull, dark, [0, -.33, .02], [0, 0, 0], [1.24, .4, .97]);
  // Panel seams around the hull.
  for (const z of [-1.3, -.55, .62, 1.28]) part(craft, new THREE.TorusGeometry(radiusAt(z) * 1.005, .006, 5, 72), seam, [0, -.27, z], [0, 0, 0], [1.3, .44, 1]);
  // Canopy, with a frame spine and a sensor blister under the nose.
  part(craft, sphere, glassM, [0, -.15, -1.02], [0, 0, 0], [.3, .1, .62]);
  part(craft, new THREE.TorusGeometry(1, .03, 6, 48, Math.PI), pearl, [0, -.15, -1.02], [0, Math.PI / 2, 0], [.62, .1, .3]);
  part(craft, new THREE.BoxGeometry(.018, .012, .9), pearl, [0, -.052, -1.05], [-.05, 0, 0]);
  part(craft, sphere, soot, [0, -.47, -1.25], [0, 0, 0], [.09, .05, .14]);
  part(craft, sphere, dark, [0, -.075, .25], [0, 0, 0], [.36, .04, .46]);
  part(craft, new THREE.BoxGeometry(.05, .02, 1.6), amber, [0, -.055, -.6], [-.06, 0, 0]);
  // Rear deck: cooling slats, an antenna and a tail beacon.
  for (let i = 0; i < 5; i++) part(craft, new THREE.BoxGeometry(.42 - i * .05, .012, .028), soot, [0, -.07 - i * .012, .82 + i * .1], [-.12, 0, 0]);
  part(craft, new THREE.CylinderGeometry(.006, .01, .5, 6), steel, [.12, .12, 1.0], [.5, 0, 0]);
  const beacon = part(craft, sphere, hot([4, .25, .15]), [0, -.02, 1.42], [0, 0, 0], [.025, .025, .025]);
  const wing = new THREE.Shape(); wing.moveTo(.4, -.55); wing.lineTo(1.9, .62); wing.lineTo(1.9, .98); wing.lineTo(.4, 1.1); wing.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wing, { depth: .045, bevelEnabled: true, bevelSize: .02, bevelThickness: .012, bevelSegments: 2 }).rotateX(Math.PI / 2);
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(.62, 0); fin.lineTo(.74, .42); fin.lineTo(.5, .42); fin.closePath();
  const finGeo = new THREE.ExtrudeGeometry(fin, { depth: .03, bevelEnabled: false }).rotateY(-Math.PI / 2);
  const strobes = [];
  for (const s of [-1, 1]) {
    part(craft, wingGeo, pearl, [0, -.26, 0], [0, 0, s * .05], [s, 1, 1]);
    // Flap and aileron lines along the trailing edge, a leading-edge strip and two chevrons.
    part(craft, new THREE.BoxGeometry(.78, .006, .012), seam, [s * .86, -.215 + s * .0, .99], [0, s * .08, s * .05]);
    part(craft, new THREE.BoxGeometry(.6, .006, .012), seam, [s * 1.55, -.205, .93], [0, s * .08, s * .05]);
    part(craft, new THREE.BoxGeometry(.012, .006, .2), seam, [s * 1.24, -.208, 1.04], [0, 0, s * .05]);
    part(craft, new THREE.BoxGeometry(1.75, .008, .022), steel, [s * 1.12, -.222, .04], [0, s * -.66, s * .05]);
    for (const k of [0, 1]) part(craft, new THREE.BoxGeometry(.2, .006, .03), amber, [s * (1.0 + k * .14), -.214, .52 + k * .02], [0, s * .6, s * .05]);
    part(craft, new THREE.BoxGeometry(.05, .02, .36), amber, [s * 1.82, -.11, .8]);
    part(craft, new THREE.BoxGeometry(.03, .26, .4), pearl, [s * 1.9, -.07, .82], [.2, 0, s * -.25]);
    part(craft, finGeo, pearl, [s * .34, -.12, .95], [0, 0, s * -.42]);
    // Side intakes and the pylons that carry the engines.
    part(craft, new THREE.BoxGeometry(.07, .11, .5), soot, [s * .55, -.27, -.3], [0, s * .14, 0]);
    part(craft, new THREE.BoxGeometry(.075, .015, .52), amber, [s * .56, -.205, -.3], [0, s * .14, 0]);
    part(craft, new THREE.BoxGeometry(.34, .05, .62), pearl, [s * .56, -.29, .78], [0, 0, s * .12]);
    // Engine nacelle: casing, rings, nozzle petals, centre cone and the hot core.
    part(craft, new THREE.CylinderGeometry(.2, .23, 1.15, 32), dark, [s * .78, -.33, .78], [Math.PI / 2, 0, 0]);
    part(craft, new THREE.TorusGeometry(.2, .035, 10, 32), pearl, [s * .78, -.33, .2]);
    part(craft, new THREE.TorusGeometry(.215, .03, 10, 32), pearl, [s * .78, -.33, 1.36]);
    part(craft, new THREE.TorusGeometry(.225, .008, 6, 32), seam, [s * .78, -.33, .62]);
    part(craft, new THREE.TorusGeometry(.228, .008, 6, 32), seam, [s * .78, -.33, 1.0]);
    part(craft, new THREE.CylinderGeometry(.205, .19, .1, 32, 1, true), steel, [s * .78, -.33, 1.42], [Math.PI / 2, 0, 0]);   // flared nozzle lip
    part(craft, new THREE.CircleGeometry(.19, 32), hot([.8, 1.9, 2.4]), [s * .78, -.33, 1.365]);
    part(craft, new THREE.BoxGeometry(.012, .012, 1.9), hot([.9, 2.6, 3.2]), [s * .61, -.215, -.1], [0, s * .13, 0]);
    part(craft, sphere, hot(s < 0 ? [4, .3, .2] : [.3, 4, .8]), [s * 1.92, -.2, .98], [0, 0, 0], [.02, .02, .02]);
    strobes.push(part(craft, sphere, hot([5, 5, 5]), [s * 1.93, -.17, 1.02], [0, 0, 0], [.016, .016, .016]));
  }
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(210,248,255,1)'); g.addColorStop(.25, 'rgba(120,225,255,.55)'); g.addColorStop(1, 'rgba(60,140,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const glows = [[-.78, -.33, 1.42, .42], [.78, -.33, 1.42, .42], [0, -.62, .2, 2.2]].map(([x, y, z, s]) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.position.set(x, y, z); sp.userData.s = s; craft.add(sp); return sp;
  });
  glows[2].material.opacity = .35;
  // Exhaust plumes that stretch out under boost. (The clamp matters: MSAA can sample a varying
  // just outside its triangle, and pow() of a negative number is NaN, which renders black.)
  const plumeMat = new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float k; varying vec2 vUv; void main(){ float a=pow(clamp(vUv.y,0.,1.),2.2); gl_FragColor=vec4(vec3(.45,1.1,1.9)*a*k,1.); }`
  });
  const plumes = [-1, 1].map(s => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.17, .02, 1, 24, 1, true).translate(0, -.5, 0), plumeMat);
    m.position.set(s * .78, -.33, 1.38); m.rotation.x = -Math.PI / 2; craft.add(m); return m;
  });
  const trails = buildTrails(rig, craft, [
    { at: [-.78, -.33, 1.44], width: .24, color: [.45, 1.15, 2.2], k: r => THREE.MathUtils.smoothstep(r, .006, .22) * .6, spread: 2.2 },
    { at: [.78, -.33, 1.44], width: .24, color: [.45, 1.15, 2.2], k: r => THREE.MathUtils.smoothstep(r, .006, .22) * .6, spread: 2.2 },
    { at: [-1.93, -.18, 1.0], width: .05, color: [.9, .95, 1.05], k: (r, turn) => THREE.MathUtils.smoothstep(r, .05, .45) * .3 + Math.min(.2, turn * .25) * THREE.MathUtils.smoothstep(r, .0, .05), spread: 3 },
    { at: [1.93, -.18, 1.0], width: .05, color: [.9, .95, 1.05], k: (r, turn) => THREE.MathUtils.smoothstep(r, .05, .45) * .3 + Math.min(.2, turn * .25) * THREE.MathUtils.smoothstep(r, .0, .05), spread: 3 }
  ]);
  function update(dt, t, rush, yaw, turn, reset) {
    beacon.scale.setScalar(.025 * (fract(t * .9) < .12 ? 1.6 : .35));
    const ph = fract(t * .75);
    for (const s of strobes) s.scale.setScalar(ph < .05 || (ph > .1 && ph < .15) ? .03 : .001);
    plumeMat.uniforms.k.value = .15 + rush * 1.2;
    for (const p of plumes) p.scale.set(1, .25 + rush * 2.4, 1);
    trails.update(dt, rush, yaw, turn, reset);
  }
  return { craft, glows, update };
}
const fract = x => x - Math.floor(x);

// Ribbons left behind the craft. They live in camera space (the rig), so each frame the
// old points slide back toward the viewer and swing with the camera's turn.
function buildTrails(rig, craft, specs) {
  const N = 26, LIFE = .55;
  const mat = new THREE.ShaderMaterial({
    uniforms: {}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute float aA, aS; attribute vec3 aC; varying float vA, vS; varying vec3 vC;
      void main(){ vA=aA; vS=aS; vC=aC; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying float vA, vS; varying vec3 vC; void main(){ float e=1.-vS*vS; gl_FragColor=vec4(vC*vA*e*e,1.); }`
  });
  const tmp = new THREE.Vector3(), side = new THREE.Vector3(), dir = new THREE.Vector3();
  const list = specs.map(sp => {
    const geo = new THREE.BufferGeometry(), V = N * 2;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(V), 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(Array.from({ length: V }, (_, i) => i % 2 ? 1 : -1)), 1));
    const col = new Float32Array(V * 3); for (let i = 0; i < V; i++) col.set(sp.color, i * 3);
    geo.setAttribute('aC', new THREE.BufferAttribute(col, 3));
    const idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; rig.add(mesh);
    return { ...sp, geo, pts: Array.from({ length: N }, () => ({ p: new THREE.Vector3(), age: LIFE + 1 })), head: 0, acc: 0 };
  });
  function update(dt, rush, yaw, turn, reset) {
    const flow = (3 + rush * 24) * craft.scale.x, c = Math.cos(yaw), s = Math.sin(yaw);
    craft.updateMatrixWorld();
    for (const T of list) {
      const k = T.k(rush, Math.abs(turn));
      for (const q of T.pts) {
        if (reset) q.age = LIFE + 1;
        // The camera turned by `yaw`: everything left behind swings the other way.
        const x = q.p.x * c + q.p.z * s, z = -q.p.x * s + q.p.z * c;
        q.p.set(x, q.p.y, z + flow * dt); q.age += dt;
      }
      T.acc += dt;
      if (T.acc > 1 / 50) {
        T.acc = 0; T.head = (T.head + 1) % N;
        craft.localToWorld(T.pts[T.head].p.set(...T.at)); rig.worldToLocal(T.pts[T.head].p); T.pts[T.head].age = 0;
      }
      craft.localToWorld(tmp.set(...T.at)); rig.worldToLocal(tmp);
      const pos = T.geo.attributes.position, al = T.geo.attributes.aA;
      // Newest first: the live emitter point, then the stored points by age.
      let prev = tmp.clone();
      for (let i = 0; i < N; i++) {
        const q = i === 0 ? { p: tmp, age: 0 } : T.pts[(T.head - i + 1 + N) % N];
        const P = q.p, life = Math.min(1, q.age / LIFE);
        dir.subVectors(P, prev); if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1);
        side.crossVectors(dir, P).normalize();
        const w = T.width * craft.scale.x * (1 + life * T.spread) * .5;
        pos.setXYZ(i * 2, P.x - side.x * w, P.y - side.y * w, P.z - side.z * w);
        pos.setXYZ(i * 2 + 1, P.x + side.x * w, P.y + side.y * w, P.z + side.z * w);
        const a = k * (1 - life) ** 1.6 * (P.z < -.4 ? 1 : 0);
        al.setX(i * 2, a); al.setX(i * 2 + 1, a);
        prev = P;
      }
      pos.needsUpdate = al.needsUpdate = true;
    }
  }
  return { update };
}

/* ---------- the pilot ---------- */
// Sitting pose in VRM 1.0 bone space (model faces +Z, its left is +X). VRM 0.x flips X and Z.
const POSE = {
  hips: [-.06, 0, 0], spine: [.14, 0, 0], chest: [.08, 0, 0], upperChest: [.04, 0, 0], neck: [-.05, 0, 0], head: [.02, 0, 0],
  leftUpperLeg: [-2.05, -.08, .18], leftLowerLeg: [2.25, 0, 0], leftFoot: [-.25, 0, 0],
  rightUpperLeg: [-1.5, .1, -.08], rightLowerLeg: [.45, 0, 0], rightFoot: [-.15, 0, 0],
  leftShoulder: [0, 0, -.05], leftUpperArm: [-.1, -.65, -1.0], leftLowerArm: [0, -1.25, 0], leftHand: [0, 0, -.2],
  rightShoulder: [0, 0, .05], rightUpperArm: [.25, .35, 1.25], rightLowerArm: [0, .25, 0], rightHand: [0, 0, .3]
};

export function buildPilot(craft) {
  const holder = new THREE.Group();
  holder.position.set(0, -.05, .28);
  holder.rotation.y = Math.PI + .1;
  craft.add(holder);
  const anchor = new THREE.Object3D(); anchor.position.set(0, .55, 0); holder.add(anchor);
  const fallback = buildFallback(holder);

  const loader = new GLTFLoader();
  loader.register(p => new VRMLoaderPlugin(p));
  let vrm = null, loading = 0, blink = 3, flip = 1;
  const baseGravity = new Map();

  async function load(url, onState) {
    const ticket = ++loading;
    onState?.('loading');
    try {
      const gltf = await loader.loadAsync(url);
      if (ticket !== loading) return;
      const next = gltf.userData.vrm;
      if (!next) throw new Error('Not a VRM file');
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      (VRMUtils.combineSkeletons ?? VRMUtils.removeUnnecessaryJoints)?.(gltf.scene);
      VRMUtils.rotateVRM0(next);
      next.scene.traverse(o => {
        o.frustumCulled = false;
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of mats) for (const u of Object.values(m.uniforms ?? {})) if (u?.value?.isTexture) { u.value.colorSpace = THREE.NoColorSpace; u.value.needsUpdate = true; }
      });
      if (vrm) { holder.remove(vrm.scene); VRMUtils.deepDispose(vrm.scene); }
      vrm = next; flip = vrm.meta?.metaVersion === '0' ? -1 : 1;
      baseGravity.clear();
      for (const j of vrm.springBoneManager?.joints ?? []) baseGravity.set(j, j.settings.gravityPower);
      holder.add(vrm.scene);
      pose(0);
      // Seat the hips on the hull.
      vrm.update(0); vrm.scene.updateMatrixWorld(true);
      const hips = vrm.humanoid.getRawBoneNode('hips'), p = new THREE.Vector3();
      hips.getWorldPosition(p); holder.worldToLocal(p);
      vrm.scene.position.set(-p.x, -p.y + .14, -p.z - .05);
      vrm.scene.updateMatrixWorld(true);
      const head = vrm.humanoid.getRawBoneNode('head');
      if (head) { head.getWorldPosition(p); holder.worldToLocal(p); anchor.position.set(p.x, p.y * .8, p.z); }
      vrm.springBoneManager?.reset?.();
      fallback.visible = false;
      onState?.('ready');
    } catch (err) {
      if (ticket === loading) { fallback.visible = !vrm; onState?.('error', err); }
    }
  }
  function pose(look) {
    const h = vrm.humanoid;
    for (const [name, [x, y, z]] of Object.entries(POSE)) {
      const n = h.getNormalizedBoneNode(name);
      if (n) n.rotation.set(x * flip, y, z * flip);
    }
    const head = h.getNormalizedBoneNode('head'), neck = h.getNormalizedBoneNode('neck');
    if (head) head.rotation.y = look * .6;
    if (neck) neck.rotation.y = look * .4;
  }
  const wind = new THREE.Vector3(), q = new THREE.Quaternion();
  function update(dt, t, rigQuat, gust, look) {
    if (!vrm) { fallback.userData.update?.(t, gust); return; }
    pose(look);
    // Breathing.
    const chest = vrm.humanoid.getNormalizedBoneNode('chest');
    if (chest) chest.rotation.x = (POSE.chest[0] + Math.sin(t * 1.6) * .015) * flip;
    // Wind blows from the nose to the tail, gusting, harder under boost.
    wind.set(Math.sin(t * .7) * .25, .18 + Math.sin(t * 2.3) * .08, 1).applyQuaternion(q.copy(rigQuat)).normalize();
    const g = .32 + gust * 1.1 + (Math.sin(t * 3.1) * .5 + .5) * .12;
    for (const [j, base] of baseGravity) { j.settings.gravityDir.copy(wind); j.settings.gravityPower = Math.max(base, g); }
    blink -= dt;
    const em = vrm.expressionManager;
    if (em) {
      const b = blink < .12 ? Math.sin((blink / .12) * Math.PI) : 0;
      em.setValue('blink', Math.max(0, b));
      if (blink < 0) blink = 2.5 + Math.random() * 3;
    }
    vrm.update(Math.min(dt, 1 / 30));
  }
  return { load, update, anchor, get ready() { return !!vrm; } };
}

// A simple figure shown until a VRM loads, or if it cannot.
function buildFallback(holder) {
  const g = new THREE.Group(); holder.add(g);
  const C = toon(0x2a2e3f), S = toon(0xf2c9a6), Hm = toon(0x1d1b28);
  const sphere = new THREE.SphereGeometry(1, 24, 16);
  part(g, sphere, C, [0, .12, 0], [0, 0, 0], [.17, .12, .15]);
  part(g, new THREE.CylinderGeometry(.13, .17, .46, 16), C, [0, .38, .02], [.12, 0, 0]);
  part(g, sphere, S, [0, .74, .04], [0, 0, 0], [.1, .12, .11]);
  part(g, sphere, Hm, [0, .78, .02], [0, 0, 0], [.115, .11, .12]);
  for (const s of [-1, 1]) {
    part(g, new THREE.CapsuleGeometry(.07, .3, 4, 10), C, [s * .09, .2, .2], [Math.PI / 2 - .3, 0, 0]);
    part(g, new THREE.CapsuleGeometry(.05, .3, 4, 10), C, [s * .2, .38, .08], [.4, 0, s * .2]);
  }
  return g;
}
