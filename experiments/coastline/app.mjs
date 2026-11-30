import { PHASES, resolvePhase } from './lighting.mjs';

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
let preference = storage.get('coastline-light') || 'auto';
if (!['auto', ...PHASES].includes(preference)) preference = 'auto';
let paused = storage.get('coastline-paused') === 'true';
const clockFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const titleCase = text => text[0].toUpperCase() + text.slice(1);

function updateLight(announce = false) {
  const now = new Date();
  const phase = resolvePhase(preference, now);
  root.dataset.light = phase;
  label.textContent = `${titleCase(phase)}${preference === 'auto' ? ' · Auto' : ''}`;
  document.querySelector('#pacific-clock').textContent = `${clockFormat.format(now)} on the coast`;
  if (announce) status.textContent = `${titleCase(phase)} lighting${preference === 'auto' ? ', following Pacific time' : ', manual preview'}.`;
}
for (const input of document.querySelectorAll('input[name="light"]')) {
  input.checked = input.value === preference;
  input.addEventListener('change', () => {
    preference = input.value;
    storage.set('coastline-light', preference);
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
updateLight();
updateMotion();
setInterval(() => { if (!document.hidden) updateLight(); }, 60_000);
