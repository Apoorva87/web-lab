import {roadPosition,advanceTraffic,SKYLINE,skyHeight} from './atmosphere.mjs';
import {frameFor} from './scene.mjs';
import {vehicleGeometry} from './vehicle.mjs';
const root=document.documentElement, viewport=document.querySelector('.viewport'),scenery=document.querySelector('.scenery');
const NS='http://www.w3.org/2000/svg';
function element(name,attrs={}){const el=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;}
const svg=element('svg',{viewBox:'0 0 1672 941','aria-hidden':'true',class:'coastal-atmosphere'});
svg.innerHTML=`<defs>
<clipPath id="night-sky"><path d="M0 0H1672V82 ${[...SKYLINE].reverse().map(([x,y])=>`L${x} ${y-7}`).join(' ')}Z"/></clipPath>
<linearGradient id="sky-tone" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="360"><stop stop-color="#02091e" stop-opacity=".85"/><stop offset=".45" stop-color="#0c1e36" stop-opacity=".55"/><stop offset="1" stop-color="#162941" stop-opacity="0"/></linearGradient>
<radialGradient id="moon-halo"><stop stop-color="#bddaff" stop-opacity=".23"/><stop offset=".24" stop-color="#bddaff" stop-opacity=".09"/><stop offset="1" stop-color="#bddaff" stop-opacity="0"/></radialGradient>
<radialGradient id="moon-surface" cx=".36" cy=".32"><stop stop-color="#fff9e6"/><stop offset=".7" stop-color="#e4e9eb"/><stop offset="1" stop-color="#a3bad3"/></radialGradient>
<clipPath id="moon-disc"><circle r="11"/></clipPath>
<radialGradient id="moon-limb" cx=".32" cy=".32" r=".8"><stop offset=".5" stop-color="#26364e" stop-opacity="0"/><stop offset="1" stop-color="#26364e" stop-opacity=".48"/></radialGradient>
</defs>`;
const night=element('g',{class:'night-sky','clip-path':'url(#night-sky)'});
svg.append(element('rect',{class:'night-tone',width:1672,height:941,fill:'url(#sky-tone)'}));
let seed=171;
const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
for(let i=0;i<155;i++){
 const x=rand()*1672,y=rand()*268;
 const star=element('circle',{cx:x.toFixed(2),cy:y.toFixed(2),r:(.38+rand()*.75).toFixed(2),fill:i%5===0?'#b4d2f7':'#f5f1e6',opacity:(.25+rand()*.62).toFixed(2),class:i%9===0?'twinkling-star':'star'});
 night.append(star);
}
const moon=element('g',{class:'moon'});
// Small irregular maria and crater rims retain detail without a costly texture filter.
moon.innerHTML=`<circle r="90" fill="url(#moon-halo)"/><circle r="11" fill="url(#moon-surface)"/>
<g clip-path="url(#moon-disc)">
 <g fill="#697786" opacity=".34">
  <path d="M-8-6Q-5-9-2-7L-1-4-3-2-2 1-5 3-8 1-9-3Z"/>
  <path d="M0-8Q4-10 6-6L5-3 2-2 0-4Z"/>
  <path d="M2-1Q6-4 8-1L9 2 6 4 4 2 1 3 0 1Z"/>
  <path d="M-5 4L-1 3 1 5 0 7-3 8-6 6Z"/>
 </g>
 <g fill="none" stroke="#f8f4de" stroke-width=".18" opacity=".6">
  <circle cx="-5.4" cy="-3.4" r="1.2"/><circle cx="3.1" cy="-5.8" r=".85"/>
  <circle cx="2" cy="5.8" r="1.05"/><circle cx="-1.8" cy="1.2" r=".65"/>
  <circle cx="7.4" cy="1" r=".6"/><circle cx="-7.7" cy="2.8" r=".5"/>
 </g>
 <g stroke="#f9f3df" stroke-width=".16" opacity=".38">
  <path d="M2 5.8-1.6 2.9M2 5.8 5.2 2.2M2 5.8 6.6 6.9M2 5.8 1 10M2 5.8-2.5 8.8"/>
 </g>
 <circle r="11" fill="url(#moon-limb)"/>
</g><circle r="10.85" fill="none" stroke="#fff9e6" stroke-opacity=".36" stroke-width=".2"/>`;

