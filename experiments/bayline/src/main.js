import { PHASES, LABELS, LIGHT_KEY, readPreference, resolveLight } from '../shared/scene-lighting.mjs';
// Bayline: a slow dusk flight above San Francisco. The aircraft follows a preset loop on
// its own; arrow keys take over the steering and holding X builds speed. The three
// destinations (Résumé, LinkedIn, GitHub) each live at a landmark: picking one boosts the
// craft there, blooms into light, and opens on a cinematic shot of that landmark.
import * as THREE from 'three';
import { U, rng, dirFrom, SUN_AZ } from './gl.js';
import { terrain, downtown, clamp } from './geo.js';
import { buildSky, buildTerrain, buildWater, buildTrees, buildFog, lightCloud } from './world.js';
import { buildCity } from './city.js';
import { buildLandmarks } from './landmarks.js';
import { buildSights } from './sights.js';
import { buildBridges } from './bridges.js';
import { buildBoats } from './boats.js';
import { PLACES } from './places.js';
import { buildCraft, buildPilot, PILOTS } from './pilot.js';

THREE.ColorManagement.enabled = false;
const $ = s => document.querySelector(s);
const stage = $('.stage'), canvas = $('.sky'), pilotEl = $('.pilot'), pilotHit = $('.pilot-hit');
const dialog = $('#panel'), content = $('#panel-content'), bloomEl = $('.bloom'), dashEl = $('.dash');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const LOW = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
const V3 = THREE.Vector3, deg = Math.PI / 180;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* blocked */ } } };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { /* below */ }
if (!renderer || !renderer.capabilities.isWebGL2) {
  $('.fallback').hidden = false; pilotEl.hidden = true; stage.classList.add('is-failed');
  document.documentElement.dataset.sceneReady = 'true'; document.dispatchEvent(new Event('scene:ready'));
  throw new Error('WebGL2 unavailable');
}
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.autoClear = false;

/* ---------- scenes ---------- */
const world = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 6, 90000);
camera.rotation.order = 'YXZ';
camera.layers.enable(2);
const deck = new THREE.Scene();
const deckCam = new THREE.PerspectiveCamera(38, 1, .1, 200);
const rig = new THREE.Group(); deck.add(rig);
const keyLight = new THREE.DirectionalLight(0xffb27a, 2.6);
const fill = new THREE.DirectionalLight(0xa8b8ff, 1.1);
const hemi = new THREE.HemisphereLight(0xa4a8e8, 0x3a2f55, 1.2);
deck.add(keyLight, fill, hemi);
const { craft, glows, update: craftFx } = buildCraft(rig);
const pilot = buildPilot(craft);

let water, lights, landmarks, sights, boats, T, ready = false;
let skySettled = false;
const skyTex = new THREE.TextureLoader().load('assets/bayline-sky.webp', () => { skySettled = true; if (ready) refreshEnv(); }, undefined, () => { skySettled = true; });
skyTex.wrapS = THREE.RepeatWrapping; skyTex.wrapT = THREE.ClampToEdgeWrapping;
skyTex.colorSpace = THREE.NoColorSpace;
skyTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
U.uSky.value = skyTex;
let skyParts;
// The aircraft reflects the same painted sky, graded for the time of day.
function refreshEnv() {
  if (!skyTex.image) return;
  const env = new THREE.Scene(); env.add(new THREE.Mesh(skyParts.geo, skyParts.mat));
  const pm = new THREE.PMREMGenerator(renderer);
  deck.environment?.dispose();
  deck.environment = pm.fromScene(env, 0, 10, 60000).texture;
  pm.dispose(); renderer.setRenderTarget(null);
}

function build() {
  const t0 = performance.now();
  skyParts = buildSky(world, skyTex);
  T = buildTerrain(world, LOW);
  water = buildWater(world, LOW);
  const L = lightCloud(), trees = [];
  buildCity(world, T, L, trees, LOW);
  landmarks = buildLandmarks(world, T, L);
  sights = buildSights(world, T, L, trees);
  buildBridges(world, L);
  boats = buildBoats(world, water.uniforms);
  buildTrees(world, trees, LOW);
  buildFog(world, [
    { x: -6200, z: -2600, w: 7000, d: 9000, y: 70, layers: 4, gap: 18, a: .55 },
    { x: -4300, z: -4800, w: 3600, d: 3000, y: 120, layers: 4, gap: 22, a: .6 },
    { x: -3300, z: -3300, w: 3400, d: 2400, y: 30, layers: 3, gap: 12, a: .3 },
    { x: -6500, z: -7200, w: 5000, d: 4000, y: 260, layers: 3, gap: 30, a: .45 }
  ]);
  lights = L.build(world);
  boats.lights.uniforms.uPx = lights.uniforms.uPx;   // boat lights size like every other lamp
  ready = true;
  applyTime(timeKey, true);
  stage.classList.remove('is-loading');
  console.info(`Bayline built in ${Math.round(performance.now() - t0)} ms, ${L.count()} lights, ${trees.length} trees`);
}

