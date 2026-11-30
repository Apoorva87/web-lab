import * as THREE from './three.module.js';
import { mountPersonal } from './personal.js';
import { content } from './content.js';
let personal;
document.querySelector('#intro p').textContent=content.heroQuote;
const $=s=>document.querySelector(s),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mobile=innerWidth<650,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const D=Math.PI/180,half=52*D,tx=Math.tan(half),ty=tx*9/16;
const seamCenters=[-Math.PI*3/4,-Math.PI/4,Math.PI/4,Math.PI*3/4];
const seamPairs=[[4,2],[2,1],[1,3],[3,4]], patchAngles=[0,0,-Math.PI/2,Math.PI/2,Math.PI];
let seamData,seamTexture;
const middlePixels=[], lowPixels=[];
const start={yaw:mobile?-.34:-.04,pitch:mobile?-.03:-.025,fov:mobile?70:54};
const views={home:{...start,name:'The overlook',detail:'A moment above it all'},golden:{yaw:-.34,pitch:-.025,fov:49,name:'Golden Gate',detail:'Sunlight at the edge of the city'},city:{yaw:.43,pitch:-.035,fov:46,name:'San Francisco',detail:'A thousand windows. A thousand possibilities.'},bay:{yaw:Math.PI/2,pitch:-.02,fov:58,name:'Bay Bridge',detail:'A silver thread across the water'},coast:{yaw:-Math.PI/2,pitch:-.04,fov:60,name:'The Pacific coast',detail:'Sunbeams, sea mist, and the open ocean'},hills:{yaw:Math.PI,pitch:-.12,fov:67,name:'The headlands',detail:'Room to breathe'}};
let yaw=start.yaw,pitch=start.pitch,fov=start.fov,target={...start},night=.10,motion=!reduced,quality='auto',labels=false,drag=false,velocity=0,last=0,elapsed=0,dirty=true,renderer=null,uniforms=null,cpu=null,canvas=$('#world'),width=innerWidth,height=innerHeight;
let textures=[],pixels=[],imageData,rendered={yaw:999,pitch:999,fov:999,night:999},frames=0,totalTime=0;
const labelSpecs=[{name:'Golden Gate Bridge',yaw:-.34,pitch:.035},{name:'San Francisco',yaw:.43,pitch:.06},{name:'Bay Bridge',yaw:Math.PI/2,pitch:.08},{name:'Pacific coastline',yaw:-1.25,pitch:-.02}];
for(const l of labelSpecs){l.el=document.createElement('div');l.el.className='landmark';l.el.hidden=true;l.el.textContent=l.name;$('#landmark-labels').append(l.el);}
const fragment=`precision highp float;
uniform sampler2D hero;uniform sampler2D coast;uniform sampler2D bay;uniform sampler2D hills;uniform sampler2D seams;
uniform sampler2D heroMid;uniform sampler2D coastMid;uniform sampler2D bayMid;uniform sampler2D hillsMid;
uniform sampler2D heroLow;uniform sampler2D coastLow;uniform sampler2D bayLow;uniform sampler2D hillsLow;
uniform float yaw;uniform float pitch;uniform float tfov;uniform float aspect;uniform float night;uniform float time;
varying vec2 vUv;
float edgeUV(float v){if(v<.08)return .08*exp((v-.08)/.08);if(v>.92)return 1.-.08*exp((.92-v)/.08);return v;}
vec2 panelUV(vec3 d,float a){float c=cos(a),s=sin(a);float depth=max(.0001,d.x*s-d.z*c);vec2 uv=vec2(.5+(d.x*c+d.z*s)/depth*.5/1.279941632,.5+d.y/depth*.5/.719967168);return vec2(edgeUV(uv.x),edgeUV(uv.y));}
// Texture gradients come from how the view direction changes across the screen, measured once in main().
// Implicit derivatives inside stitched()'s per-pixel branches are undefined: where neighbouring pixels took
// different branches the GPU chose a tiny mip level and drew a thin, jagged dark line along each seam.
vec3 projected(sampler2D image,vec3 d,float a,vec3 dx,vec3 dy){vec2 uv=panelUV(d,a);return textureGrad(image,uv,panelUV(d+dx,a)-uv,panelUV(d+dy,a)-uv).rgb;}
// Three frequency bands: broad lighting continuity, medium cloud/terrain shape,
// and a narrow detail transition to keep buildings and foreground rocks solid.
vec3 fuse(sampler2D leftImage,sampler2D leftMid,sampler2D leftLow,float leftAngle,sampler2D rightImage,sampler2D rightMid,sampler2D rightLow,float rightAngle,vec3 d,float distance,float elevation,vec3 dx,vec3 dy){
 float sky=smoothstep(-.05,.30,elevation);
 float fineWidth=mix(.018,.075,sky),middleWidth=mix(.075,.16,sky),lowWidth=.30;
 float fineWeight=smoothstep(-fineWidth,fineWidth,distance),middleWeight=smoothstep(-middleWidth,middleWidth,distance),lowWeight=smoothstep(-lowWidth,lowWidth,distance);
 vec3 a=projected(leftImage,d,leftAngle,dx,dy),b=projected(rightImage,d,rightAngle,dx,dy),am=projected(leftMid,d,leftAngle,dx,dy),bm=projected(rightMid,d,rightAngle,dx,dy),al=projected(leftLow,d,leftAngle,dx,dy),bl=projected(rightLow,d,rightAngle,dx,dy);
 return clamp(mix(a-am,b-bm,fineWeight)+mix(am-al,bm-bl,middleWeight)+mix(al,bl,lowWeight),0.,1.);
}
vec3 stitched(vec3 d,vec3 dx,vec3 dy){float az=atan(d.x,-d.z),el=asin(clamp(d.y,-1.,1.));vec4 offsets=(texture2D(seams,vec2((clamp((el+1.221730476)/2.443460953,0.,1.)*191.+.5)/192.,.5))-.5)*.209439510;
 float a=-2.356194490+offsets.r,b=-.785398163+offsets.g,c=.785398163+offsets.b,e=2.356194490+offsets.a;float feather=.30;
 if(az<a-feather)return projected(hills,d,3.141592654,dx,dy);
 if(az<a+feather)return fuse(hills,hillsMid,hillsLow,3.141592654,coast,coastMid,coastLow,-1.570796327,d,az-a,el,dx,dy);
 if(az<b-feather)return projected(coast,d,-1.570796327,dx,dy);
 if(az<b+feather)return fuse(coast,coastMid,coastLow,-1.570796327,hero,heroMid,heroLow,0.,d,az-b,el,dx,dy);
 if(az<c-feather)return projected(hero,d,0.,dx,dy);
 if(az<c+feather)return fuse(hero,heroMid,heroLow,0.,bay,bayMid,bayLow,1.570796327,d,az-c,el,dx,dy);
 if(az<e-feather)return projected(bay,d,1.570796327,dx,dy);
 if(az<e+feather)return fuse(bay,bayMid,bayLow,1.570796327,hills,hillsMid,hillsLow,3.141592654,d,az-e,el,dx,dy);
 return projected(hills,d,3.141592654,dx,dy);
}
void main(){vec2 q=vUv*2.-1.;vec3 r=normalize(vec3(q.x*aspect*tfov,q.y*tfov,-1.));float cp=cos(pitch),sp=sin(pitch),cy=cos(yaw),sy=sin(yaw);vec3 p=vec3(r.x,r.y*cp-r.z*sp,r.y*sp+r.z*cp);vec3 d=vec3(p.x*cy-p.z*sy,p.y,p.x*sy+p.z*cy);vec3 col=stitched(d,dFdx(d),dFdy(d));col*=vec3(1.-night*.38,1.-night*.26,1.-night*.10);float glow=sin(time*.3)*.004;col+=vec3(glow,glow*.6,glow*.2)*smoothstep(.5,.95,max(col.r,max(col.g,col.b)));gl_FragColor=vec4(col,1.);}`;
async function load(){try{
 const names=['panorama','cinematic','coast','bay','headlands-connected'];
 const images=await Promise.all(names.map(name=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=`assets/${name}.webp`;})));
 // A lightweight 2D ray sampler preserves looking around on browsers without WebGL.
 for(const im of images){const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);pixels.push({data:ctx.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height});}
 const bands=buildBands(images);
 buildSeams();
 let gl;try{gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});}catch{}
 if(gl){renderer=new THREE.WebGLRenderer({canvas,context:gl,antialias:false,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.5:2));renderer.setSize(width,height);renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
 textures=images.map(im=>{const t=new THREE.Texture(im);t.colorSpace=THREE.NoColorSpace;t.needsUpdate=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;return t;});textures[0].wrapS=THREE.RepeatWrapping;
 seamTexture=new THREE.DataTexture(seamData,192,1,THREE.RGBAFormat);seamTexture.minFilter=seamTexture.magFilter=THREE.LinearFilter;seamTexture.needsUpdate=true;
 uniforms={seams:{value:seamTexture},panorama:{value:textures[0]},hero:{value:textures[1]},coast:{value:textures[2]},bay:{value:textures[3]},hills:{value:textures[4]},yaw:{value:yaw},pitch:{value:pitch},tfov:{value:Math.tan(fov*D/2)},aspect:{value:width/height},night:{value:night},time:{value:0}};
 for(const [i,name] of ['hero','coast','bay','hills'].entries()){for(const [level,suffix] of ['Mid','Low'].entries()){const t=new THREE.CanvasTexture(bands[level][i+1]);t.colorSpace=THREE.NoColorSpace;t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;textures.push(t);uniforms[name+suffix]={value:t};}}
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:fragment,depthTest:false,depthWrite:false,toneMapped:false})));renderer.userData={scene,camera};
 }else{cpu=canvas.getContext('2d',{alpha:false});if(!cpu)throw Error('No canvas renderer');}
 resize();wire();personal=mountPersonal();document.body.classList.add('loaded');setTimeout(()=>$('#loading')?.remove(),900);requestAnimationFrame(tick);
 }catch(e){console.error('Panorama initialization failed',e);document.body.classList.add('loaded','fallback-mode');canvas.style.display='none';$('#fallback-message').hidden=false;$('#fallback-message').textContent='The still view is available while the interactive scene loads. Refresh to try again.';$('#info').onclick=()=>$('#about').showModal();$('#about .close').onclick=$('#back').onclick=()=>$('#about').close();$('#explore').textContent='About this view';$('#explore').onclick=()=>$('#about').showModal();}}
