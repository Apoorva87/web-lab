import test from 'node:test';
import assert from 'node:assert/strict';
import { phaseAt, pacificHour, resolvePhase } from '../lighting.mjs';

test('daily light changes at the documented boundaries', () => {
  for (const [hour, phase] of [[0,'night'],[5.99,'night'],[6,'dawn'],[8,'day'],[16.99,'golden'],[17,'dusk'],[20,'night'],[23.99,'night']]) {
    assert.equal(phaseAt(hour), phase);
  }
});
test('automatic light uses Pacific time in both winter and summer', () => {
  assert.equal(pacificHour(new Date('2026-11-30T15:30:00Z')), 7.5);
  assert.equal(pacificHour(new Date('2026-07-01T14:30:00Z')), 7.5);
  assert.equal(resolvePhase('auto', new Date('2026-11-30T15:30:00Z')), 'dawn');
});
test('manual phase overrides the clock; unknown preferences fall back to auto', () => {
  const date = new Date('2026-11-30T20:00:00Z');
  assert.equal(resolvePhase('dusk', date), 'dusk');
  assert.equal(resolvePhase('<invalid>', date), 'day');
});
