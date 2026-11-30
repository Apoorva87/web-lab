import { PHASES, LABELS, LIGHT_KEY, readPreference, resolveLight as resolvePhase } from './shared/scene-lighting.mjs';

const root = document.documentElement;
const label = document.querySelector('#light-label');
const picker = document.querySelector('.light-picker');
const motionButton = document.querySelector('.motion-button');
const status = document.querySelector('#scene-status');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* Preferences are optional. */ } }
};
let preference = globalThis.SceneArrival?.preference ?? readPreference({ getItem: key => storage.get(key) });
let arrivalHeld = !!globalThis.SceneArrival && !globalThis.SceneArrivalExpired;
if (!['auto', ...PHASES].includes(preference)) preference = 'auto';
let paused = storage.get('coastline-paused') === 'true';
const clockFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });

function updateLight(announce = false) {
  const now = new Date();
  if (root.dataset.travel === 'departing') return;
  const phase = arrivalHeld ? globalThis.SceneArrival.phase : resolvePhase(preference, now);
  root.dataset.preference = preference;
  root.dataset.light = phase;
  const craft = document.querySelector('.travel-craft');
  const source = `assets/travel/craft-${phase}.png`;
  if (craft.getAttribute('src') !== source) { craft.dataset.ready = 'false'; craft.src = source; craft.decode().then(() => { if (craft.getAttribute('src') === source) craft.dataset.ready = 'true'; }).catch(() => {}); } else craft.decode().then(() => craft.dataset.ready = 'true').catch(() => {});
  label.textContent = `${LABELS[phase]}${preference === 'auto' ? ' · Auto' : ''}`;
  document.querySelector('#pacific-clock').textContent = `${clockFormat.format(now)} on the coast`;
  if (announce) status.textContent = `${LABELS[phase]} lighting${preference === 'auto' ? ', following Pacific time' : ', manual preview'}.`;
}
for (const input of document.querySelectorAll('input[name="light"]')) {
  input.checked = input.value === preference;
  input.addEventListener('change', () => {
    preference = input.value;
    storage.set(LIGHT_KEY, preference);
    arrivalHeld = false;
    updateLight(true);
  });
}
function updateMotion() {
  const reduced = motionPreference.matches;
  root.dataset.motion = paused || reduced ? 'paused' : 'playing';
  motionButton.setAttribute('aria-pressed', String(paused || reduced));
  motionButton.setAttribute('aria-disabled', String(reduced));
  motionButton.querySelector('span').textContent = reduced ? 'Motion reduced' : paused ? 'Resume motion' : 'Pause motion';
  motionButton.querySelector('path').setAttribute('d', paused && !reduced ? 'M6 4l9 6-9 6z' : 'M7 5v10M13 5v10');
}
motionButton.addEventListener('click', () => {
  if (motionPreference.matches) return;
  paused = !paused;
  storage.set('coastline-paused', String(paused));
  updateMotion();
});
motionPreference.addEventListener('change', updateMotion);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && picker.open) {
    picker.open = false;
    picker.querySelector('summary').focus();
  }
});
document.addEventListener('click', event => {
  if (!picker.contains(event.target)) picker.open = false;
});
document.addEventListener('visibilitychange', () => {
  root.dataset.pageHidden = String(document.hidden);
  if (!document.hidden) updateLight();
});
document.addEventListener('scene:travel-end', () => { arrivalHeld = false; updateLight(); });
addEventListener('storage', event => { if (event.key === LIGHT_KEY && !arrivalHeld && root.dataset.travel !== 'departing') { preference = readPreference({getItem:key => storage.get(key)}); document.querySelectorAll('input[name=light]').forEach(input => input.checked = input.value === preference); updateLight(); } });
updateLight();
updateMotion();
const coastImage = document.querySelector('.landscape');
coastImage.decode().catch(() => {}).then(() => requestAnimationFrame(() => (root.dataset.sceneReady = 'true', document.dispatchEvent(new Event('scene:ready')))));
document.addEventListener('scene:depart', () => {
  const craft = document.querySelector('.travel-craft');
  craft.src = `assets/travel/craft-${root.dataset.light}.png`;
});
setInterval(() => { if (!document.hidden) updateLight(); }, 60_000);

// One view, four destinations. Collection scrolling is contained in the dialog.
const { PLACES, frameFor, markersFor } = await import('./scene.mjs');
const { CONTENT, PREVIEWS } = await import('./content.mjs');
const viewport = document.querySelector('.viewport');
const landscape = document.querySelector('.landscape');
const markers = [...document.querySelectorAll('.hotspot')];
const panel = document.querySelector('.glass-panel');
let requestedFrame = 0;
let opener;
function renderScene() {
  requestedFrame = 0;
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  const frame = frameFor(width, height);
  landscape.style.width = `${frame.width}px`;
  landscape.style.height = `${frame.height}px`;
  landscape.style.transform = `translate3d(${frame.left}px,${frame.top}px,0)`;
  markersFor(width, height).forEach((place, index) => {
    markers[index].style.left = `${place.left}px`;
    markers[index].style.top = `${place.top}px`;
  });
}
function scheduleScene() {
  if (!requestedFrame && !document.hidden) requestedFrame = requestAnimationFrame(renderScene);
}
new ResizeObserver(scheduleScene).observe(viewport);
document.addEventListener('visibilitychange', scheduleScene);

function makeLink(url) {
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}
function openPanel(id, button) {
  const content = CONTENT[id];
  if (!content || panel.open) return;
  opener = button;
  picker.open = false;
  panel.dataset.kind = id;
  panel.querySelector('.panel-place').textContent = PLACES.find(stop => stop.id === id).place;
  panel.querySelector('#panel-title').textContent = content.title;
  panel.querySelector('#panel-description').textContent = content.subtitle;
  const tiles = panel.querySelector('.tile-grid');
  tiles.replaceChildren();
  for (const [title, description, category, url] of content.items) {
    const tile = makeLink(url);
    tile.className = 'tile';
    if (PREVIEWS[url]) {
      const image = document.createElement('img');
      image.className = 'tile-preview';
      image.src = `assets/previews/${PREVIEWS[url]}`;
      image.alt = '';
      image.width = 640; image.height = 360;
      image.loading = 'lazy'; image.decoding = 'async';
      tile.append(image);
    }
    for (const [tag, text] of [['small', category], ['h3', title], ['p', description]]) {
      const element = document.createElement(tag); element.textContent = text; tile.append(element);
    }
    const arrow = document.createElement('span');
    arrow.className = 'external'; arrow.textContent = '↗'; arrow.setAttribute('aria-hidden', 'true'); tile.append(arrow);
    tiles.append(tile);
  }
  const all = makeLink(content.all[1]); all.className = 'all-link'; all.textContent = content.all[0];
  panel.querySelector('.all-link').replaceWith(all);
  root.dataset.panelOpen = 'true';
  panel.showModal();
  panel.querySelector('.panel-content').scrollTop = 0;
}
markers.forEach(button => button.addEventListener('click', () => openPanel(button.dataset.place, button)));
panel.querySelector('.close-panel').addEventListener('click', () => panel.close());
panel.addEventListener('click', event => {
  if (event.target !== panel) return;
  const bounds = panel.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) panel.close();
});
panel.addEventListener('close', () => {
  root.dataset.panelOpen = 'false';
  opener?.focus({ preventScroll: true });
  scheduleScene();
});
scheduleScene();
