import { createJourney, ROUTES } from './journey-state.mjs';
import { captureLight, readPreference } from './scene-lighting.mjs';
export function initJourney(env = globalThis) {
  const doc = env.document, root = doc.documentElement;
  const reduced = env.matchMedia('(prefers-reduced-motion: reduce)');
  let session, storage;
  try { session = env.sessionStorage; storage = env.localStorage; } catch { /* Optional preferences. */ }
  const state = createJourney({ storage: session, navigate: url => env.location.assign(url) });
  const link = doc.querySelector('.scene-route'), main = doc.querySelector('main');
  const cover = doc.querySelector('.travel-cover'), skip = doc.querySelector('.travel-skip'), caption = doc.querySelector('.travel-caption');
  let timer, recovery, departed = false, revealing = false, generation = 0;
  let arriving = !!env.SceneArrival && !env.SceneArrivalExpired;
  const emit = type => doc.dispatchEvent(new env.Event(type));
  function clearTravel() {
    generation++;
    env.clearTimeout(timer); env.clearTimeout(recovery);
    arriving = false; revealing = false;
    delete root.dataset.travel;
    root.dataset.arriving = 'false'; root.removeAttribute('aria-busy');
    main.inert = false;
    cover.getAnimations().forEach(a => a.cancel());
    emit('scene:travel-end');
  }
  function recover() {
    state.reset(); departed = false; clearTravel(); link.focus({preventScroll:true});
  }
  function commit() {
    env.clearTimeout(timer); env.clearTimeout(recovery);
    if (!state.commit()) { recover(); return; }
    recovery = env.setTimeout(recover,8000);
  }
  link.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const destination = link.dataset.destination;
    if (!Object.hasOwn(ROUTES,destination)) return;
    event.preventDefault();
    if (departed || arriving) return;
    const light = captureLight(root.dataset.preference || readPreference(storage),root.dataset.light);
    if (!state.start(destination,light)) return;
    departed = true; generation++;
    root.dataset.travel = 'departing'; root.setAttribute('aria-busy','true');
    caption.textContent = destination === 'coastline' ? 'Following the Pacific · Big Sur' : 'North along the coast · San Francisco';
    skip.href = ROUTES[destination]; skip.textContent = 'Skip flight';
    skip.focus({preventScroll:true}); main.inert = true;
    doc.dispatchEvent(new env.CustomEvent('scene:depart',{detail:{destination,light,duration:2300}}));
    if (reduced.matches) commit(); else timer = env.setTimeout(commit,2300);
  });
  async function finishArrival(immediate = false) {
    if (!arriving) return;
    if (immediate || reduced.matches) { clearTravel(); return; }
    if (revealing) return;
    revealing = true;
    const current = generation;
    try { await cover.animate([{opacity:1},{opacity:0}],{duration:1050,easing:'ease-out',fill:'forwards'}).finished; } catch { /* Skip or Back canceled the reveal. */ }
    if (current === generation && arriving) clearTravel();
  }
  skip.addEventListener('click', event => {
    event.preventDefault();
    if (departed) commit();
    else { finishArrival(true); link.focus({preventScroll:true}); }
  });
  if (arriving) {
    main.inert = true; root.setAttribute('aria-busy','true');
    caption.textContent = root.dataset.scene === 'bayline' ? 'Arriving · San Francisco' : 'Arriving · Big Sur';
    skip.textContent = 'Show page'; skip.href = '#';
    doc.addEventListener('scene:ready',()=>finishArrival(),{once:true});
    if (root.dataset.sceneReady === 'true') finishArrival();
    timer = env.setTimeout(()=>finishArrival(true),7500);
  } else root.dataset.arriving = 'false';
  doc.addEventListener('scene:arrival-expired',()=>finishArrival(true));
  env.addEventListener('pageshow',event=> { if (event.persisted) { state.reset(); departed = false; clearTravel(); } });
  reduced.addEventListener('change',()=> { if (reduced.matches) { if (departed) commit(); else finishArrival(true); } });
}
if (typeof document !== 'undefined') initJourney();
