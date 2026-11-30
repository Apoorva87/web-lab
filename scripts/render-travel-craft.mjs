// Offline CPU projection of the actual Bayline craft geometry. No browser/WebGL dependency.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import * as THREE from '../experiments/bayline/assets/vendor/three.module.min.js';
const root = new URL('../',import.meta.url);
let source = await readFile(new URL('experiments/bayline/src/pilot.js',root),'utf8');
source = source.replace("from 'three'",`from '${new URL('experiments/bayline/assets/vendor/three.module.min.js',root).href}'`).replace(/^import .* from '(three\/addons\/.*|@pixiv\/three-vrm)';\n/gm,'');
// Glow sprites are omitted by the CPU renderer; avoid constructing a DOM canvas.
source = source.replace(/const glowTex = \(\(\) => \{[\s\S]*?\}\)\(\);/, 'const glowTex = new THREE.Texture();');
const {buildCraft} = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const rig=new THREE.Group(); const {craft}=buildCraft(rig); craft.rotation.set(0,0,0); rig.updateMatrixWorld(true);
const camera=new THREE.PerspectiveCamera(38,4/3,.1,50); camera.position.set(5,5,8); camera.lookAt(0,-.1,0);camera.updateMatrixWorld(true);
const triangles=[];const v=()=>new THREE.Vector3();const a=v(),b=v(),c=v(),center=v(),normal=v(),eye=v();
craft.traverse(mesh=>{
 if(!mesh.isMesh || mesh.material.isShaderMaterial || !mesh.material.color) return;
 const g=mesh.geometry, p=g.attributes.position, index=g.index;
 for(let i=0;i<(index?index.count:p.count);i+=3){
  [a,b,c].forEach((out,j)=>out.fromBufferAttribute(p,index?index.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld));
  center.copy(a).add(b).add(c).multiplyScalar(1/3);
  normal.subVectors(b,a).cross(v().subVectors(c,a)).normalize();
  eye.subVectors(camera.position,center);
  if(normal.dot(eye)<0){if(mesh.material.side!==THREE.DoubleSide)continue;normal.negate();}
  const projected=[a,b,c].map(point=>{const q=point.clone().project(camera);return [(q.x*.5+.5)*640,(-q.y*.5+.5)*480]});
  triangles.push({points:projected,depth:center.clone().applyMatrix4(camera.matrixWorldInverse).z,normal:normal.toArray(),color:mesh.material.color.toArray(),emissive:!!mesh.material.isMeshBasicMaterial});
 }
});
triangles.sort((a,b)=>a.depth-b.depth);
const out=new URL('experiments/coastline/assets/travel/',root);await mkdir(out,{recursive:true});
const json=new URL('craft-mesh.json',out);await writeFile(json,JSON.stringify(triangles));
execFileSync('python3',['-c',`import json,sys,math
from PIL import Image,ImageDraw
from pathlib import Path
p=Path(sys.argv[1]); tris=json.loads(p.read_text()); scale=3
phases={'dawn':(.88,(1,.85,.78)),'day':(1.1,(.95,1,1.04)),'golden':(.96,(1,.82,.62)),'dusk':(.8,(1,.79,.75)),'blue':(.58,(.65,.76,1)),'night':(.43,(.55,.66,1))}
for name,(exposure,tint) in phases.items():
 im=Image.new('RGBA',(640*scale,480*scale));d=ImageDraw.Draw(im)
 for t in tris:
  n=t['normal']; lum=(.43+.57*max(0,n[0]*-.5+n[1]*.8+n[2]*.3))*exposure
  if t['emissive']: lum=max(lum,.9)
  color=tuple(min(255,round(max(0,c*lum*tint[i])**(1/2.2)*255)) for i,c in enumerate(t['color']))+(255,)
  d.polygon([(round(x*scale),round(y*scale)) for x,y in t['points']],fill=color)
 im.resize((640,480),Image.Resampling.LANCZOS).save(p.parent/('craft-'+name+'.png'),optimize=True)
p.unlink()
`,json.pathname],{stdio:'inherit'});
console.log('Rendered six phase-matched craft images from Bayline geometry.');