/* ---------- time of day ---------- */
const MOON = dirFrom(118 * deg, 31 * deg);
const PRESETS = {
  golden: { name: 'Golden hour', lightEl: 15, sunEl: 9, sunC: [1.95, 1.25, .74], ambLo: [.15, .14, .15], ambHi: [.42, .48, .68], lightsK: .28,
    grade: [1.05, 1, .95, 1.1], sat: 1.05, sunK: 1.1, stars: 0, moonK: 0, key: [0xffc890, 3.1], hemi: [0xb8bce8, 0x4a3f55, 1.4], fog: 1, thr: .92 },
  dusk: { name: 'Dusk', lightEl: 7.5, sunEl: 2.6, sunC: [1.55, .86, .47], ambLo: [.12, .11, .15], ambHi: [.30, .37, .62], lightsK: 1,
    grade: [1, 1, 1, 1], sat: 1, sunK: 1, stars: 0, moonK: 0, key: [0xffb27a, 2.6], hemi: [0xa4a8e8, 0x3a2f55, 1.2], fog: 1, thr: .9 },
  blue: { name: 'Blue hour', lightEl: 7.5, sunEl: -4, sunC: [.30, .29, .42], ambLo: [.06, .07, .11], ambHi: [.19, .25, .5], lightsK: 1.35,
    grade: [.6, .72, 1.08, .78], sat: .7, sunK: 0, stars: .35, moonK: .55, key: [0x8fa0ff, 1.1], hemi: [0x6f80d0, 0x231c3a, .95], fog: 1.1, thr: .85 },
  night: { name: 'Night', moon: true, sunEl: -14, sunC: [.2, .25, .4], ambLo: [.025, .03, .055], ambHi: [.07, .09, .2], lightsK: 1.75,
    grade: [.3, .38, .7, .62], sat: .55, sunK: 0, stars: 1, moonK: 1, key: [0x9fb6ff, .9], hemi: [0x4a5aa0, 0x120e22, .65], fog: .9, thr: .8 }
};
// Preserve the original evening presets; dawn and daylight extend their vocabulary.
PRESETS.dawn = { ...PRESETS.golden, name:'Dawn', lightEl:9, sunEl:4, sunC:[1.65,1.12,.97], ambHi:[.38,.43,.64], grade:[1,.96,1.03,1.03], key:[0xffd0b5,2.7] };
PRESETS.day = { ...PRESETS.golden, name:'Daylight', lightEl:48, sunEl:42, sunC:[1.6,1.55,1.4], ambHi:[.52,.64,.8], grade:[.93,1.06,1.18,1.24], sat:.85, lightsK:.06, key:[0xfff4de,3.2], hemi:[0xb9d8f4,0x565c67,1.8], fog:.65 };
const TIME_KEYS = ['auto', ...PHASES];
let timePreference = globalThis.SceneArrival?.preference ?? readPreference({getItem:key => store.get(key)});
let arrivalHeld = !!globalThis.SceneArrival && !globalThis.SceneArrivalExpired;
let timeKey = arrivalHeld ? globalThis.SceneArrival.phase : resolveLight(timePreference), lightKey = '';
document.documentElement.dataset.preference = timePreference;
function chooseTime(key) {
  if (document.documentElement.dataset.travel === 'departing') return;
  timePreference = TIME_KEYS.includes(key) ? key : 'auto';
  arrivalHeld = false;
  store.set(LIGHT_KEY,timePreference);
  document.documentElement.dataset.preference = timePreference;
  applyTime(resolveLight(timePreference));
}
function refreshAutomatic() {
  if (!ready || arrivalHeld || document.hidden || document.documentElement.dataset.travel === 'departing') return;
  const next = resolveLight(timePreference);
  if (next !== timeKey) applyTime(next);
}
setInterval(refreshAutomatic,60000);
document.addEventListener('visibilitychange',refreshAutomatic);
document.addEventListener('scene:travel-end', () => { arrivalHeld = false; refreshAutomatic(); });
addEventListener('storage', event => {
  if (event.key !== LIGHT_KEY || arrivalHeld || document.documentElement.dataset.travel === 'departing') return;
  timePreference = readPreference({getItem:key=>store.get(key)});
  document.documentElement.dataset.preference = timePreference;
  if (ready) applyTime(resolveLight(timePreference));
});
function applyTime(key, instant) {
  const run = () => {
    if (document.documentElement.dataset.travel === 'departing') return;
    const p = PRESETS[key];
    timeKey = key; document.documentElement.dataset.light = key;
    U.uSunC.value.set(...p.sunC); U.uAmbLo.value.set(...p.ambLo); U.uAmbHi.value.set(...p.ambHi);
    U.uLightsK.value = p.lightsK; U.uSkyGrade.value.set(...p.grade); U.uSkySat.value = p.sat;
    U.uSunK.value = p.sunK; U.uStars.value = p.stars; U.uMoonK.value = p.moonK; U.uFogK.value = p.fog;
    U.uMoon.value.copy(MOON);
    U.uSun.value.copy(dirFrom(SUN_AZ, p.sunEl * deg));
    const light = p.moon ? MOON : dirFrom(SUN_AZ, p.lightEl * deg);
    U.uLight.value.copy(light);
    const lk = p.moon ? 'moon' : String(p.lightEl);
    if (lk !== lightKey) { T.computeSunline(light); lightKey = lk; }
    keyLight.color.set(p.key[0]); keyLight.intensity = p.key[1];
    hemi.color.set(p.hemi[0]); hemi.groundColor.set(p.hemi[1]); hemi.intensity = p.hemi[2];
    bloomThreshold = p.thr;
    refreshEnv();
    $('#time-name').textContent = `${p.name}${timePreference === 'auto' ? ' · Auto' : ''}`;
    for (const b of document.querySelectorAll('.pick-list [data-time]')) b.setAttribute('aria-checked', String(b.dataset.time === timePreference));
  };
  if (instant || reducedMotion.matches) { run(); return; }
  const veil = $('.veil');
  veil.classList.add('is-on');
  setTimeout(() => { run(); requestAnimationFrame(() => setTimeout(() => veil.classList.remove('is-on'), 60)); }, 380);
}
let bloomThreshold = .9;

/* ---------- render targets ---------- */
const sceneRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: LOW ? 0 : 4 });
const reflRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
// A second mirror, used only while a postcard looks across the raised Palace lagoon.
const mirrorRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
const reflCam = new THREE.PerspectiveCamera();
const reflMat = new THREE.Matrix4(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
const mips = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; postScene.add(quad);
const POST_VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const downMat = new THREE.ShaderMaterial({
  uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 0 } }, depthTest: false, depthWrite: false, vertexShader: POST_VS,
  fragmentShader: `uniform sampler2D t; uniform vec2 px; uniform float thr; varying vec2 vUv;
    void main(){ vec3 s=texture2D(t,vUv).rgb*.36;
      s+=(texture2D(t,vUv+px*vec2(1.5,1.5)).rgb+texture2D(t,vUv+px*vec2(-1.5,1.5)).rgb+texture2D(t,vUv+px*vec2(1.5,-1.5)).rgb+texture2D(t,vUv+px*vec2(-1.5,-1.5)).rgb)*.16;
      float l=max(s.r,max(s.g,s.b)); s*=max(l-thr,0.)/max(l,1e-4);
      gl_FragColor=vec4(min(s,vec3(12.)),1.); }`
});
const outMat = new THREE.ShaderMaterial({
  uniforms: { t: { value: sceneRT.texture }, b0: { value: mips[0].texture }, b1: { value: mips[1].texture }, b2: { value: mips[2].texture },
    b3: { value: mips[3].texture }, b4: { value: mips[4].texture }, rush: { value: 0 }, grain: { value: 0 } },
  depthTest: false, depthWrite: false, vertexShader: POST_VS,
  fragmentShader: `uniform sampler2D t,b0,b1,b2,b3,b4; uniform float rush, grain; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 d=vUv-.5; vec3 c=texture2D(t,vUv).rgb;
      if(rush>.01){ c=c*.4; for(int i=1;i<=6;i++) c+=texture2D(t,.5+d*(1.-rush*.035*float(i)*dot(d,d)*4.)).rgb*.1; }
      vec3 bl=texture2D(b0,vUv).rgb*.30+texture2D(b1,vUv).rgb*.28+texture2D(b2,vUv).rgb*.24+texture2D(b3,vUv).rgb*.22+texture2D(b4,vUv).rgb*.22;
      c+=bl*.8;
      c=mix(c, .8+.2*(1.-exp(-(c-.8)*3.)), step(.8,c));
      float l=dot(c,vec3(.299,.587,.114));
      c=mix(vec3(l), c, 1.08);
      c+=vec3(-.012,.0,.03)*(1.-smoothstep(.0,.35,l)) + vec3(.02,.008,-.015)*smoothstep(.5,1.,l);
      c=mix(c, c*c*(3.-2.*c), .14);
      c*=1.-.32*pow(length(d*vec2(1.,.8))*1.25,2.2);
      c+=(h(vUv*1000.+grain)-.5)*.018;
      gl_FragColor=vec4(c,1.);
    }`
});
function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(postScene, postCam); }

