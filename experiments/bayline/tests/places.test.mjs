// Checks the waypoint data that gets edited by hand (src/places.js): each place is complete,
// the principles are numbered 1..N without gaps, and every postcard camera sits above the
// ground with a clear line of sight. (An earlier Palace of Fine Arts camera ended up inside
// a hill; this catches that before it reaches the page.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLACES } from '../src/places.js';
import { terrain } from '../src/geo.js';

const vec3 = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

test('every place is complete and has a unique id', () => {
  const ids = new Set();
  for (const p of PLACES) {
    assert.match(p.id, /^[a-z0-9-]+$/, `bad id: ${p.id}`);
    assert.ok(!ids.has(p.id), `duplicate id: ${p.id}`);
    ids.add(p.id);
    assert.ok(p.name?.trim(), `${p.id} needs a name`);
    assert.ok(vec3(p.focus) && vec3(p.shot?.eye) && vec3(p.shot?.at), `${p.id} needs focus, shot.eye and shot.at`);
    assert.ok(p.shot.fov >= 20 && p.shot.fov <= 60, `${p.id}: fov should be 20–60 degrees`);
    assert.ok(p.principle || p.note, `${p.id} needs a principle or a note`);
    if (p.principle) assert.ok(p.principle.title?.trim() && p.principle.line?.trim(), `${p.id}: principle needs a title and a line`);
  }
});

test('principles are numbered 1..N without gaps', () => {
  const n = PLACES.filter(p => p.principle).map(p => p.principle.n).sort((a, b) => a - b);
  assert.deepEqual(n, n.map((_, i) => i + 1));
});

test('every postcard camera is above ground with a clear view of its subject', () => {
  for (const { id, shot: { eye, at } } of PLACES) {
    assert.ok(eye[1] > terrain(eye[0], eye[2]) + 4, `${id}: the camera is in the ground`);
    for (let k = 1; k <= 7; k++) {
      const t = k / 10, x = eye[0] + (at[0] - eye[0]) * t, y = eye[1] + (at[1] - eye[1]) * t, z = eye[2] + (at[2] - eye[2]) * t;
      assert.ok(terrain(x, z) < y, `${id}: a hill blocks the view ${k * 10}% of the way to the subject`);
    }
  }
});