night.append(moon);svg.append(night);
const traffic=element('g',{class:'road-traffic'}),cars=[];
for(const [i,color] of ['#a3afb8','#3c5262','#a39887'].entries()){
 const car=element('g',{class:'road-car'});
 cars.push({node:car,color,offset:i*.31+.09});traffic.append(car);
}
svg.append(traffic);scenery.append(svg);
const glow=document.createElement('div');glow.className='moon-wash';glow.setAttribute('aria-hidden','true');scenery.append(glow);
let progress=0,target=0,raf=0;
const paused=()=>root.dataset.motion==='paused'||root.dataset.panelOpen==='true'||root.dataset.arriving==='true'||root.dataset.travel==='departing'||document.hidden;
const points=values=>values.map(p=>p.join(',')).join(' ');
function drawCars(){
 for(const car of cars){
  const u=(progress+car.offset)%1,p=roadPosition(u),model=vehicleGeometry(p.angle,p.scale,car.color);
  car.node.setAttribute('transform',`translate(${p.x} ${p.y})`);
  car.node.setAttribute('opacity',Math.min(1,u/.035,(1-u)/.045));
  const shapes=[];
  const add=(tag,attrs)=>shapes.push({tag,attrs});
  const shadow=[[-1.05,-2.4,0],[1.05,-2.4,0],[1.05,2.4,0],[-1.05,2.4,0]].map(v=>{const q=model.project(v);return[q.x,q.y+.4];});
  add('polygon',{points:points(shadow),fill:'#06101c',opacity:'.5'});
  for(const side of [-1,1]){
   // Several overlapping translucent ovals create a soft falloff on the asphalt.
   const a=model.project([side*.6,2.3,0]),b=model.project([side*.7,5.6,0]);
   const angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
   for(let j=0;j<3;j++)add('ellipse',{class:'car-road-light',cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,rx:Math.hypot(b.x-a.x,b.y-a.y)*(.58+j*.09),ry:p.scale*(.24+j*.14),transform:`rotate(${angle} ${(a.x+b.x)/2} ${(a.y+b.y)/2})`,fill:'#fff0ca','fill-opacity':.065-j*.015});
  }
  for(const face of model.faces)add('polygon',{points:points(face.points),fill:face.fill,class:face.kind==='headlight'?'car-headlights':face.kind==='taillight'?'car-taillights':'car-body'});
  if(!car.shapes){car.shapes=shapes.map(({tag})=>element(tag));car.node.append(...car.shapes);}
  shapes.forEach(({attrs},i)=>{for(const [key,value] of Object.entries(attrs))car.shapes[i].setAttribute(key,String(value));});
 }
}
function resize(){
 const w=viewport.clientWidth,h=viewport.clientHeight,f=frameFor(w,h);
 svg.style.width=`${f.width}px`;svg.style.height=`${f.height}px`;svg.style.transform=`translate3d(${f.left}px,${f.top}px,0)`;
 const scale=f.width/1672,x=(w*.18-f.left)/scale;
 const y=Math.max(18,Math.min((h*(w<700?.025:.16)-f.top)/scale,skyHeight(x)-24));
 moon.setAttribute('transform',`translate(${x} ${y})`);
 drawCars();
}
function tick(){raf=0;if(paused()){target=progress;return;}progress+=(target-progress)*.16;drawCars();if(target-progress>.00003)raf=requestAnimationFrame(tick);}
function advance(delta){const next=advanceTraffic(target,delta,paused());if(next===target)return;target=next;if(!raf)raf=requestAnimationFrame(tick);}
const blocked=target=>target.closest?.('a,button,input,summary,dialog,.light-picker,.tagline');
viewport.addEventListener('wheel',event=>{if(event.ctrlKey||event.metaKey||blocked(event.target)||paused())return;event.preventDefault();advance(event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?viewport.clientHeight:1));},{passive:false});
let touchY=null;
viewport.addEventListener('touchstart',event=>{touchY=event.touches.length===1&&!blocked(event.target)?event.touches[0].clientY:null;},{passive:true});
viewport.addEventListener('touchmove',event=>{if(touchY===null||event.touches.length!==1||paused())return;const y=event.touches[0].clientY;event.preventDefault();advance(touchY-y);touchY=y;},{passive:false});
viewport.addEventListener('touchend',()=>touchY=null,{passive:true});
viewport.addEventListener('touchcancel',()=>touchY=null,{passive:true});
document.addEventListener('keydown',event=>{if(event.altKey||event.ctrlKey||event.metaKey||blocked(event.target)||paused())return;if(['ArrowDown','ArrowUp','PageDown','PageUp',' '].includes(event.key)){event.preventDefault();advance(120);}});
new ResizeObserver(resize).observe(viewport);resize();