/* ---------- flight ---------- */
const route = new THREE.CatmullRomCurve3([[100, 470, 600], [250, 450, -800], [650, 440, -1750], [1900, 430, -2150], [2500, 370, -2950],
  [2300, 330, -3800], [1000, 300, -4250], [-500, 290, -4350], [-1700, 300, -4050], [-2900, 330, -3900], [-3450, 340, -3000],
  [-2950, 380, -1900], [-1700, 440, -700], [-600, 480, 650]].map(p => new V3(...p)), true, 'catmullrom', .5);
route.arcLengthDivisions = 800;
const ROUTE_LEN = route.getLength();
const OBSTACLES = [[-2330, -3445, 140, 300], [-3710, -3520, 140, 300], [-470, -520, 120, 560], [1180, -2330, 120, 420]];
const CRUISE = 12, TOP = 420;
// The throttle sets the cruising speed on a log scale: 8 m/s (a drift) to 320 m/s.
const throttleEl = $('#throttle'), throttleOut = $('#throttle-out');
const cruiseFor = v => 8 * 40 ** (v / 100);
let throttle = clamp(+(store.get('bayline-throttle') ?? 11) || 11, 0, 100), cruiseSpeed = cruiseFor(throttle);
function setThrottle(v) {
  throttle = clamp(Math.round(v), 0, 100); cruiseSpeed = cruiseFor(throttle);
  store.set('bayline-throttle', String(throttle));
  const kmh = `${Math.round(cruiseSpeed * 3.6)} km/h`;
  throttleEl.value = String(throttle); throttleEl.setAttribute('aria-valuetext', kmh);
  throttleEl.style.setProperty('--fill', throttle + '%');
  throttleOut.textContent = kmh;
}
const flight = { pos: route.getPointAt(.06), heading: 0, rate: 0, speed: CRUISE, altT: 460, mode: 'auto', u: .08, idle: 0 };
{ const t = route.getTangentAt(.06); flight.heading = Math.atan2(t.x, -t.z); }
const keys = new Set(), pad = { steer: 0, boost: false };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function floorAt(x, z) {
  let f = Math.max(terrain(x, z), 0) + 120 + 360 * downtown(x, z);
  for (const [ox, oz, r, top] of OBSTACLES) if (Math.hypot(x - ox, z - oz) < r * 2) f = Math.max(f, top);
  return f;
}
function engageAuto() {
  flight.mode = 'auto';
  let best = 0, bd = 1e12;
  for (let i = 0; i < 300; i++) { const p = route.getPointAt(i / 300), d = (p.x - flight.pos.x) ** 2 + (p.z - flight.pos.z) ** 2; if (d < bd) { bd = d; best = i / 300; } }
  flight.u = best;
}
function fly(dt, still) {
  const f = flight;
  if (f.mode === 'dash' || f.mode === 'parked') return;
  const steer = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0) + pad.steer;
  const climb = (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0);
  const boosting = keys.has('x') || pad.boost;
  const cruise = still && !steer && !climb ? 0 : cruiseSpeed;
  // Holding X compounds: the faster you go, the harder it pulls.
  if (boosting) f.speed = Math.min(Math.max(TOP, cruiseSpeed * 1.6), f.speed + (5 + f.speed * .42) * dt);
  else f.speed += (cruise - f.speed) * (1 - Math.exp(-dt * .8));
  if (steer || climb) { if (f.mode !== 'manual') f.altT = f.pos.y; f.mode = 'manual'; f.idle = 0; focus = null; stage.classList.add('has-moved'); }
  let want = 0;
  if (f.mode === 'manual') {
    want = steer * .5; f.altT = clamp(f.altT + climb * 70 * dt, 150, 1400);
    f.idle += dt;
    if (f.idle > 9 || Math.abs(f.pos.x) > 8000 || f.pos.z < -9000 || f.pos.z > 5000) engageAuto();
  } else {
    let T2 = route.getPointAt(f.u);
    for (let i = 0; i < 60 && Math.hypot(T2.x - f.pos.x, T2.z - f.pos.z) < 320 + f.speed; i++) { f.u = (f.u + 30 / ROUTE_LEN) % 1; T2 = route.getPointAt(f.u); }
    const max = clamp(f.speed / 150, .18, 1.4);
    want = clamp(wrap(Math.atan2(T2.x - f.pos.x, -(T2.z - f.pos.z)) - f.heading) * 1.1, -max, max);
    f.altT = T2.y;
  }
  f.rate += (want - f.rate) * Math.min(1, dt * 2.2);
  f.heading = wrap(f.heading + f.rate * dt);
  f.pos.x += Math.sin(f.heading) * f.speed * dt; f.pos.z -= Math.cos(f.heading) * f.speed * dt;
  f.pos.y += (Math.max(f.altT, floorAt(f.pos.x, f.pos.z)) - f.pos.y) * (1 - Math.exp(-dt * (.5 + f.speed * .004)));
}

/* Short cinematic departure; the actual route continues on the coastal page. */
let travelFlight = null;
document.addEventListener('scene:depart', () => {
  if (!ready) return;
  keys.clear(); pad.steer = 0; pad.boost = false;
  shot = null; focus = null; dash = null; drag = null;
  stage.classList.remove('is-viewing');
  travelFlight = { t:0, heading:flight.heading, altitude:flight.pos.y };
  flight.mode = 'travel'; lookT = 0; pitchT = .06;
});
document.addEventListener('scene:travel-end', () => {
  if (travelFlight) { travelFlight = null; engageAuto(); trailReset = true; }
});
function stepTravel(dt) {
  const t = travelFlight;
  t.t += dt;
  const u = Math.min(1,t.t / 2.3), ease = u*u*(3-2*u);
  // Bank toward the ocean (west), then south along California's coast.
  const target = -Math.PI * .68;
  const old = flight.heading;
  flight.heading = t.heading + wrap(target - t.heading) * ease;
  flight.rate = clamp(wrap(flight.heading-old)/Math.max(dt,.001),-1,1);
  flight.speed = 80 + 650*u*u;
  flight.pos.x += Math.sin(flight.heading)*flight.speed*dt;
  flight.pos.z -= Math.cos(flight.heading)*flight.speed*dt;
  flight.pos.y = Math.max(t.altitude + 220*ease, floorAt(flight.pos.x,flight.pos.z));
}

