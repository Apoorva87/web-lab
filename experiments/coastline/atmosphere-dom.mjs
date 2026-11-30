import {roadPosition,advanceTraffic,SKYLINE,skyHeight} from './atmosphere.mjs';
import {frameFor} from './scene.mjs';
const root=document.documentElement, viewport=document.querySelector('.viewport'),scenery=document.querySelector('.scenery');
const NS='http://www.w3.org/2000/svg';
function element(name,attrs={}){const el=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;}
const svg=element('svg',{viewBox:'0 0 1672 941','aria-hidden':'true',class:'coastal-atmosphere'});
svg.innerHTML=`<defs>
<clipPath id="night-sky"><path d="M0 0H1672V82 ${[...SKYLINE].reverse().map(([x,y])=>`L${x} ${y-7}`).join(' ')}Z"/></clipPath>
<linearGradient id="sky-tone" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="360"><stop stop-color="#02091e" stop-opacity=".85"/><stop offset=".45" stop-color="#0c1e36" stop-opacity=".55"/><stop offset="1" stop-color="#162941" stop-opacity="0"/></linearGradient>
<radialGradient id="moon-halo"><stop stop-color="#bddaff" stop-opacity=".23"/><stop offset=".24" stop-color="#bddaff" stop-opacity=".09"/><stop offset="1" stop-color="#bddaff" stop-opacity="0"/></radialGradient>
<radialGradient id="moon-surface" cx=".36" cy=".32"><stop stop-color="#fff9e6"/><stop offset=".7" stop-color="#e4e9eb"/><stop offset="1" stop-color="#a3bad3"/></radialGradient>
<linearGradient id="silver-water" x2="0" y2="1"><stop stop-color="#c7e2ff" stop-opacity=".13"/><stop offset="1" stop-color="#b9d4ef" stop-opacity="0"/></linearGradient>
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
moon.innerHTML='<circle r="90" fill="url(#moon-halo)"/><circle r="11" fill="url(#moon-surface)"/><ellipse cx="3" cy="-2" rx="3" ry="4" fill="#8c9bac" opacity=".13"/><circle cx="-3" cy="4" r="2" fill="#8c9bac" opacity=".12"/>';
night.append(moon);svg.append(night);
const traffic=element('g',{class:'road-traffic'}),cars=[];
for(const [i,color] of ['#d5dfe3','#435d6c','#cdc5b8','#7a8996'].entries()){
 const car=element('g',{class:'road-car'});
 car.innerHTML=`<rect x="-2.3" y="-4.8" width="4.6" height="9.6" rx="1.3" fill="${color}" stroke="#111d2a" stroke-width=".5"/><path d="M-1.7-2H1.7L1.4.4H-1.4Z" fill="#172c3e"/><path d="M-1.5 2H1.5V3H-1.5Z" fill="#213b4a"/><g class="car-lamps"><circle cx="-1.5" cy="-4" r=".65" fill="#fff2ca"/><circle cx="1.5" cy="-4" r=".65" fill="#fff2ca"/><circle cx="-1.5" cy="4" r=".75" fill="#f77a63"/><circle cx="1.5" cy="4" r=".75" fill="#f77a63"/></g>`;
 cars.push({node:car,offset:i*.247+.06});traffic.append(car);
}
svg.append(traffic);scenery.append(svg);
const glow=document.createElement('div');glow.className='moon-wash';glow.setAttribute('aria-hidden','true');scenery.append(glow);
let progress=0,target=0,raf=0;
const paused=()=>root.dataset.motion==='paused'||root.dataset.panelOpen==='true'||root.dataset.arriving==='true'||root.dataset.travel==='departing'||document.hidden;
function drawCars(){for(const car of cars){const u=(progress+car.offset)%1,p=roadPosition(u);car.node.setAttribute('transform',`translate(${p.x} ${p.y}) rotate(${p.angle}) scale(${p.scale})`);car.node.setAttribute('opacity',Math.min(1,u/.035,(1-u)/.045));}}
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
