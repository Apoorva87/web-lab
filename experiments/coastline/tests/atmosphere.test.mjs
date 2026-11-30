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

const {vehicleGeometry}=await import('../vehicle.mjs');
test('vehicle perspective foreshortens depth while keeping the roof above the road',()=>{
 const side=vehicleGeometry(90,3,'#8899aa'),away=vehicleGeometry(0,3,'#8899aa');
 const span=(m)=>{const a=m.project([0,-2,0]),b=m.project([0,2,0]);return Math.hypot(a.x-b.x,a.y-b.y);};
 assert.ok(span(away)<span(side)*.6);
 for(const angle of [0,45,90,180,270]){
  const model=vehicleGeometry(angle,3,'#8899aa');
  assert.ok(model.project([0,0,1.4]).y<model.project([0,0,0]).y);
  assert.ok(model.faces.every(f=>f.points.every(p=>p.every(Number.isFinite))));
  assert.ok(model.faces.every((f,i,a)=>i===0||f.depth>=a[i-1].depth));
 }
});
test('projected vehicle dimensions shrink with distance and lights stay outside the body',()=>{
 const near=vehicleGeometry(90,effects.roadPosition(0).scale,'#8899aa');
 const far=vehicleGeometry(90,effects.roadPosition(.999).scale,'#8899aa');
 const length=m=>m.project([0,2.22,0]).x-m.project([0,-2.22,0]).x;
 assert.ok(length(near)>length(far)*3);
 assert.ok(length(near)<20); // foreground car remains within the photograph's lane scale
 assert.ok(near.faces.filter(f=>f.kind==='headlight').every(f=>f.points.every(p=>p[0]>near.project([0,2.22,0]).x)));
 assert.ok(near.faces.filter(f=>f.kind==='taillight').every(f=>f.points.every(p=>p[0]<near.project([0,-2.22,0]).x)));
});
