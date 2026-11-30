import test from 'node:test';
import assert from 'node:assert/strict';
const light = await import('../shared/scene-lighting.mjs').catch(() => ({}));
const store = (entries = {}) => ({ getItem: k => entries[k] ?? null, setItem: (k,v) => entries[k]=v });
test('California schedule has distinct morning, daylight, golden, dusk, blue and night phases', () => {
  assert.equal(typeof light.phaseAt, 'function');
  for (const [hour, phase] of [[0,'night'],[5.99,'night'],[6,'dawn'],[8,'day'],[16,'golden'],[17,'dusk'],[19,'blue'],[20,'night']]) assert.equal(light.phaseAt(hour), phase);
});
test('automatic uses California time in winter, summer, and both DST transitions', () => {
  assert.equal(typeof light.pacificHour, 'function');
  for (const [utc,hour] of [['2026-11-30T15:30Z',7.5],['2026-07-01T14:30Z',7.5],['2026-03-08T09:59Z',1+59/60],['2026-03-08T10:00Z',3],['2026-11-01T08:59Z',1+59/60],['2026-11-01T09:00Z',1]]) assert.equal(light.pacificHour(new Date(utc)),hour);
});
test('startup never treats legacy auto-saved dusk as a manual choice', () => {
  assert.equal(typeof light.readPreference, 'function');
  assert.equal(light.readPreference(store({'bayline-time':'dusk'})), 'auto');
  assert.equal(light.readPreference(store({'ak-scene-light-v1':'blue'})), 'blue');
  assert.equal(light.readPreference(store({'ak-scene-light-v1':'garbage'})), 'auto');
  assert.equal(light.readPreference({getItem(){throw Error('denied')}}), 'auto');
});
test('manual preference persists, Automatic follows clock, and travel snapshot holds original phase', () => {
  assert.equal(typeof light.captureLight, 'function');
  const date=new Date('2026-11-30T16:00Z');
  assert.equal(light.resolveLight('auto',date),'day');
  assert.equal(light.resolveLight('dusk',date),'dusk');
  const snapshot=light.captureLight('auto','dawn');
  assert.deepEqual(snapshot,{preference:'auto',phase:'dawn'});
  assert.equal(light.resolveLight(snapshot.preference,date),'day');
  assert.equal(snapshot.phase,'dawn');
});
test('only an explicit legacy Coastline selection migrates, never an invalid shared choice',()=>{
 assert.equal(light.readPreference(store({'coastline-light':'night'})),'night');
 assert.equal(light.readPreference(store({'coastline-light':'night','ak-scene-light-v1':'bad'})),'auto');
});
