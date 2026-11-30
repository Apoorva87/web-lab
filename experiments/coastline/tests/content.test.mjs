import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../content.mjs';
import { PLACES } from '../scene.mjs';

test('every scenic place has content and safe, distinct public destinations', () => {
  for (const stop of PLACES) {
    const content = CONTENT[stop.id];
    assert.ok(content?.items.length, `Missing content for ${stop.id}`);
    const urls = [...content.items.map(item => item[3]), content.all[1]];
    assert.equal(new Set(urls).size, urls.length);
    for (const url of urls) {
      const parsed = new URL(url);
      assert.equal(parsed.protocol, 'https:');
      assert.equal(parsed.username + parsed.password, '');
      assert.ok(['apoorvakarnik.top', 'search.apoorvakarnik.top', 'grocery.apoorvakarnik.top', 'github.com', 'apoorva87.github.io'].includes(parsed.hostname));
    }
  }
});

test('every dashboard, gallery, and project tile has a local preview asset', async () => {
  const { PREVIEWS } = await import('../content.mjs');
  const { stat } = await import('node:fs/promises');
  for (const kind of ['dashboards', 'gallery', 'projects']) {
    for (const item of CONTENT[kind].items) {
      const asset = PREVIEWS[item[3]];
      assert.match(asset, /^[a-z-]+\.(jpg|svg)$/);
      const info = await stat(new URL(`../assets/previews/${asset}`, import.meta.url));
      assert.ok(info.size > 100);
    }
  }
});