/* ---------- destinations ---------- */
const GO = {
  resume: { place: 'Golden Gate', label: 'Résumé', focus: new V3(-3020, 150, -3490), stop: 1100,
    shot: { eye: new V3(-2650, 62, -2880), at: new V3(-3420, 150, -3560), fov: 31 }, boat: ['sail-gate', -3325, -3280] },
  linkedin: { place: 'Downtown', label: 'LinkedIn', focus: new V3(1150, 200, -2620), stop: 1000,
    shot: { eye: new V3(2420, 80, -3660), at: new V3(1120, 170, -2600), fov: 30 }, boat: ['yacht', 1950, -3300] },
  github: { place: 'Bay Bridge', label: 'GitHub', focus: new V3(2650, 110, -3060), stop: 900,
    shot: { eye: new V3(1800, 82, -3170), at: new V3(2780, 95, -3120), fov: 34 }, boat: ['ferry', 2250, -3150] }
};
// The left pane's waypoints fly and open the same way, with a principle or a note.
const pad2 = n => String(n).padStart(2, '0');
for (const p of PLACES) GO[p.id] = {
  place: p.name, label: p.principle ? `Principle ${pad2(p.principle.n)}` : 'Waypoint', data: p, stop: 750, boat: p.boat,
  focus: new V3(...p.focus), shot: { eye: new V3(...p.shot.eye), at: new V3(...p.shot.at), fov: p.shot.fov, mirror: !!p.shot.mirror }
};
let focus = null, dash = null, shot = null, shotT = 0, viewToken = 0;
const P = new V3(), Tg = new V3();
function bez(d, s, out) {
  const a = (1 - s) * (1 - s), b = 2 * (1 - s) * s, c = s * s;
  return out.set(d.P0.x * a + d.C.x * b + d.E.x * c, d.P0.y * a + d.C.y * b + d.E.y * c, d.P0.z * a + d.C.z * b + d.E.z * c);
}
function bezTan(d, s, out) {
  return out.subVectors(d.C, d.P0).multiplyScalar(2 * (1 - s)).addScaledVector(Tg.subVectors(d.E, d.C), 2 * s);
}
// Where a flight toward G from `from` stops: short of the landmark, above the roofs.
function endFor(G, from) {
  const to = new V3(G.focus.x - from.x, 0, G.focus.z - from.z);
  const dist = to.length(); to.normalize();
  const stop = Math.min(G.stop, Math.max(dist - 400, 250));
  const E = new V3(G.focus.x - to.x * stop, 0, G.focus.z - to.z * stop);
  E.y = Math.max(G.focus.y + 170, floorAt(E.x, E.z));
  return { E, dist };
}
function go(key) {
  if (!ready || flight.mode === 'dash' || flight.mode === 'parked' || dialog.open) return;
  const G = GO[key], f = flight;
  const P0 = f.pos.clone();
  const { E, dist } = endFor(G, P0);
  const fwd = new V3(Math.sin(f.heading), 0, -Math.cos(f.heading));
  const C = P0.clone().addScaledVector(fwd, Math.min(dist * .3, 1100)); C.y = (P0.y + E.y) / 2;
  dash = { key, P0, C, E, D: clamp(dist / 1500, 2.4, 4.4), t: 0, bloomed: false };
  focus = { x: G.focus.x, z: G.focus.z, until: Infinity };
  f.mode = 'dash'; keys.clear();
  stage.classList.add('has-moved', 'is-dashing');
  dashEl.innerHTML = `<b>${G.place}</b><span>${G.label}</span>`;
  pilotEl.classList.remove('is-open');
}
function stepDash(dt) {
  const d = dash, f = flight;
  d.t = Math.min(d.D, d.t + dt);
  const u = d.t / d.D, s = u * u * (1.15 - .15 * u) / 1;
  const prev = f.pos.clone();
  bez(d, Math.min(1, s), f.pos);
  f.pos.y = Math.max(f.pos.y, floorAt(f.pos.x, f.pos.z) - 40);
  bezTan(d, Math.min(1, s), P);
  const h = Math.atan2(P.x, -P.z);
  f.rate += (clamp(wrap(h - f.heading) / Math.max(dt, .001), -1.2, 1.2) - f.rate) * Math.min(1, dt * 4);
  f.heading = h;
  f.speed = prev.distanceTo(f.pos) / Math.max(dt, .001);
  if (u > .8 && !d.bloomed) { d.bloomed = true; bloomTo(GO[d.key].focus, () => enterView(d.key)); }
}
// A bloom of light that starts at a point on screen and fills it.
function bloomTo(point, done) {
  let x = innerWidth / 2, y = innerHeight / 2;
  if (point) { P.copy(point).project(camera); if (P.z < 1) { x = clamp((P.x * .5 + .5) * innerWidth, 0, innerWidth); y = clamp((-P.y * .5 + .5) * innerHeight, 0, innerHeight); } }
  const size = Math.hypot(innerWidth, innerHeight) * 1.1;
  Object.assign(bloomEl.style, { left: x - size / 2 + 'px', top: y - size / 2 + 'px', width: size + 'px', height: size + 'px' });
  const quick = reducedMotion.matches;
  bloomEl.animate([{ opacity: 0, transform: 'scale(.08)' }, { opacity: 1, transform: 'scale(2.6)' }],
    { duration: quick ? 1 : 650, easing: 'cubic-bezier(.55,0,.9,.45)', fill: 'forwards' }).finished.then(done);
}
function bloomOut() {
  bloomEl.animate([{ opacity: 1, transform: 'scale(2.6)' }, { opacity: 0, transform: 'scale(2.6)' }],
    { duration: reducedMotion.matches ? 1 : 1100, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'forwards' });
}
function enterView(key) {
  flight.mode = 'parked'; flight.speed = cruiseSpeed;
  shot = GO[key].shot; shotT = 0;
  if (GO[key].boat) boats.feature(...GO[key].boat);
  stage.classList.remove('is-dashing'); stage.classList.add('is-viewing');
  markSeen(key);
  openPanel(key, true);
  requestAnimationFrame(() => requestAnimationFrame(bloomOut));
}
// From one postcard straight to the next: a bloom, then the new view.
function hop(key) {
  if (!shot) { go(key); return; }
  const G = GO[key], token = ++viewToken;
  bloomTo(null, () => {
    if (token !== viewToken) return;              // the view was closed or replaced mid-bloom
    dash = { key, E: endFor(G, dash?.E ?? flight.pos).E };
    shot = G.shot; shotT = 0;
    if (G.boat) boats.feature(...G.boat);
    focus = { x: G.focus.x, z: G.focus.z, until: Infinity };
    markSeen(key);
    openPanel(key, true);
    requestAnimationFrame(() => requestAnimationFrame(bloomOut));
  });
}
function exitView() {
  if (!shot) return;
  const token = ++viewToken;
  bloomTo(null, () => {
    if (token !== viewToken) return;
    shot = null; stage.classList.remove('is-viewing');
    const d = dash; dash = null;
    if (d) { const G = GO[d.key]; flight.pos.copy(d.E); flight.heading = Math.atan2(G.focus.x - d.E.x, -(G.focus.z - d.E.z)); flight.rate = 0; }
    flight.speed = Math.max(cruiseSpeed, CRUISE * 2); engageAuto(); trailReset = true;
    if (focus) focus.until = clock + 5;
    requestAnimationFrame(() => requestAnimationFrame(bloomOut));
  });
}