function resize(){width=innerWidth;height=innerHeight;if(renderer){renderer.setPixelRatio(Math.min(devicePixelRatio,quality==='low'?1:quality==='high'?2:mobile?1.5:1.8));renderer.setSize(width,height);uniforms.aspect.value=width/height;}else if(cpu){const max=quality==='high'?1600:quality==='low'?720:1400;const scale=Math.min(1,max/width);canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);imageData=cpu.createImageData(canvas.width,canvas.height);}dirty=true;}
function smooth(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}
function sample(im,u,v,out){const x=clamp(u*im.w-.5,0,im.w-1),y=clamp((1-v)*im.h-.5,0,im.h-1),ix=x|0,iy=y|0,fx=x-ix,fy=y-iy;const a=(iy*im.w+ix)*4,b=(iy*im.w+Math.min(ix+1,im.w-1))*4,c=(Math.min(iy+1,im.h-1)*im.w+ix)*4,e=(Math.min(iy+1,im.h-1)*im.w+Math.min(ix+1,im.w-1))*4;for(let k=0;k<3;k++)out[k]=(im.data[a+k]*(1-fx)+im.data[b+k]*fx)*(1-fy)+(im.data[c+k]*(1-fx)+im.data[e+k]*fx)*fy;}
function edgeUV(v){if(v<.08)return .08*Math.exp((v-.08)/.08);if(v>.92)return 1-.08*Math.exp((.92-v)/.08);return v;}
function projectedSample(index,dx,dy,dz,out,source=pixels){const a=patchAngles[index],c=Math.cos(a),s=Math.sin(a),depth=Math.max(.0001,dx*s-dz*c);const u=.5+(dx*c+dz*s)/depth*.5/tx;let v=.5+dy/depth*.5/ty;sample(source[index],edgeUV(u),edgeUV(v),out);}
function buildBands(images){
 // These low-pass views are generated once at load, not per animation frame.
 // The exact same band buffers feed the WebGL and compatibility renderers.
 return [64,16].map((w,level)=>images.map(im=>{
  const h=Math.round(w*9/16),small=document.createElement('canvas');small.width=w;small.height=h;
  const ctx=small.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,w,h);
  const blurred=document.createElement('canvas');blurred.width=w;blurred.height=h;
  const out=blurred.getContext('2d',{willReadFrequently:true});
  // Extend edge pixels before filtering so the blur never picks up black borders.
  const padded=document.createElement('canvas');padded.width=w+12;padded.height=h+12;const pad=padded.getContext('2d');
  pad.drawImage(small,6,6);pad.drawImage(small,0,0,w,1,6,0,w,6);pad.drawImage(small,0,h-1,w,1,6,h+6,w,6);
  pad.drawImage(small,0,0,1,h,0,6,6,h);pad.drawImage(small,w-1,0,1,h,w+6,6,6,h);
  for(const [sx,sy,dx,dy] of [[0,0,0,0],[w-1,0,w+6,0],[0,h-1,0,h+6],[w-1,h-1,w+6,h+6]])pad.drawImage(small,sx,sy,1,1,dx,dy,6,6);
  out.filter='blur(1.5px)';out.drawImage(padded,-6,-6);
  (level===0?middlePixels:lowPixels).push({data:out.getImageData(0,0,w,h).data,w,h});return blurred;
 }));
}
function buildSeams(){
 // Minimum-color-difference seam paths. Adjacent rows are constrained so the join
 // follows scenery rather than making a broad, translucent double exposure.
 const rows=192,cols=81,range=6*D;seamData=new Uint8Array(rows*4);const ca=[0,0,0],cb=[0,0,0];
 for(let k=0;k<4;k++){let prev=new Float64Array(cols),parents=new Int16Array(rows*cols);const [left,right]=seamPairs[k];
 for(let row=0;row<rows;row++){const el=(-70+row/(rows-1)*140)*D,ce=Math.cos(el),se=Math.sin(el),next=new Float64Array(cols);for(let col=0;col<cols;col++){const offset=(col/(cols-1)*2-1)*range,az=seamCenters[k]+offset;let cost=0;
 for(let dy=-1;dy<=1;dy++){const e=el+dy*.004;projectedSample(left,Math.sin(az)*Math.cos(e),Math.sin(e),-Math.cos(az)*Math.cos(e),ca);projectedSample(right,Math.sin(az)*Math.cos(e),Math.sin(e),-Math.cos(az)*Math.cos(e),cb);cost+=((ca[0]-cb[0])**2+(ca[1]-cb[1])**2+(ca[2]-cb[2])**2)/195075;}
 const preferred=k===3?4.5*D:0;cost+=(k===3?.12:.012)*((offset-preferred)/range)**2;let best=Infinity,bestCol=col;if(row===0)best=0;else for(let j=Math.max(0,col-2);j<=Math.min(cols-1,col+2);j++){const v=prev[j]+Math.abs(j-col)*.007;if(v<best){best=v;bestCol=j;}}next[col]=cost+best;parents[row*cols+col]=bestCol;}prev=next;}
 let col=0;for(let j=1;j<cols;j++)if(prev[j]<prev[col])col=j;for(let row=rows-1;row>=0;row--){seamData[row*4+k]=Math.round(col/(cols-1)*255);col=parents[row*cols+col];}
 }
}
function seamAt(elevation,index){const y=clamp((elevation+70*D)/(140*D),0,1)*191,lo=y|0,hi=Math.min(191,lo+1),t=y-lo;return seamCenters[index]+((seamData[lo*4+index]*(1-t)+seamData[hi*4+index]*t)/255-.5)*12*D;}
function renderCPU(){const moving=drag||Math.abs(target.yaw-yaw)+Math.abs(target.pitch-pitch)+Math.abs(target.fov-fov)*.02>.002;const wanted=Math.min(width,quality==='low'?720:moving?800:quality==='high'?1600:1400);if(canvas.width!==Math.round(wanted)){canvas.width=Math.round(wanted);canvas.height=Math.round(height*wanted/width);imageData=cpu.createImageData(canvas.width,canvas.height);}const w=canvas.width,h=canvas.height,out=imageData.data,tf=Math.tan(fov*D/2),ar=width/height,cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw),a=[0,0,0],b=[0,0,0],am=[0,0,0],bm=[0,0,0],al=[0,0,0],bl=[0,0,0];
 for(let j=0;j<h;j++){const vy=(1-(j+.5)/h*2)*tf,pY=vy*cp+sp,pZ=vy*sp-cp;for(let i=0;i<w;i++){const vx=((i+.5)/w*2-1)*ar*tf,dx=vx*cy-pZ*sy,dy=pY,dz=vx*sy+pZ*cy,len=Math.hypot(dx,dy,dz),az=Math.atan2(dx,-dz),el=Math.asin(clamp(dy/len,-1,1)),feather=.30;let index=4,blend=-1,distance=0;
 for(let k=0;k<4;k++){const seam=seamAt(el,k);if(az<seam-feather){index=seamPairs[k][0];break;}if(az<seam+feather){index=seamPairs[k][0];blend=seamPairs[k][1];distance=az-seam;break;}}
 projectedSample(index,dx,dy,dz,a);
 let fineWeight=0,middleWeight=0,lowWeight=0;
 if(blend>=0){
  projectedSample(blend,dx,dy,dz,b);projectedSample(index,dx,dy,dz,am,middlePixels);projectedSample(blend,dx,dy,dz,bm,middlePixels);projectedSample(index,dx,dy,dz,al,lowPixels);projectedSample(blend,dx,dy,dz,bl,lowPixels);
  const sky=smooth(-.05,.30,el),fine=.018+.057*sky,mid=.075+.085*sky;
  fineWeight=smooth(-fine,fine,distance);middleWeight=smooth(-mid,mid,distance);lowWeight=smooth(-.30,.30,distance);
 }
 const at=(j*w+i)*4;for(let k=0;k<3;k++){
  const value=blend<0?a[k]:(a[k]-am[k])*(1-fineWeight)+(b[k]-bm[k])*fineWeight+(am[k]-al[k])*(1-middleWeight)+(bm[k]-bl[k])*middleWeight+al[k]*(1-lowWeight)+bl[k]*lowWeight;
  out[at+k]=clamp(value,0,255)*(1-night*[.38,.26,.1][k]);}
 out[at+3]=255;
 }}cpu.putImageData(imageData,0,0);}

