import test from 'node:test';
import assert from 'node:assert/strict';
import { readArrival, HANDOFF_KEY } from '../shared/scene-lighting.mjs';
const journey = await import('../shared/journey-state.mjs').catch(() => ({}));
function storage(value) { const entries=new Map([[HANDOFF_KEY,JSON.stringify(value)]]); return {getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)}; }
const token={version:1,destination:'coastline',at:1000,preference:'auto',phase:'dawn'};
test('arrival consumes exactly one fresh destination-specific snapshot',()=>{
 const s=storage(token); assert.deepEqual(readArrival(s,'coastline',1100),{preference:'auto',phase:'dawn'}); assert.equal(readArrival(s,'coastline',1200),null);
});
test('invalid, stale, future, wrong-destination, and blocked tokens are harmless',()=>{
 for(const value of [null,{}, {...token,at:-31000}, {...token,at:2000}, {...token,version:2}, {...token,phase:'white'}, {...token,preference:'bad'}, {...token,destination:'https://evil.example'}]) assert.equal(readArrival(storage(value),'coastline',1100),null);
 assert.equal(readArrival(storage(token),'bayline',1100),null);
 assert.equal(readArrival({getItem(){throw Error('denied')}},'coastline'),null);
});
test('journey only accepts fixed destinations, commits once, and preserves frozen light',()=>{
 assert.equal(typeof journey.createJourney,'function');
 const s=storage(null), go=[];
 const j=journey.createJourney({storage:s,navigate:url=>go.push(url),now:()=>1200});
 assert.equal(j.start('https://evil.example',{preference:'auto',phase:'dawn'}),false);
 assert.equal(j.start('coastline',{preference:'auto',phase:'dawn'}),true);
 assert.equal(j.start('bayline',{preference:'night',phase:'night'}),false);
 j.commit(); j.commit();
 assert.deepEqual(go,['../coastline/']);
 assert.deepEqual(readArrival(s,'coastline',1300),{preference:'auto',phase:'dawn'});
});
test('storage denial still navigates and reset enables browser Back reuse',()=>{
 assert.equal(typeof journey.createJourney,'function');
 const go=[]; const j=journey.createJourney({storage:{setItem(){throw Error('denied')}},navigate:url=>go.push(url)});
 j.start('bayline',{preference:'blue',phase:'blue'}); j.commit(); j.reset();
 j.start('coastline',{preference:'auto',phase:'day'}); j.commit();
 assert.deepEqual(go,['../bayline/','../coastline/']);
});
test('cancelled and throwing navigations discard only their own arrival token',()=>{
 const s=storage(null);const j=journey.createJourney({storage:s,navigate:()=>{throw Error('blocked')}});
 j.start('coastline',{preference:'night',phase:'night'});
 assert.doesNotThrow(()=>assert.equal(j.commit(),false));j.reset();
 assert.equal(readArrival(s,'coastline'),null);
 const k=journey.createJourney({storage:s,navigate:()=>{}});
 k.start('bayline',{preference:'auto',phase:'blue'});k.commit();k.reset();assert.equal(readArrival(s,'bayline'),null);
});