/* ---------- view ---------- */
const PITCH0 = -.1;
let look = -.4, lookT = -.2, pitch = PITCH0, pitchT = PITCH0;
let width = 0, height = 0, hfov = 1, baseFov = .65, craftBase = new V3(), craftScale = 1, pr = 1;
const startHash = location.hash;
function resize() {
  width = stage.clientWidth; height = stage.clientHeight;
  if (!width || !height) return;
  const aspect = width / height;
  pr = Math.min(devicePixelRatio, LOW ? 1.5 : 2);
  renderer.setPixelRatio(pr);
  renderer.setSize(width, height, false);
  const W = Math.round(width * pr), H = Math.round(height * pr);
  sceneRT.setSize(W, H);
  reflRT.setSize(Math.max(2, W >> 1), Math.max(2, H >> 1));
  mirrorRT.setSize(Math.max(2, W >> 1), Math.max(2, H >> 1));
  mips.forEach((m, i) => m.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))));
  baseFov = clamp(2 * Math.atan(Math.tan(33 * deg) / aspect), 34 * deg, 60 * deg);
  const dist = 6.6, halfH = Math.tan(baseFov / 2) * dist, halfW = halfH * aspect;
  craftScale = clamp(halfW / 3.3, .42, .86);
  craftBase.set(aspect < 1 ? halfW * .1 : halfW * .2, -halfH * (aspect < 1 ? .36 : .44), -dist);
  pilotEl.classList.toggle('is-above', aspect < 1);
}
new ResizeObserver(resize).observe(stage);
resize();

const v3 = new V3(), dir = new V3(), upv = new V3();
const hud = { heading: $('#heading'), speed: $('#speed'), alt: $('#alt'), mode: $('#mode') };
const put = (el, s) => { if (el.textContent !== s) el.textContent = s; };
let last = 0, clock = 0, live = false, lookIdle = 0, drag = null, lastYaw = null, trailReset = true;
const grainR = rng(5);

// Planar reflection about the plane y = level, sampled by the water material `wu`.
function renderReflection(level = 0, target = reflRT, wu = water.uniforms, surface = water.water) {
  reflCam.position.set(camera.position.x, 2 * level - camera.position.y, camera.position.z);
  dir.set(0, 0, -1).applyQuaternion(camera.quaternion); dir.y *= -1;
  upv.set(0, 1, 0).applyQuaternion(camera.quaternion); upv.y *= -1;
  reflCam.up.copy(upv);
  reflCam.lookAt(v3.copy(reflCam.position).add(dir));
  reflCam.projectionMatrix.copy(camera.projectionMatrix);
  reflCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  reflCam.updateMatrixWorld();
  reflMat.copy(bias).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);
  wu.uReflMat.value.copy(reflMat);
  U.uRefl.value = 1; U.uReflY.value = level; surface.visible = false;
  lights.uniforms.uPx.value *= .5;
  renderer.setRenderTarget(target); renderer.clear();
  renderer.render(world, reflCam);
  lights.uniforms.uPx.value *= 2;
  U.uRefl.value = 0; U.uReflY.value = 0; surface.visible = true;
  wu.uReflTex.value = target.texture; wu.uHasRefl.value = 1;
}

