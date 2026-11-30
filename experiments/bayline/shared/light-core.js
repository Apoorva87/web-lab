// Also loaded synchronously in <head>: the first painted frame has the right light.
globalThis.SceneLighting = (() => {
  const PHASES = ['dawn', 'day', 'golden', 'dusk', 'blue', 'night'];
  const LABELS = { auto: 'Automatic · California time', dawn: 'Dawn', day: 'Daylight', golden: 'Golden hour', dusk: 'Dusk', blue: 'Blue hour', night: 'Night' };
  const LIGHT_KEY = 'ak-scene-light-v1';
  const HANDOFF_KEY = 'ak-scene-journey-v1';
  const validPreference = value => value === 'auto' || PHASES.includes(value);
  function pacificHour(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
    return Number(parts.find(p => p.type === 'hour').value) + Number(parts.find(p => p.type === 'minute').value) / 60;
  }
  function phaseAt(hour) {
    if (hour >= 6 && hour < 8) return 'dawn';
    if (hour >= 8 && hour < 16) return 'day';
    if (hour >= 16 && hour < 17) return 'golden';
    if (hour >= 17 && hour < 19) return 'dusk';
    if (hour >= 19 && hour < 20) return 'blue';
    return 'night';
  }
  function resolveLight(preference, date = new Date()) { return PHASES.includes(preference) ? preference : phaseAt(pacificHour(date)); }
  function readPreference(storage) {
    try { const current = storage.getItem(LIGHT_KEY); const value = current ?? storage.getItem('coastline-light'); return validPreference(value) ? value : 'auto'; } catch { return 'auto'; }
  }
  function captureLight(preference, renderedPhase) {
    return Object.freeze({ preference: validPreference(preference) ? preference : 'auto', phase: PHASES.includes(renderedPhase) ? renderedPhase : resolveLight(preference) });
  }
  function readArrival(storage, destination, now = Date.now()) {
    try {
      const raw = storage.getItem(HANDOFF_KEY);
      storage.removeItem(HANDOFF_KEY);
      const value = JSON.parse(raw);
      if (!value || value.version !== 1 || value.destination !== destination || !['bayline','coastline'].includes(destination) || !Number.isFinite(value.at) || now - value.at < 0 || now - value.at > 30_000 || !validPreference(value.preference) || !PHASES.includes(value.phase)) return null;
      return captureLight(value.preference, value.phase);
    } catch { return null; }
  }
  return Object.freeze({ PHASES, LABELS, LIGHT_KEY, HANDOFF_KEY, validPreference, pacificHour, phaseAt, resolveLight, readPreference, captureLight, readArrival });
})();
