import test from 'node:test';
import assert from 'node:assert/strict';
const effects = await import('../atmosphere.mjs').catch(()=>({}));
test('traffic follows the visible road, faces forward, and shrinks into the distance',()=>{
 assert.equal(typeof effects.roadPosition,'function');
 const near=effects.roadPosition(0),far=effects.roadPosition(.999);
 assert.ok(near.x>1600 && near.y>580);assert.ok(far.x>1390&&far.x<1470&&far.y>415&&far.y<440);
 assert.ok(near.scale>far.scale);
 for(let i=0;i<100;i++){const p=effects.roadPosition(i/100);assert.ok(Number.isFinite(p.angle));assert.ok(p.x>=1380&&p.x<=1680);assert.ok(p.y>=415&&p.y<=625);}
});
test('scroll advances traffic in either gesture direction but pause holds position',()=>{
 assert.equal(typeof effects.advanceTraffic,'function');
 assert.ok(effects.advanceTraffic(.2,100,false)>.2);
 assert.equal(effects.advanceTraffic(.2,-100,false),effects.advanceTraffic(.2,100,false));
 assert.equal(effects.advanceTraffic(.2,100,true),.2);
 assert.ok(effects.advanceTraffic(.2,100000,false)<=.26);
});
