import { HANDOFF_KEY, captureLight } from './scene-lighting.mjs';
export const ROUTES = Object.freeze({ bayline: '../bayline/', coastline: '../coastline/' });
export function createJourney({ storage, navigate, now = Date.now }) {
  let pending = null, committed = false, token = null;
  return {
    start(destination, light) {
      if (!Object.hasOwn(ROUTES,destination) || pending) return false;
      pending = { destination, ...captureLight(light.preference,light.phase) }; return true;
    },
    commit() {
      if (!pending) return false;
      if (committed) return true;
      committed = true;
      token = JSON.stringify({version:1, at:now(), ...pending});
      try { storage.setItem(HANDOFF_KEY,token); } catch { /* Real links work without storage. */ }
      try { navigate(ROUTES[pending.destination]); return true; } catch { return false; }
    },
    reset() {
      try { if (token && storage.getItem(HANDOFF_KEY) === token) storage.removeItem(HANDOFF_KEY); } catch { /* Optional storage. */ }
      pending = null; committed = false; token = null;
    }
  };
}
