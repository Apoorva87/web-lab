(() => {
  const light = globalThis.SceneLighting;
  const root = document.documentElement;
  let storage, session;
  try { storage = localStorage; session = sessionStorage; } catch { /* Optional storage. */ }
  // Consuming the token here prevents reloads and Back from replaying arrival.
  const arrival = light.readArrival(session, root.dataset.scene);
  const preference = arrival?.preference ?? light.readPreference(storage);
  root.dataset.light = arrival?.phase ?? light.resolveLight(preference);
  globalThis.SceneArrival = arrival;
  root.dataset.arriving = String(!!arrival);
  if (arrival) {
    // A failed module/asset must never leave a permanent full-screen cover.
    setTimeout(() => {
      if (root.dataset.arriving !== 'true') return;
      globalThis.SceneArrivalExpired = true;
      root.dataset.arriving = 'false';
      document.dispatchEvent(new Event('scene:arrival-expired'));
    }, 8000);
  }
})();