function look(key){const v=views[key];target.yaw=yaw+(((v.yaw-yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI);target.pitch=v.pitch;target.fov=v.fov;velocity=0;document.body.classList.toggle('exploring',key!=='home');$('#view-name').textContent=v.name;$('#view-detail').textContent=v.detail;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===key));if(reduced){yaw=target.yaw;pitch=target.pitch;fov=target.fov;}dirty=true;}
function toast(text){$('#toast').textContent=text;$('#toast').style.opacity=1;clearTimeout(toast.id);toast.id=setTimeout(()=>$('#toast').style.opacity=0,2800);}
function hide(){document.body.classList.toggle('hidden-ui');$('#settings-panel').hidden=true;$('#settings').setAttribute('aria-expanded','false');dirty=true;}
function mood(){night=+$('#hour').value;$('#time-label').textContent=night>.6?'Blue hour':'Golden hour';$('#hour-value').textContent=night>.6?'Cool dusk':night>.3?'Twilight':'Warm light';dirty=true;}
function wire(){let points=new Map(),lx=0,ly=0,pinch=0;
 canvas.addEventListener('pointerdown',e=>{canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});drag=true;velocity=0;lx=e.clientX;ly=e.clientY;if(points.size===2){const a=[...points.values()];pinch=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);}});
 canvas.addEventListener('pointermove',e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});if(points.size===2){const a=[...points.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);target.fov=clamp(target.fov-(d-pinch)*.12,32,80);pinch=d;return;}const dx=e.clientX-lx,dy=e.clientY-ly;target.yaw-=dx*.003;target.pitch=clamp(target.pitch+dy*.0025,-.65,.65);velocity=-dx*.0008;lx=e.clientX;ly=e.clientY;if(Math.abs(dx)+Math.abs(dy)>2){document.body.classList.add('exploring');document.querySelectorAll('[data-view]').forEach(b=>b.classList.remove('active'));$('#view-name').textContent='Around the bay';$('#view-detail').textContent='Find your own perspective';}});
 const end=e=>{points.delete(e.pointerId);drag=points.size>0;if(points.size===1){const p=[...points.values()][0];lx=p.x;ly=p.y;}};canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',e=>{end(e);velocity=0;});canvas.addEventListener('wheel',e=>{e.preventDefault();target.fov=clamp(target.fov+e.deltaY*.025,32,80);},{passive:false});
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>look(b.dataset.view));$('#reset').onclick=()=>look('home');$('.brand').onclick=e=>{e.preventDefault();look('home');};$('#explore').onclick=()=>{document.body.classList.add('exploring');toast('Drag to explore. The coastline is to your left.');canvas.focus({preventScroll:true});};$('#hide').onclick=$('#restore').onclick=hide;
 $('#settings').onclick=()=>{const p=$('#settings-panel');p.hidden=!p.hidden;$('#settings').setAttribute('aria-expanded',String(!p.hidden));};$('#settings-panel .close').onclick=()=>{$('#settings-panel').hidden=true;$('#settings').setAttribute('aria-expanded','false');};$('#hour').value=night;$('#hour').oninput=mood;$('#motion').checked=motion;$('#motion').onchange=e=>{motion=e.target.checked;};$('#labels-toggle').onchange=e=>{labels=e.target.checked;dirty=true;};$('#quality').onchange=e=>{quality=e.target.value;resize();};$('#scene-mode').value='cinematic';$('#scene-mode').onchange=e=>{if(e.target.value==='modeled')location.assign(location.pathname+'?view=modeled');};
 $('#info').onclick=()=>$('#about').showModal();$('#about .close').onclick=$('#back').onclick=()=>$('#about').close();$('#about').addEventListener('click',e=>{if(e.target===$('#about')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
 addEventListener('keydown',e=>{if(['INPUT','SELECT'].includes(e.target.tagName)||$('#about').open)return;let used=true;switch(e.key){case'ArrowLeft':target.yaw-=.09;break;case'ArrowRight':target.yaw+=.09;break;case'ArrowUp':target.pitch=clamp(target.pitch+.06,-.65,.65);break;case'ArrowDown':target.pitch=clamp(target.pitch-.06,-.65,.65);break;case'r':case'R':look('home');break;case'h':case'H':hide();break;case'+':case'=':target.fov=clamp(target.fov-3,32,80);break;case'-':target.fov=clamp(target.fov+3,32,80);break;case'Escape':$('#settings-panel').hidden=true;if(document.body.classList.contains('hidden-ui'))hide();break;default:used=false;}if(used)e.preventDefault();});addEventListener('resize',resize);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();toast('Graphics paused. Reload to reconnect.');});
}
function updateLabels(){const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),tf=Math.tan(fov*D/2);for(const l of labelSpecs){const x=Math.sin(l.yaw)*Math.cos(l.pitch),y=Math.sin(l.pitch),z=-Math.cos(l.yaw)*Math.cos(l.pitch);const localx=x*cy+z*sy,rz=-x*sy+z*cy,localy=y*cp+rz*sp,localz=-y*sp+rz*cp;const px=localx/-localz/tf/(width/height),py=localy/-localz/tf;const visible=labels&&!document.body.classList.contains('hidden-ui')&&localz<0&&Math.abs(px)<.92&&Math.abs(py)<.85;l.el.hidden=!visible;if(visible){l.el.style.left=(px+1)*width/2+'px';l.el.style.top=(1-py)*height/2+'px';}}}
function tick(ms){requestAnimationFrame(tick);if(document.hidden){last=ms;return;}const dt=Math.min((ms-last)/1000||.016,.08);last=ms;if(motion)elapsed+=dt;if(!drag&&!reduced&&Math.abs(velocity)>.00001){target.yaw+=velocity;velocity*=Math.pow(.88,dt*60);}const ease=reduced?1:1-Math.exp(-dt*9);yaw+=(target.yaw-yaw)*ease;pitch+=(target.pitch-pitch)*ease;fov+=(target.fov-fov)*ease;
 personal?.update({yaw,pitch,fov,width,height,hidden:document.body.classList.contains('hidden-ui'),dragging:drag});
 const change=Math.abs(yaw-rendered.yaw)+Math.abs(pitch-rendered.pitch)+Math.abs(fov-rendered.fov)*.02+Math.abs(night-rendered.night)>.00004;
 if(renderer){uniforms.yaw.value=yaw;uniforms.pitch.value=pitch;uniforms.tfov.value=Math.tan(fov*D/2);uniforms.night.value=night;uniforms.time.value=motion?elapsed:0;if(change||dirty||motion)renderer.render(renderer.userData.scene,renderer.userData.camera);}else if(change||dirty)renderCPU();
 if(change||dirty){updateLabels();rendered={yaw,pitch,fov,night};dirty=false;}
}
load();
