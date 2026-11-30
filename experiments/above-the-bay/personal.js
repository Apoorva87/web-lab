import { content } from './content.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const angleDistance = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const CHARACTER = { yaw: -.55, pitch: -.32 };

export function mountPersonal() {
  const canvas = document.querySelector('#world');
  const abort = new AbortController();
  const on = (element, event, handler, options = {}) => element?.addEventListener(event, handler, { ...options, signal: abort.signal });
  const root = document.createElement('div');
  root.id = 'personal-layer';
  root.setAttribute('aria-label', 'About Apoorva and thoughts around the bay');
  document.body.append(root);
  const create = (tag, className, text, parent = root) => {
    const element = document.createElement(tag);
    element.className = className;
    if (text) element.textContent = text;
    parent.append(element);
    return element;
  };
  const about = create('button', 'personal-about', 'About Apoorva');
  about.type = 'button';
  about.setAttribute('aria-controls', 'personal-card');
  about.setAttribute('aria-expanded', 'false');
  const hint = create('span', 'personal-character-hint', 'About Apoorva');
  hint.hidden = true;
  hint.setAttribute('aria-hidden', 'true');
  const markers = content.thoughts.map(thought => {
    const button = create('button', 'personal-marker');
    button.type = 'button';
    button.setAttribute('aria-label', `${thought.title}: read a thought`);
    button.setAttribute('aria-controls', 'personal-card');
    button.setAttribute('aria-expanded', 'false');
    create('span', 'personal-marker-dot', '', button).setAttribute('aria-hidden', 'true');
    create('span', 'personal-marker-label', thought.label, button);
    button.hidden = true;
    return { ...thought, button };
  });
  const card = create('section', 'personal-card');
  card.id = 'personal-card';
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'false');
  card.setAttribute('aria-labelledby', 'personal-card-title');
  const status = create('span', 'personal-sr-only');
  status.setAttribute('role', 'status');
  let state = { yaw: 0, pitch: 0, fov: 54, width: innerWidth, height: innerHeight, hidden: false, dragging: false };
  let active = null, opener = null, closeTimer, press = null, characterPoint = null, hitRect = null, restoringFocus = false;

  function project(point) {
    const x = Math.sin(point.yaw) * Math.cos(point.pitch), y = Math.sin(point.pitch), z = -Math.cos(point.yaw) * Math.cos(point.pitch);
    const cy = Math.cos(state.yaw), sy = Math.sin(state.yaw), cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
    const rx = x * cy + z * sy, rz = -x * sy + z * cy;
    const ry = y * cp + rz * sp, depth = -(-y * sp + rz * cp);
    const tf = Math.tan(state.fov * Math.PI / 360);
    return { x: (rx / depth / tf / (state.width / state.height) + 1) * state.width / 2, y: (1 - ry / depth / tf) * state.height / 2, front: depth > 0 };
  }
  function cancelClose() { clearTimeout(closeTimer); }
  function close(restoreFocus = false) {
    cancelClose();
    card.hidden = true;
    active = null;
    about.setAttribute('aria-expanded', 'false');
    markers.forEach(marker => marker.button.setAttribute('aria-expanded', 'false'));
    if (restoreFocus && opener?.isConnected && !opener.hidden) { restoringFocus = true; opener.focus({ preventScroll: true }); restoringFocus = false; }
  }
  function scheduleClose() {
    cancelClose();
    closeTimer = setTimeout(() => {
      if (!card.matches(':hover') && !card.contains(document.activeElement) && !opener?.matches(':hover') && document.activeElement !== opener) close();
    }, 250);
  }
  function positionCard() {
    if (!active) return;
    const narrow = state.width < 650;
    let anchor = active === 'about' ? characterPoint : project(active);
    if (!anchor?.front) anchor = { x: 40, y: state.height / 2 };
    const margin = narrow ? 16 : 28;
    const w = card.offsetWidth, h = card.offsetHeight;
    const x = narrow ? (state.width - w) / 2 : clamp(anchor.x + 28, margin, state.width - w - margin);
    const y = narrow ? clamp(anchor.y - h / 2, 88, state.height - h - 104) : clamp(anchor.y - h / 2, 105, state.height - h - 100);
    card.style.left = `${x}px`;
    card.style.top = `${Math.max(16, y)}px`;
  }
  function open(which, trigger, focus = false) {
    if (state.hidden) return;
    cancelClose();
    close();
    active = which;
    opener = trigger || about;
    opener.setAttribute('aria-expanded', 'true');
    card.replaceChildren();
    card.classList.toggle('personal-profile', which === 'about');
    const dismiss = create('button', 'personal-dismiss', '×', card);
    dismiss.type = 'button';
    dismiss.setAttribute('aria-label', 'Close card');
    on(dismiss, 'click', () => close(true));
    create('p', 'personal-eyebrow', which === 'about' ? 'THE PERSON BEHIND THE VIEW' : 'A THOUGHT ALONG THE WAY', card);
    const heading = create('h2', 'personal-card-title', which === 'about' ? content.profileHeading : which.title, card);
    heading.id = 'personal-card-title';
    if (which === 'about') {
      content.profile.forEach(text => create('p', 'personal-bio', text, card));
      const links = create('div', 'personal-links', '', card);
      for (const link of content.links) {
        const a = create('a', '', link.label, links);
        a.href = link.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.setAttribute('aria-label', `${link.label} — opens in a new tab`);
      }
    } else {
      create('blockquote', 'personal-quote', which.quote, card);
      create('p', 'personal-byline', 'Apoorva · Notes to myself', card);
      const share = create('button', 'personal-share', 'Share this thought', card);
      share.type = 'button';
      on(share, 'click', async () => {
        const text = `${which.quote}\n— Apoorva Karnik`;
        try {
          if (navigator.share) await navigator.share({ title: which.title, text });
          else if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            share.textContent = 'Copied to clipboard';
            status.textContent = 'Thought copied to clipboard.';
          } else {
            share.textContent = 'Select the thought to copy';
            status.textContent = 'Select the text of the thought and copy it.';
          }
        } catch (error) {
          if (error.name !== 'AbortError') { share.textContent = 'Select the thought to copy'; status.textContent = 'Sharing was unavailable. You can select and copy the thought.'; }
        }
      });
    }
    card.hidden = false;
    hint.hidden = true;
    positionCard();
    if (focus) dismiss.focus({ preventScroll: true });
  }
  on(about, 'click', () => active === 'about' ? close(true) : open('about', about, true));
  for (const marker of markers) {
    on(marker.button, 'pointerenter', e => { if (e.pointerType === 'mouse' && !state.dragging) open(marker, marker.button); });
    on(marker.button, 'pointerleave', scheduleClose);
    on(marker.button, 'focus', () => { if (!restoringFocus && active !== marker) open(marker, marker.button); });
    on(marker.button, 'blur', scheduleClose);
    // Hover/focus may already have opened it; clicking keeps the card available.
    on(marker.button, 'click', () => { if (active !== marker) open(marker, marker.button); cancelClose(); });
  }
  on(card, 'pointerenter', cancelClose);
  on(card, 'pointerleave', () => { if (active !== 'about') scheduleClose(); });
  on(card, 'focusin', cancelClose);
  on(card, 'focusout', () => { if (active !== 'about') scheduleClose(); });
  on(root, 'keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
  on(document, 'keydown', e => {
    if (e.key === 'Escape' && active) { e.preventDefault(); close(true); }
  });
  on(document, 'pointerdown', e => {
    if (active && !card.contains(e.target) && !root.contains(e.target)) close();
  });
  const inCharacter = e => hitRect && e.clientX >= hitRect.left && e.clientX <= hitRect.right && e.clientY >= hitRect.top && e.clientY <= hitRect.bottom;
  on(canvas, 'pointermove', e => {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 7) press.moved = true;
    const show = e.pointerType === 'mouse' && !state.hidden && !state.dragging && !active && inCharacter(e);
    hint.hidden = !show;
    canvas.classList.toggle('personal-character-hover', !!show);
  });
  on(canvas, 'pointerleave', () => { hint.hidden = true; canvas.classList.remove('personal-character-hover'); });
  // Listening on the canvas keeps the complete character area draggable.
  on(canvas, 'pointerdown', e => {
    if (press) { press.moved = true; return; }
    if (!state.hidden && inCharacter(e)) press = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  });
  on(canvas, 'pointerup', e => {
    if (press?.id !== e.pointerId) return;
    const clicked = !press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 7 && inCharacter(e);
    press = null;
    if (clicked) open('about', about, true);
  });
  on(canvas, 'pointercancel', () => { press = null; });
  function update(next) {
    const wasDragging = state.dragging;
    state = { ...state, ...next };
    root.hidden = state.hidden;
    if (state.hidden || (state.dragging && !wasDragging)) { close(); hint.hidden = true; canvas?.classList.remove('personal-character-hover'); }
    if (state.hidden) return;
    characterPoint = project(CHARACTER);
    const corners = [project({ yaw: -.69, pitch: -.15 }), project({ yaw: -.43, pitch: -.48 })];
    hitRect = characterPoint.front && corners.every(p => p.front) && angleDistance(state.yaw, CHARACTER.yaw) < 1.1 ? {
      left: Math.min(corners[0].x, corners[1].x), right: Math.max(corners[0].x, corners[1].x), top: Math.min(corners[0].y, corners[1].y), bottom: Math.max(corners[0].y, corners[1].y)
    } : null;
    hint.style.left = `${clamp(characterPoint.x, 90, state.width - 90)}px`;
    hint.style.top = `${clamp((hitRect?.top || characterPoint.y) - 16, 100, state.height - 150)}px`;
    if (!hitRect) hint.hidden = true;
    // One nearby thought at a time keeps the view quiet.
    const nearest = markers.reduce((best, marker) => angleDistance(marker.yaw, state.yaw) < angleDistance(best.yaw, state.yaw) ? marker : best);
    for (const marker of markers) {
      const point = project(marker);
      const intro = !document.body.classList.contains('exploring');
      const clearOfTitle = !intro || (state.width < 650 ? point.y > state.height * .53 : point.x < state.width * .56);
      const visible = marker === nearest && !state.dragging && angleDistance(marker.yaw, state.yaw) < .65 && point.front && point.x > 100 && point.x < state.width - 100 && point.y > 125 && point.y < state.height - 185 && clearOfTitle;
      marker.button.hidden = !visible;
      if (visible) { marker.button.style.left = `${point.x}px`; marker.button.style.top = `${point.y}px`; }
      if (active === marker && !visible) close();
    }
    positionCard();
  }
  update(state);
  return { update, close, destroy() { close(); abort.abort(); root.remove(); canvas?.classList.remove('personal-character-hover'); } };
}