function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || !width || !ready) { last = 0; return; }
  const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
  const still = reducedMotion.matches;
  if (!still) clock += dt;
  if (travelFlight) stepTravel(dt); else if (flight.mode === 'dash' && dash) stepDash(dt); else fly(dt, still);
  const f = flight, rush = clamp((f.speed - CRUISE) / (TOP - CRUISE), 0, 1);

  lookIdle += dt;
  if (focus && (clock > focus.until || drag)) focus = null;
  if (focus) {
    const want = wrap(Math.atan2(focus.x - f.pos.x, -(focus.z - f.pos.z)) - f.heading);
    lookT += (clamp(want, -1.2, 1.2) - lookT) * Math.min(1, dt * 2); lookIdle = 0;
  } else if (lookIdle > 7 && !drag) lookT += (-.2 - lookT) * Math.min(1, dt * .5);
  const ease = still ? 1 : 1 - Math.exp(-dt / (drag?.active ? .05 : .22));
  look += (lookT - look) * ease; pitch += (pitchT - pitch) * ease;
  U.uTime.value = still ? 20 : clock;
  landmarks.update(clock); sights.update(clock);
  boats.update(clock);

  const aspect = width / height;
  let fov = baseFov + rush * .3;
  if (shot) {
    // A slow cinematic drift around the landmark.
    shotT += dt;
    fov = shot.fov * deg;
    const a = Math.sin(shotT * .05) * .06, o = v3.subVectors(shot.eye, shot.at);
    camera.position.set(shot.at.x + o.x * Math.cos(a) - o.z * Math.sin(a), shot.eye.y + Math.sin(shotT * .2) * 1.5, shot.at.z + o.x * Math.sin(a) + o.z * Math.cos(a));
    camera.up.set(0, 1, 0); camera.lookAt(shot.at);
  } else {
    camera.position.copy(f.pos);
    camera.rotation.set(pitch + (still ? 0 : Math.sin(clock * .23) * .003), -(f.heading + look), -f.rate * .06);
  }
  hfov = 2 * Math.atan(Math.tan(fov / 2) * aspect);
  for (const cam of [camera, deckCam]) { cam.fov = fov / deg; cam.aspect = aspect; cam.updateProjectionMatrix(); }
  lights.uniforms.uPx.value = height * pr / (2 * Math.tan(fov / 2));
  camera.updateMatrixWorld();
  deckCam.quaternion.copy(camera.quaternion);
  rig.quaternion.copy(camera.quaternion);
  keyLight.position.copy(U.uLight.value);
  fill.position.set(.4, .6, .7).applyQuaternion(camera.quaternion);

  // The aircraft hovers, leans into turns, and noses forward under boost.
  const bob = still ? 0 : Math.sin(clock * 1.15) * .04, sway = still ? 0 : Math.sin(clock * .7) * .025;
  const pull = Math.tan(fov / 2) / Math.tan(baseFov / 2);
  craft.scale.setScalar(craftScale * (1 - rush * .12));
  craft.position.copy(craftBase).add(v3.set(sway - f.rate * .5, bob - rush * .1, -rush * 1.6));
  craft.position.x *= pull; craft.position.y *= pull;
  craft.rotation.set(-.03 - rush * .1 + (still ? 0 : Math.sin(clock * .9) * .01), .12 + look - f.rate * .3, sway * .5 - f.rate * .75);
  pilot.update(dt, still ? 0 : clock, rig.quaternion, rush, clamp(-look * .8 - .1, -.9, .9));
  const yawNow = f.heading + look, dYaw = lastYaw === null ? 0 : wrap(yawNow - lastYaw); lastYaw = yawNow;
  craftFx(dt, still ? 0 : clock, still ? 0 : rush, dYaw, f.rate, trailReset || !!shot || Math.abs(dYaw) > .4); trailReset = false;
  glows.forEach((g, i) => g.scale.setScalar(g.userData.s * (i < 2 ? 1 + rush * 2.2 : 1) * (still ? 1 : .92 + .1 * Math.sin(clock * 9 + i * 2))));

  if (!LOW) renderReflection();
  const lag = sights.lagoon;
  if (shot?.mirror) renderReflection(lag.level, mirrorRT, lag.uniforms, lag.mesh); else lag.uniforms.uHasRefl.value = 0;
  renderer.setRenderTarget(sceneRT);
  renderer.clear();
  renderer.render(world, camera);
  if (!shot) { renderer.clearDepth(); renderer.render(deck, deckCam); }
  let src = sceneRT;
  mips.forEach((m, i) => {
    downMat.uniforms.t.value = src.texture; downMat.uniforms.px.value.set(1 / src.width, 1 / src.height);
    downMat.uniforms.thr.value = i ? 0 : bloomThreshold; pass(downMat, m); src = m;
  });
  outMat.uniforms.rush.value = still || shot ? 0 : rush;
  outMat.uniforms.grain.value = still ? 0 : grainR() * 100;
  pass(outMat, null);

  // Keep the HTML hotspot over the pilot.
  if (!shot) {
    pilot.anchor.getWorldPosition(v3); v3.project(deckCam);
    const px = (v3.x * .5 + .5) * width, py = (-v3.y * .5 + .5) * height;
    const reach = Math.max(40, craft.scale.x * .62 * height / (2 * Math.tan(fov / 2) * -craft.position.z));
    pilotEl.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0)`;
    pilotEl.style.setProperty('--reach', reach.toFixed(0) + 'px');
    pilotHit.style.width = (reach * 2).toFixed(0) + 'px'; pilotHit.style.height = (reach * 2.4).toFixed(0) + 'px';
  }
  put(hud.heading, String(Math.round(((f.heading / deg) % 360 + 360) % 360) % 360).padStart(3, '0'));
  put(hud.speed, String(Math.min(9999, Math.round(f.speed * 3.6))).padStart(3, '0'));
  put(hud.alt, String(Math.round(f.pos.y)));
  put(hud.mode, f.mode === 'manual' ? 'MANUAL' : f.mode === 'dash' ? 'BOOST' : 'AUTOPILOT');
  if (!live && skySettled) { live = true; stage.classList.add('is-live'); document.documentElement.dataset.sceneReady = 'true'; document.dispatchEvent(new Event('scene:ready')); }
}

/* ---------- input ---------- */
let suppressClick = 0;
function turnLook(d) { lookT = clamp(lookT + d, -1.3, 1.3); lookIdle = 0; stage.classList.add('has-moved'); }
stage.addEventListener('wheel', ev => {
  if (ev.ctrlKey || ev.metaKey || dialog.open || shot) return;
  ev.preventDefault();
  const k = ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? height : 1;
  const d = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY;
  turnLook(clamp(d * k, -160, 160) * .0011);
}, { passive: false });
stage.addEventListener('pointerdown', ev => {
  if (!ev.isPrimary || ev.button !== 0 || shot || ev.target.closest('.pilot, .bearings, .pad, .rail, .sitenav, .tagline')) return;
  drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, active: false };
  pilotEl.classList.remove('is-open'); pilotHit.setAttribute('aria-expanded', 'false');
  closePickers();
});
addEventListener('pointermove', ev => {
  if (!drag || ev.pointerId !== drag.id) return;
  const dx = drag.x - ev.clientX, dy = drag.y - ev.clientY;
  if (!drag.active && Math.hypot(dx, dy) < 5) return;
  if (!drag.active) { drag.active = true; stage.setPointerCapture(ev.pointerId); stage.classList.add('is-dragging'); }
  const per = hfov / width;
  turnLook(dx * per);
  pitchT = clamp(pitchT - dy * per * .35, PITCH0 - .1, PITCH0 + .1);
  drag.x = ev.clientX; drag.y = ev.clientY;
});
function endDrag(ev) {
  if (!drag || (ev.pointerId !== undefined && ev.pointerId !== drag.id)) return;
  if (drag.active) suppressClick = performance.now() + 180;
  if (stage.hasPointerCapture(drag.id)) stage.releasePointerCapture(drag.id);
  drag = null; stage.classList.remove('is-dragging');
}
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
addEventListener('blur', ev => { endDrag(ev); keys.clear(); pad.steer = 0; pad.boost = false; });
const FLY_KEYS = new Set(['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'x']);
document.addEventListener('keydown', ev => {
  if (document.documentElement.dataset.arriving === 'true' || document.documentElement.dataset.travel === 'departing' || dialog.open || ev.altKey || ev.ctrlKey || ev.metaKey || ev.target.closest?.('input, textarea')) return;
  const k = ev.key.toLowerCase();
  if (FLY_KEYS.has(k)) { ev.preventDefault(); if (flight.mode !== 'dash' && flight.mode !== 'parked') keys.add(k); }
  else if (k === 't' && !ev.repeat) chooseTime(TIME_KEYS[(TIME_KEYS.indexOf(timePreference) + 1) % TIME_KEYS.length]);
  else if (k === 'p' && !ev.repeat) swapPilot(1);
  else if (k === '=' || k === '+' || k === ']') { ev.preventDefault(); setThrottle(throttle + 6); }
  else if (k === '-' || k === '_' || k === '[') { ev.preventDefault(); setThrottle(throttle - 6); }
  else if (k === 'escape') { pilotEl.classList.remove('is-open'); pilotHit.setAttribute('aria-expanded', 'false'); closePickers(); setWaypoints(false); }
});
document.addEventListener('keyup', ev => keys.delete(ev.key.toLowerCase()));
for (const b of document.querySelectorAll('.pad button')) {
  const set = on => { if (b.dataset.steer) pad.steer = on ? +b.dataset.steer : 0; else pad.boost = on; };
  b.addEventListener('pointerdown', ev => { ev.preventDefault(); b.setPointerCapture(ev.pointerId); set(true); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => set(false));
}
throttleEl.addEventListener('input', () => setThrottle(+throttleEl.value));
setThrottle(throttle);
for (const b of document.querySelectorAll('[data-step]')) {
  // Click steps the speed; holding the button keeps stepping.
  let timer = 0;
  const step = k => setThrottle(throttle + k * +b.dataset.step);
  const stop = () => { clearTimeout(timer); clearInterval(timer); timer = 0; };
  b.addEventListener('pointerdown', ev => { ev.preventDefault(); step(6); timer = setTimeout(() => { timer = setInterval(() => step(3), 90); }, 380); });
  for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, stop);
  b.addEventListener('click', ev => { if (ev.detail === 0) step(6); });   // keyboard
}
// The tagline shows what each role runs on: hover or focus on desktop, a tap on touch screens.
const tagline = $('.tagline');
tagline.addEventListener('click', () => tagline.classList.toggle('is-open'));
const wpList = $('#wp-list'), wpToggle = $('.wp-toggle');
wpList.innerHTML = PLACES.map((p, i) => `<li><button type="button" data-go="${p.id}"><span class="n">${pad2(i + 1)}</span><span class="wp-name">${p.name}</span>${p.principle ? '<span class="dot" title="A principle waits here"></span>' : ''}</button></li>`).join('');
// The list starts folded under the settings; it folds again once a place is picked.
function setWaypoints(open) { wpToggle.setAttribute('aria-expanded', String(open)); wpList.hidden = !open; if (open) closePickers(); }
wpToggle.addEventListener('click', () => setWaypoints(wpList.hidden));
function markSeen(key) { wpList.querySelector(`[data-go="${key}"]`)?.classList.add('is-seen'); }
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-go]');
  if (!b || dialog.contains(b)) return;
  if (wpList.contains(b)) setWaypoints(false);
  go(b.dataset.go);
});
pilotHit.addEventListener('click', () => {
  if (performance.now() < suppressClick) return;
  pilotHit.setAttribute('aria-expanded', String(pilotEl.classList.toggle('is-open')));
});
pilotEl.addEventListener('click', ev => {
  const b = ev.target.closest('[data-open]');
  if (b) openPanel(b.dataset.open);
  if (ev.target.closest('[data-swap]')) swapPilot(1);
});

/* ---------- pickers: time of day and pilot ---------- */
function buildPicker(name, items, onPick) {
  const wrapEl = $(`.pick[data-pick="${name}"]`), btn = wrapEl.querySelector('.pick-btn'), list = wrapEl.querySelector('.pick-list');
  list.innerHTML = items.map(([key, label]) => `<button type="button" role="menuitemradio" data-${name}="${key}" aria-checked="false">${label}</button>`).join('');
  btn.addEventListener('click', () => {
    const open = list.hidden; closePickers();
    list.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if (open) list.querySelector('[aria-checked="true"]')?.focus();
  });
  list.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    onPick(b.dataset[name]); closePickers(); btn.focus();
  });
}
function closePickers() {
  for (const l of document.querySelectorAll('.pick-list')) l.hidden = true;
  for (const b of document.querySelectorAll('.pick-btn')) b.setAttribute('aria-expanded', 'false');
}
document.addEventListener('pointerdown', ev => { if (!ev.target.closest('.hangar')) closePickers(); if (!ev.target.closest('.waypoints')) setWaypoints(false); });
buildPicker('time', TIME_KEYS.map(k => [k, LABELS[k]]), chooseTime);
buildPicker('pilot', PILOTS.map(p => [p.id, p.name]), id => { const i = PILOTS.findIndex(p => p.id === id); if (i !== pilotIndex) swapPilot(i - pilotIndex); });

const swapBtn = $('[data-swap]');
let pilotIndex = Math.max(0, PILOTS.findIndex(p => p.id === store.get('bayline-pilot')));
function setPilotState(state) {
  stage.dataset.pilot = state;
  const name = state === 'loading' ? 'Loading…' : PILOTS[pilotIndex]?.name ?? 'Yours';
  if (swapBtn) swapBtn.querySelector('span').textContent = state === 'loading' ? 'Loading…' : `Pilot: ${name}`;
  $('#pilot-name').textContent = name;
  for (const b of document.querySelectorAll('.pick-list [data-pilot]')) b.setAttribute('aria-checked', String(b.dataset.pilot === PILOTS[pilotIndex]?.id));
}
function swapPilot(step) {
  pilotIndex = ((pilotIndex < 0 ? 0 : pilotIndex) + step + PILOTS.length) % PILOTS.length;
  store.set('bayline-pilot', PILOTS[pilotIndex].id);
  pilot.load(PILOTS[pilotIndex].url, setPilotState);
}
// Drop any .vrm file on the page to fly with your own character.
addEventListener('dragover', ev => { if ([...ev.dataTransfer.items].some(i => i.kind === 'file')) ev.preventDefault(); });
addEventListener('drop', ev => {
  const file = [...ev.dataTransfer.files].find(f => /\.(vrm|glb)$/i.test(f.name));
  if (!file) return;
  ev.preventDefault();
  const url = URL.createObjectURL(file);
  pilotIndex = -1;
  pilot.load(url, s => { setPilotState(s); if (s !== 'loading') URL.revokeObjectURL(url); });
});

/* ---------- panels ---------- */
const LINKEDIN = 'https://www.linkedin.com/in/apoorva-karnik-a1830738/', GITHUB = 'https://github.com/Apoorva87', PX500 = 'https://500px.com/p/apoorvakarnik1?view=photos';
// Writing, dashboards and projects live on the same site as this page.
const SITE = 'https://apoorvakarnik.top', EMAIL = 'mailto:apoorvakarnik@gmail.com';
const links = `<nav class="profile-links" aria-label="Personal links"><a href="${SITE}/blog">Writing</a><a href="${SITE}/dashboards">Dashboards</a><a href="${SITE}/projects">Projects</a><a href="${LINKEDIN}" target="_blank" rel="noopener">LinkedIn</a><a href="${GITHUB}" target="_blank" rel="noopener">GitHub</a><a href="${PX500}" target="_blank" rel="noopener">500px</a></nav>`;
const CARDS = {
  linkedin: `<article class="sheet card"><p class="byline">Downtown · LinkedIn</p><h2 id="panel-title">Let’s <em>connect.</em></h2>
    <p>Builder, maker, tinkerer: twelve-plus years of CPU performance modelling, silicon validation and hardware–software co-design.</p>
    <div class="actions"><a class="cta" href="${LINKEDIN}" target="_blank" rel="noopener">Open LinkedIn <span aria-hidden="true">↗</span></a><button type="button" data-open="resume">Read my résumé</button></div></article>`,
  github: `<article class="sheet card"><p class="byline">Bay Bridge · GitHub</p><h2 id="panel-title">Things I take <em>apart.</em></h2>
    <p>I enjoy reverse engineering things to see how they work. The code from those experiments lives here.</p>
    <div class="actions"><a class="cta" href="${GITHUB}" target="_blank" rel="noopener">Open GitHub <span aria-hidden="true">↗</span></a><button type="button" data-open="about">About me</button></div></article>`
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Display titles end on a gold italic phrase: what follows the last comma, or else the last word.
function accent(t) {
  const c = t.lastIndexOf(', '), k = c > 0 ? c + 2 : t.lastIndexOf(' ') + 1;
  return esc(t.slice(0, k)) + '<em>' + esc(t.slice(k)) + '</em>';
}
function placeCard(p) {
  const next = PLACES[(PLACES.indexOf(p) + 1) % PLACES.length], pr = p.principle;
  return '<article class="quote">'
    + `<p class="byline">${p.name}${pr ? ` · Principle ${pad2(pr.n)}` : ''}</p>`
    + (pr ? `<h2 id="panel-title"${pr.title.length > 26 ? ' class="is-long"' : ''}>${accent(pr.title)}</h2><p class="line">${esc(pr.line)}</p>${pr.credit ? `<p class="credit">${esc(pr.credit)}</p>` : ''}`
      : `<h2 id="panel-title">${accent(p.name)}</h2><p class="line">${esc(p.note ?? '')}</p>`)
    + `<div class="actions"><button type="button" data-hop="${next.id}">Next: ${next.name} <span aria-hidden="true">→</span></button></div></article>`;
}
function openPanel(kind, destination = false) {
  const resume = kind === 'resume' && typeof resumeScroll === 'string', place = GO[kind]?.data;
  keys.clear();
  dialog.classList.toggle('is-wide', resume);
  dialog.classList.toggle('is-card', !resume && !!CARDS[kind]);
  dialog.classList.toggle('is-quote', !!place);
  dialog.classList.toggle('is-destination', destination || !!shot);
  content.innerHTML = place ? placeCard(place) : resume ? resumeScroll : CARDS[kind] ??
    ('<article class="sheet"><p class="byline">Pilot’s log · Bayline</p><h2 id="panel-title">Hi, I’m <em>Apoorva.</em></h2>'
      + '<p class="motto">builder. maker. tinkerer.</p>'
      + '<p>I work at the intersection of hardware and software, co-designing systems where the two meet for the best performance. When I’m not doing that, you’ll probably find me reverse engineering something, just for fun.</p>'
      + '<p>I’m also a keen photographer who loves chasing light like this dusk over the bay, and my favourite shots are on <a href="' + PX500 + '" target="_blank" rel="noopener">500px</a>.</p>'
      + '<p>Thanks for flying by. Take the waypoint tour, or <a href="' + EMAIL + '">say hello</a>.</p>'
      + '<p class="aside">Ideas and words are mine — the renderings are all my bots’ doing!</p>'
      + '<div class="actions"><button type="button" data-open="resume">Read my résumé</button></div>' + links
      + '<p class="credits">Pilot characters are VRoid sample avatars by pixiv. Drop any .vrm file on the page to fly your own.</p></article>');
  if (resume && location.hash !== '#resume') history.replaceState(null, '', '#resume');
  pilotEl.classList.remove('is-open'); pilotHit.setAttribute('aria-expanded', 'false');
  if (!dialog.open) dialog.showModal();
  content.scrollTop = 0;
  content.querySelector('.scroll-text')?.scrollTo(0, 0);
  $('.dismiss').focus({ preventScroll: true });
}
function closePanel() {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  dialog.close();
}
dialog.addEventListener('close', () => { if (shot) exitView(); });
dialog.addEventListener('cancel', ev => { ev.preventDefault(); closePanel(); });
$('.dismiss').addEventListener('click', closePanel);
dialog.addEventListener('click', ev => {
  if (ev.target === dialog) {
    const b = dialog.getBoundingClientRect();
    if (ev.clientX < b.left || ev.clientX > b.right || ev.clientY < b.top || ev.clientY > b.bottom) closePanel();
  }
  const b = ev.target.closest('[data-open]');
  if (b) openPanel(b.dataset.open, !!shot);
  const h = ev.target.closest('[data-hop]');
  if (h) hop(h.dataset.hop);
});
addEventListener('hashchange', () => { if (location.hash === '#resume') openPanel('resume'); else if (location.hash === '#about') openPanel('about'); });

canvas.addEventListener('webglcontextlost', ev => ev.preventDefault());
// ?debug exposes a camera hook for checking landmarks.
if (new URLSearchParams(location.search).has('debug')) window.__bay = { shot: (e, a, fov = 34, mirror = false) => { shot = e ? { eye: new V3(...e), at: new V3(...a), fov, mirror } : null; shotT = 0; }, feature: (...a) => boats.feature(...a), flight, world, camera };
// Let the page paint its title first, then build the city.
requestAnimationFrame(() => setTimeout(() => {
  try { build(); } catch (err) {
    // If the scene can't be built, drop the loader and show the plain links instead.
    console.error(err);
    stage.classList.add('is-failed'); $('.fallback').hidden = false; pilotEl.hidden = true;
    document.documentElement.dataset.sceneReady = 'true'; document.dispatchEvent(new Event('scene:ready'));
    return;
  }
  setPilotState('loading');
  pilot.load(PILOTS[pilotIndex].url, setPilotState);
  if (startHash === '#resume') openPanel('resume'); else if (startHash === '#about') openPanel('about');
  requestAnimationFrame(frame);
}, 30));
