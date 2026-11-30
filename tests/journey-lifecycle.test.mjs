import test from 'node:test';
import assert from 'node:assert/strict';
const module = await import('../shared/journey.mjs').catch(()=>({}));
class Element extends EventTarget {
 dataset={};style={};inert=false;animations=[];attributes=new Map();focused=false;
 setAttribute(k,v){this.attributes.set(k,v)} removeAttribute(k){this.attributes.delete(k)}
 focus(){this.focused=true} getAnimations(){return this.animations}
 animate(){let finish;const finished=new Promise(resolve=>finish=resolve);const animation={finished,cancel:()=>finish(),finish};this.animations.push(animation);return animation;}
}
function setup({arrival=true,reduced=false,expired=false,ready=false}={}){
 const root=new Element();root.dataset={scene:'coastline',light:'dawn',preference:'auto',arriving:String(arrival),sceneReady:String(ready)};
 const els=Object.fromEntries(['main','.scene-route','.travel-cover','.travel-skip','.travel-caption'].map(x=>[x,new Element()]));els['.scene-route'].dataset.destination='bayline';
 const doc=new EventTarget();doc.documentElement=root;doc.querySelector=s=>els[s];
 const env=new EventTarget();const timers=new Map();let id=0;const entries=new Map();
 Object.assign(env,{document:doc,SceneArrival:arrival?{preference:'auto',phase:'dawn'}:null,SceneArrivalExpired:expired,matchMedia:()=>Object.assign(new EventTarget(),{matches:reduced}),location:{assign:url=>env.destinations.push(url)},destinations:[],setTimeout:f=>{timers.set(++id,f);return id},clearTimeout:i=>timers.delete(i),sessionStorage:{setItem:(k,v)=>entries.set(k,v),getItem:k=>entries.get(k),removeItem:k=>entries.delete(k)},localStorage:{getItem:()=>null},Event,CustomEvent});
 return {env,doc,root,els,timers};
}
function click(el){const e=new Event('click',{cancelable:true});Object.defineProperty(e,'button',{value:0});el.dispatchEvent(e)}
test('arrival owns interaction; skip cancels reveal; stale completion cannot erase return flight',async()=>{
 assert.equal(typeof module.initJourney,'function');
 const {env,doc,root,els}=setup();module.initJourney(env);
 assert.equal(els.main.inert,true);
 click(els['.scene-route']);assert.equal(root.dataset.travel,undefined);
 doc.dispatchEvent(new Event('scene:ready'));
 click(els['.travel-skip']);assert.equal(els.main.inert,false);assert.equal(root.dataset.arriving,'false');
 click(els['.scene-route']);assert.equal(root.dataset.travel,'departing');
 await Promise.resolve();await Promise.resolve();assert.equal(root.dataset.travel,'departing');
 click(els['.travel-skip']);assert.deepEqual(env.destinations,['../bayline/']);
 const back=new Event('pageshow');Object.defineProperty(back,'persisted',{value:true});env.dispatchEvent(back);
 assert.equal(els.main.inert,false);assert.equal(root.dataset.travel,undefined);
});
test('expired boot cover never reappears and reduced motion skips departure delay',()=>{
 assert.equal(typeof module.initJourney,'function');
 const {env,root,els}=setup({expired:true,reduced:true});module.initJourney(env);
 assert.equal(root.dataset.arriving,'false');assert.equal(els.main.inert,false);
 click(els['.scene-route']);assert.deepEqual(env.destinations,['../bayline/']);
});
test('an already ready destination reveals, and boot bailout unblocks slow readiness',async()=>{
 assert.equal(typeof module.initJourney,'function');
 const {env,doc,els,root}=setup({ready:true});module.initJourney(env);
 assert.equal(els['.travel-cover'].animations.length,1);
 doc.dispatchEvent(new Event('scene:arrival-expired'));
 assert.equal(root.dataset.arriving,'false');assert.equal(els.main.inert,false);
 await Promise.resolve();assert.equal(root.dataset.arriving,'false');
});
