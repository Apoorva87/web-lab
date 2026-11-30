import test from 'node:test';
import assert from 'node:assert/strict';
import { frameFor, markersFor } from '../scene.mjs';

test('photo covers portrait, desktop, and short landscape viewports', () => {
  for (const [width, height] of [[1440, 900], [390, 844], [667, 375], [2560, 1080], [320, 568]]) {
    const frame = frameFor(width, height);
    assert.ok(frame.left <= 0 && frame.top <= 0);
    assert.ok(frame.left + frame.width >= width);
    assert.ok(frame.top + frame.height >= height);
  }
});
test('all four destinations stay visible without scrolling, including landscape phones', () => {
  for (const [width, height] of [[1440, 900], [390, 844], [667, 375], [2560, 1080], [320, 568]]) {
    const markers = markersFor(width, height);
    assert.equal(markers.length, 4);
    const boxes = markers.map(marker => {
      const compact = width < 900 || height < 560;
      const w = compact ? 138 : 195;
      const h = height < 560 ? 54 : compact ? 87 : 140;
      return { x: marker.left - w / 2, y: marker.top - 12, w, h };
    });
    boxes.forEach((box, i) => {
      assert.ok(box.x >= 0 && box.x + box.w <= width);
      assert.ok(box.y >= 70 && box.y + box.h <= height - 60);
      boxes.slice(i + 1).forEach(other => assert.ok(box.x + box.w <= other.x || other.x + other.w <= box.x || box.y + box.h <= other.y || other.y + other.h <= box.y, `Overlapping labels in ${width} × ${height}`));
    });
  }
});

test('portrait crop keeps the foreground road visible for scroll-driven traffic', () => {
  const frame=frameFor(390,844),scale=frame.width/1672;
  const roadX=frame.left+1535*scale;
  assert.ok(roadX>0&&roadX<390);
});
