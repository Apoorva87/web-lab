// Sky, terrain, water, trees, fog and the shared light cloud.
import * as THREE from 'three';
import { U, COMMON, WORLD_VS, lightDir, rng } from './gl.js';
import { terrainInfo, cover, clamp } from './geo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- sky dome ---------- */
export function buildSky(scene, skyTex) {
  const geo = new THREE.SphereGeometry(45000, 64, 32);
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }`,
    fragmentShader: COMMON + /* glsl */`
      varying vec3 vDir;
      void main(){
        vec3 d=normalize(vDir);
        vec2 uv=skyUV(d);
        // Derivatives that ignore the wrap in u, so there is no seam behind the viewer.
        float ur=uv.x; vec2 dx=vec2(dFdx(ur),dFdx(uv.y)), dy=vec2(dFdy(ur),dFdy(uv.y));
        dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5);
        vec3 raw=textureGrad(uSky, uv, dx, dy).rgb;
        vec3 c=gradeSky(raw);
        if(d.y<0.){ c=mix(c, haze(d)*.85, smoothstep(0.,-.06,d.y)); }
        float sd=max(dot(d,uSun),0.);
        c+=(vec3(1.,.62,.3)*pow(sd,900.)*.9 + vec3(1.,.7,.4)*pow(sd,40.)*.22 + vec3(2.6,2.2,1.6)*smoothstep(.99993,.99997,sd))*uSunK;
        // Stars show through the blue gaps between clouds; the moon sits low in the east.
        if(uStars>0. && d.y>0.){
          float gap=smoothstep(.04,.2,raw.b-raw.r)*smoothstep(.0,.25,d.y);
          vec2 sp=vec2(atan(d.x,-d.z)*180., asin(d.y)*180.);
          vec2 id=floor(sp); float h=hash(id);
          float star=step(.985,h)*smoothstep(.45,.0,length(fract(sp)-.5))*(.5+.5*sin(uTime*2.+h*60.));
          c+=vec3(.9,.95,1.)*star*gap*uStars*1.6;
        }
        if(uMoonK>0.){
          float md=max(dot(d,normalize(uMoon)),0.);
          c+=vec3(.75,.82,1.)*(smoothstep(.99985,.99993,md)*2.2 + pow(md,600.)*.35 + pow(md,30.)*.06)*uMoonK;
        }
        gl_FragColor=vec4(c,1.);
      }`
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.renderOrder = -10; sky.frustumCulled = false;
  scene.add(sky);
  return { geo, mat };
}

/* ---------- terrain ---------- */
const TERRAIN_VS = /* glsl */`
  attribute vec2 aCover; varying vec3 vW, vN; varying vec2 vCov;
  void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normal; vCov=aCover; gl_Position=projectionMatrix*viewMatrix*w; }`;
const TERRAIN_FS = COMMON + /* glsl */`
  varying vec3 vW, vN; varying vec2 vCov;
  const vec2 MA=vec2(160.,-620.), MD=vec2(.5247,-.8513);
  // Distance to the nearest street centre line, for either of the city's two grids.
  float street(vec2 p, out float avenue){
    vec2 r=p-MA; bool soma=(MD.x*r.y-MD.y*r.x)>0. && p.x>-350. && p.y<700.;
    vec2 g; vec3 B;
    if(soma){ g=vec2(dot(r,MD),dot(r,vec2(-MD.y,MD.x))); B=vec3(170.,120.,26.); }
    else { g=p; B=vec3(125.,92.,20.); }
    vec2 dd=abs(fract(g/B.xy+.5)-.5)*B.xy;
    float m=abs(MD.x*r.y-MD.y*r.x); float along=dot(r,MD);
    avenue=(1.-smoothstep(14.,26.,m))*step(-50.,along)*step(along,2800.);
    return min(min(dd.x,dd.y)-B.z*.5, m-22.);
  }
  void main(){
    CLIP_REFLECTION(vW)
    vec3 n=normalize(vN);
    float dist=length(vW-cameraPosition);
    float near=smoothstep(5000.,500.,dist);
    vec2 q=vW.xz*.035; float e=.5;
    vec2 gr=vec2(noise(q+vec2(e,0.))-noise(q-vec2(e,0.)), noise(q+vec2(0.,e))-noise(q-vec2(0.,e)));
    vec2 q2=vW.xz*.16;
    gr+=.45*vec2(noise(q2+vec2(e,0.))-noise(q2-vec2(e,0.)), noise(q2+vec2(0.,e))-noise(q2-vec2(0.,e)))*near;
    n=normalize(n+vec3(gr.x,0.,gr.y)*.55*(.35+.65*near)*(1.-vCov.x*.8));
    float slope=1.-n.y, h=vW.y;
    float n1=fbm(vW.xz*.0035), n2=noise(vW.xz*.045), n3=noise(vW.xz*.0013+7.);
    vec3 green=mix(vec3(.13,.21,.09), vec3(.22,.30,.12), n2);
    vec3 gold=mix(vec3(.46,.40,.19), vec3(.58,.48,.24), n2);
    vec3 col=mix(green, gold, smoothstep(.42,.68,n1+(n3-.5)*.4));
    col=mix(col, vec3(.15,.18,.10), smoothstep(.5,.72,noise(vW.xz*.0045+3.))*.7);     // chaparral
    vec3 rock=mix(vec3(.34,.30,.27), vec3(.52,.46,.40), noise(vW.xz*vec2(.02,.09)));
    col=mix(col, rock, smoothstep(.30,.52,slope+(n2-.5)*.25));
    col=mix(col, vec3(.66,.58,.46), smoothstep(5.,1.2,h)*(1.-vCov.x)*(1.-smoothstep(.3,.5,slope)));
    col=mix(col, mix(vec3(.05,.10,.06),vec3(.09,.15,.08),n2), vCov.y*.9);
    vec3 glow=vec3(0.);
    if(vCov.x>.01){
      float avenue; float sdist=street(vW.xz, avenue);
      float w=fwidth(sdist)+.5;
      float road=1.-smoothstep(-w,w,sdist);
      vec3 yard=mix(vec3(.17,.20,.13), vec3(.25,.24,.26), n2);
      vec3 urb=mix(yard, vec3(.075,.075,.09), road);
      col=mix(col, urb, vCov.x);
      float lamp=road*(.55+.45*noise(vW.xz*.07))*smoothstep(9000.,300.,dist);
      glow=vec3(1.,.6,.28)*(lamp*.32+avenue*.5)*vCov.x*uLightsK;
    }
    col=mix(col, vec3(.09,.12,.12), smoothstep(0.,-4.,h));
    float ao=mix(.7,1.,smoothstep(-20.,40.,h));
    vec3 c=shade(col, n, vW, ao);
    // Low sun: lit grass glows gold at the rim of each hill.
    c+=SUNC*.18*pow(max(dot(n,uLight),0.),3.)*sunVis(vW)*(1.-vCov.x)*(1.-vCov.y*.6);
    c+=glow;
    gl_FragColor=vec4(atmos(c,vW),1.);
  }`;

export function buildTerrain(scene, LOW) {
  const step = LOW ? 40 : 20;
  const X0 = -6400, X1 = 8000, Z0 = -8600, Z1 = 3800;
  const nx = Math.round((X1 - X0) / step) + 1, nz = Math.round((Z1 - Z0) / step) + 1;
  const H = new Float32Array(nx * nz), cov = new Float32Array(nx * nz * 2);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = X0 + i * step, z = Z0 + j * step, t = terrainInfo(x, z), k = j * nx + i;
    H[k] = t.h;
    if (t.d > -5) { const c = cover(x, z, t.h, t.kind, t.d); cov[k * 2] = c[0]; cov[k * 2 + 1] = c[1]; }
  }
  const hAt = (x, z) => {
    const fx = clamp((x - X0) / step, 0, nx - 1.001), fz = clamp((z - Z0) / step, 0, nz - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + nx] * (1 - u) + H[k + nx + 1] * u) * v;
  };
  // The rendered surface itself (its triangles, not the bilinear blend), for ribbons laid on the ground.
  const meshAt = (x, z) => {
    const fx = clamp((x - X0) / step, 0, nx - 1.001), fz = clamp((z - Z0) / step, 0, nz - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
    return u + v < 1 ? H[k] + (H[k + 1] - H[k]) * u + (H[k + nx] - H[k]) * v
      : H[k + nx + 1] + (H[k + nx] - H[k + nx + 1]) * (1 - u) + (H[k + 1] - H[k + nx + 1]) * (1 - v);
  };
  const inside = (x, z) => x >= X0 && x <= X1 && z >= Z0 && z <= Z1;

  // Near terrain mesh
  {
    const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      pos[k * 3] = X0 + i * step; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = Z0 + j * step;
      const hl = H[j * nx + Math.max(0, i - 1)], hr = H[j * nx + Math.min(nx - 1, i + 1)];
      const hd = H[Math.max(0, j - 1) * nx + i], hu = H[Math.min(nz - 1, j + 1) * nx + i];
      const ax = hl - hr, az = hd - hu, l = Math.hypot(ax, 2 * step, az);
      nor[k * 3] = ax / l; nor[k * 3 + 1] = 2 * step / l; nor[k * 3 + 2] = az / l;
    }
    const idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let p = 0;
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      idx[p++] = a; idx[p++] = c; idx[p++] = b; idx[p++] = b; idx[p++] = c; idx[p++] = d;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('aCover', new THREE.BufferAttribute(cov, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    scene.add(new THREE.Mesh(geo, terrainMat()));
  }
  // Far terrain ring, coarse, with a hole where the near mesh is.
  {
    const fs = LOW ? 420 : 300, FX0 = -36000, FX1 = 38000, FZ0 = -40000, FZ1 = 30000;
    const fnx = Math.round((FX1 - FX0) / fs) + 1, fnz = Math.round((FZ1 - FZ0) / fs) + 1;
    const pos = new Float32Array(fnx * fnz * 3), cv = new Float32Array(fnx * fnz * 2);
    for (let j = 0; j < fnz; j++) for (let i = 0; i < fnx; i++) {
      const x = FX0 + i * fs, z = FZ0 + j * fs, k = j * fnx + i, t = terrainInfo(x, z);
      pos[k * 3] = x; pos[k * 3 + 1] = (inside(x, z) ? hAt(x, z) : t.h) - 2; pos[k * 3 + 2] = z;
      if (t.d > 0) { const c = cover(x, z, t.h, t.kind, t.d); cv[k * 2] = c[0] * .6; cv[k * 2 + 1] = c[1]; }
    }
    const idx = [];
    for (let j = 0; j < fnz - 1; j++) for (let i = 0; i < fnx - 1; i++) {
      const x = FX0 + i * fs, z = FZ0 + j * fs;
      if (x >= X0 + step && x + fs <= X1 - step && z >= Z0 + step && z + fs <= Z1 - step) continue;
      const a = j * fnx + i, b = a + 1, c = a + fnx, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aCover', new THREE.BufferAttribute(cv, 2));
    geo.setIndex(idx); geo.computeVertexNormals(); geo.computeBoundingSphere();
    scene.add(new THREE.Mesh(geo, terrainMat()));
  }

  // Height texture (water depth, fog) and the sunline: the altitude above which the low sun is visible.
  const half = v => THREE.DataUtils.toHalfFloat(v);
  const hData = new Uint16Array(nx * nz);
  for (let k = 0; k < H.length; k++) hData[k] = half(H[k]);
  const heightTex = new THREE.DataTexture(hData, nx, nz, THREE.RedFormat, THREE.HalfFloatType);
  heightTex.magFilter = heightTex.minFilter = THREE.LinearFilter; heightTex.needsUpdate = true;

  const cs = step * 2, cnx = Math.ceil(nx / 2), cnz = Math.ceil(nz / 2);
  const coarse = new Float32Array(cnx * cnz);
  const sData = new Uint16Array(nx * nz);
  const sunTex = new THREE.DataTexture(sData, nx, nz, THREE.RedFormat, THREE.HalfFloatType);
  sunTex.magFilter = sunTex.minFilter = THREE.LinearFilter;
  // March from every cell toward the light; the highest blocker sets the sunline.
  function computeSunline(dir) {
    const az = Math.atan2(dir.x, -dir.z), sx = Math.sin(az), sz = -Math.cos(az);
    const tanE = Math.tan(Math.max(Math.asin(dir.y), 1.5 * Math.PI / 180)), rs = cs * 1.5, maxT = Math.min(7000, 900 / tanE);
    for (let j = 0; j < cnz; j++) for (let i = 0; i < cnx; i++) {
      const x = X0 + i * cs, z = Z0 + j * cs;
      let line = hAt(x, z);
      for (let t = rs; t < maxT; t += rs) {
        const px = x + sx * t, pz = z + sz * t;
        if (!inside(px, pz)) break;
        const need = hAt(px, pz) - t * tanE;
        if (need > line) line = need;
      }
      coarse[j * cnx + i] = line;
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const fx = Math.min(i / 2, cnx - 1.001), fz = Math.min(j / 2, cnz - 1.001), a = fx | 0, b = fz | 0, u = fx - a, v = fz - b, k = b * cnx + a;
      sData[j * nx + i] = half((coarse[k] * (1 - u) + coarse[k + 1] * u) * (1 - v) + (coarse[k + cnx] * (1 - u) + coarse[k + cnx + 1] * u) * v);
    }
    sunTex.needsUpdate = true;
  }
  computeSunline(lightDir);

  U.uHeight.value = heightTex; U.uSunline.value = sunTex;
  U.uBox.value.set(X0 - step / 2, Z0 - step / 2, 1 / (nx * step), 1 / (nz * step));
  const sunlineAt = (x, z) => {
    if (!inside(x, z)) return -1e4;
    const fx = clamp((x - X0) / cs, 0, cnx - 1.001), fz = clamp((z - Z0) / cs, 0, cnz - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * cnx + i;
    return (coarse[k] * (1 - u) + coarse[k + 1] * u) * (1 - v) + (coarse[k + cnx] * (1 - u) + coarse[k + cnx + 1] * u) * v;
  };
  const coverAt = (x, z) => {
    if (!inside(x, z)) return [0, 0];
    const i = Math.round((x - X0) / step), j = Math.round((z - Z0) / step), k = (j * nx + i) * 2;
    return [cov[k], cov[k + 1]];
  };
  return { hAt, meshAt, inside, sunlineAt, coverAt, computeSunline, bounds: { X0, X1, Z0, Z1 } };
}
function terrainMat() {
  return new THREE.ShaderMaterial({ uniforms: U, vertexShader: TERRAIN_VS, fragmentShader: TERRAIN_FS });
}

/* ---------- water ---------- */
const WATER_FS = COMMON + /* glsl */`
      uniform sampler2D uReflTex; uniform mat4 uReflMat; uniform float uHasRefl, uLevel, uWave;
      uniform vec4 uBoatA[5], uBoatB[5];   // per boat: transom x, z, heading, beam / wake length, strength, hull length
      varying vec3 vW;
      vec2 grad(vec2 p, float e){ return vec2(noise(p+vec2(e,0.))-noise(p-vec2(e,0.)), noise(p+vec2(0.,e))-noise(p-vec2(0.,e))); }
      // Kelvin wakes: two arms at about 19.5 degrees plus the churned water behind the hull.
      float wakes(vec2 p, float px){
        float w=0.;
        for(int i=0;i<5;i++){
          vec4 A=uBoatA[i], B=uBoatB[i];
          if(B.y<=0.) continue;
          vec2 f=vec2(sin(A.z),-cos(A.z)), d=p-A.xy;
          float a=-dot(d,f), b=dot(d,vec2(-f.y,f.x));
          if(a<-B.z || a>B.x || abs(b)>A.w+a*.4+px*3.) continue;
          float aa=max(a,0.), t=aa/B.x, fade=(1.-t)*(1.-t)*(1.-t);
          float arm=abs(b)-A.w*.45-aa*.36, aw0=.5+aa*.02, aw=max(aw0,px);
          float dash=smoothstep(.22,.62,noise(vec2(aa*.09-uTime*.9,b*.3)));      // crests break into segments
          float arms=exp(-arm*arm/(aw*aw))*aw0/aw*dash*smoothstep(0.,A.w,aa);
          float cw0=A.w*.38+aa*.035, cw=max(cw0,px);
          float churn=noise(vec2(aa*.12-uTime*1.3,b*.35))*noise(vec2(aa*.05,b*.12+uTime*.2));
          float core=exp(-b*b/(cw*cw))*cw0/cw*smoothstep(-B.z,-B.z*.6,a)*smoothstep(.03,.32,churn)*(1.-t*.5);
          w+=(arms*.95+core*1.05)*fade*B.y;
        }
        return clamp(w,0.,1.);
      }
      vec2 waveGrad(vec2 p, float t, float calm){
        vec2 g=vec2(0.); float e=.35;
        vec2 o1=vec2(t*.05,t*.03), o2=vec2(-t*.07,t*.05), o3=vec2(t*.13,-t*.11);
        vec2 a=p*.006+o1, b=p*.021+o2, c=p*.07+o3;
        g+=vec2(noise(a+vec2(e,0.))-noise(a-vec2(e,0.)), noise(a+vec2(0.,e))-noise(a-vec2(0.,e)))*.9;
        g+=vec2(noise(b+vec2(e,0.))-noise(b-vec2(e,0.)), noise(b+vec2(0.,e))-noise(b-vec2(0.,e)))*.6;
        g+=vec2(noise(c+vec2(e,0.))-noise(c-vec2(e,0.)), noise(c+vec2(0.,e))-noise(c-vec2(0.,e)))*.35*calm;
        return g;
      }
      void main(){
        vec3 V=vW-cameraPosition; float dist=length(V); vec3 v=V/dist;
        float depth=uLevel-groundAt(vW.xz);
        float calm=smoothstep(7000.,400.,dist), sea=step(.5,uWave);
        // Wind slicks: broad patches where the surface is glassier, as seen from the air.
        float slick=mix(1., .5+.7*smoothstep(.3,.72,noise(vW.xz*.0009+vec2(uTime*.003,0.))), sea);
        // The open Pacific, west of the city, carries a long swell.
        float ocean=sea*smoothstep(-2300.,-3400.,vW.x)*smoothstep(-2900.,-1700.,vW.z);
        vec2 g=waveGrad(vW.xz, uTime, calm)*(.25+.75*calm)*uWave*slick;
        float near=smoothstep(1100.,80.,dist);
        g+=grad(vW.xz*.21+vec2(uTime*.32,-uTime*.26),.35)*.32*near*sea;
        vec2 kd=normalize(vec2(1.,.32));
        float ph=dot(vW.xz,kd)*.011-uTime*.6+noise(vW.xz*.0021)*2.4;
        g+=kd*cos(ph)*(.5+.25*sin(ph*.37))*ocean*(.35+.65*calm);
        vec3 n=normalize(vec3(g.x*.55, 1., g.y*.55));
        vec3 r=reflect(v,n); r.y=abs(r.y);
        float fres=.03+.97*pow(1.-max(dot(-v,n),0.),5.);
        vec3 refl;
        if(uHasRefl>.5){
          vec4 a=uReflMat*vec4(vW,1.);
          vec2 vh=normalize(V.xz);
          vec4 b=uReflMat*vec4(vW+vec3(vh.x,0.,vh.y)*40.,1.);
          vec2 uv=a.xy/a.w, along=normalize(b.xy/b.w-uv);
          float reach=smoothstep(80.,1800.,dist);                  // close water ripples less, streaks less
          uv+=vec2(g.x,g.y)*.008*(.25+.75*reach);
          vec3 acc=vec3(0.); float ws=0.;
          for(int i=0;i<7;i++){
            float o=(float(i)/6.-.35)*.04*(.12+.88*reach)*(1.+abs(g.x)*1.5);
            float w=1.-abs(float(i)/6.-.35);
            acc+=texture2D(uReflTex, uv+along*o).rgb*w; ws+=w;
          }
          refl=acc/ws;
        } else refl=skyLod(r,3.);
        float lit=sunVis(vW);
        vec3 body=mix(vec3(.05,.14,.15), vec3(.015,.05,.09), smoothstep(1.,22.,depth));
        body*=.85+.3*noise(vW.xz*.0006)*sea;                       // currents and plankton
        body=mix(body, vec3(.012,.045,.10), ocean*.6);
        body*=ambient(vec3(0.,1.,0.))*1.4+SUNC*.08*lit;
        vec3 c=mix(body, refl, fres);
        float sp=max(dot(r,uSun),0.);
        c+=SUNC*(pow(sp,900.)*9.+pow(sp,90.)*.55+pow(sp,12.)*.08)*lit*uSunK;
        float mp=max(dot(r,normalize(uMoon)),0.);
        c+=vec3(.7,.8,1.)*(pow(mp,500.)*4.+pow(mp,40.)*.2)*uMoonK;
        // Surf on shallow, ocean-facing shores.
        float shore=smoothstep(7.,.5,depth)*step(.05,depth);
        float band=sin(depth*1.3-uTime*1.4+noise(vW.xz*.05)*6.)*.5+.5;
        float foam=shore*smoothstep(.55,.95,band*noise(vW.xz*.08+uTime*.1)*1.6)*(.4+.6*smoothstep(-3500.,-2200.,-vW.x-0.*vW.z));
        foam+=smoothstep(1.4,.3,depth)*step(.05,depth)*.5;
        // Whitecaps: sparse, short-lived crests, more of them out on the ocean.
        float caps=0., wk=0.;
        if(sea>.5){
          vec2 wd=vec2(dot(vW.xz,kd), dot(vW.xz,vec2(-kd.y,kd.x)));                    // along / across the wind
          float crest=noise(wd*vec2(.035,.11)+vec2(-uTime*.3,0.))*noise(vW.xz*.012+vec2(uTime*.02,-uTime*.012));
          caps=smoothstep(.36+.1*(1.-ocean),.56,crest)*smoothstep(.35,.8,noise(wd*vec2(.05,.16)+uTime*.25));
          caps*=smoothstep(4.,15.,depth)*smoothstep(5500.,250.,dist)*(.35+.65*ocean)*(1.3-slick*.4);
          wk=wakes(vW.xz, dist*.0011);
        }
        vec3 foamC=vec3(.85,.82,.8)*(ambient(vec3(0.,1.,0.))*1.3+SUNC*.5*lit);
        c=mix(c, foamC, clamp(foam*calm,0.,1.)*sea);
        c=mix(c, foamC*.62, clamp(caps*.65,0.,.8)*sea);              // open-water foam sits lower in tone
        c=mix(c, foamC*.74, clamp(wk*.9,0.,.85)*sea);
        gl_FragColor=vec4(atmos(c,vW),1.);
      }`;
export function waterMaterial(level = 0, wave = 1) {
  const uniforms = { ...U, uReflTex: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uHasRefl: { value: 0 }, uLevel: { value: level }, uWave: { value: wave },
    uBoatA: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, uBoatB: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) } };
  return new THREE.ShaderMaterial({ uniforms, vertexShader: WORLD_VS, fragmentShader: WATER_FS });
}
export function buildWater(scene, LOW) {
  const mat = waterMaterial(0), uniforms = mat.uniforms;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(140000, 140000).rotateX(-Math.PI / 2), mat);
  water.renderOrder = 1;
  scene.add(water);
  return { water, uniforms };
}

/* ---------- light cloud ---------- */
// Every lamp, window glow, beacon and car is one point. aMove: (dx,dy,dz,speed) for traffic;
// aKind: 0 steady, 1 Bay Lights pattern, 2 blinking beacon.
export function lightCloud() {
  const L = { pos: [], col: [], size: [], move: [], kind: [] };
  const r = rng(77);
  const add = (x, y, z, c, size, move, kind = 0) => {
    L.pos.push(x, y, z); L.col.push(c[0], c[1], c[2]); L.size.push(size * (.8 + r() * .4));
    L.move.push(...(move || [0, 0, 0, 0])); L.kind.push(kind + r() * .99);
  };
  const build = scene => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(L.pos, 3));
    geo.setAttribute('aCol', new THREE.Float32BufferAttribute(L.col, 3));
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(L.size, 1));
    geo.setAttribute('aMove', new THREE.Float32BufferAttribute(L.move, 4));
    geo.setAttribute('aKind', new THREE.Float32BufferAttribute(L.kind, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        uniform float uTime, uPx, uRefl, uReflY, uLightsK;
        attribute vec3 aCol; attribute float aSize, aKind; attribute vec4 aMove; varying vec3 vCol;
        void main(){
          vec3 p=position; float k=floor(aKind), ph=fract(aKind);
          if(aMove.w>0.) p+=aMove.xyz*fract(uTime*aMove.w+ph);
          vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
          float d=-mv.z, px=aSize*uPx/d;
          gl_PointSize=clamp(px,1.8,28.);
          float b=1.;
          if(k>.5 && k<1.5){ float s=p.x*.011+p.z*.007; b=.25+.95*pow(.5+.5*sin(s*3.-uTime*1.1+sin(p.y*.05+uTime*.4)*2.),3.); }
          if(k>1.5){ b=step(.55,fract(uTime*.6+ph))*1.4; }
          vCol=aCol*b*(.3+.7*exp(-d*.00006))*min(1.,px/1.4+.4)*(k>1.5 ? max(uLightsK,.7) : uLightsK);
          if(uRefl>.5 && p.y<uReflY) vCol=vec3(0.);
        }`,
      fragmentShader: `varying vec3 vCol; void main(){ vec2 q=gl_PointCoord-.5; float a=smoothstep(.5,0.,length(q)); gl_FragColor=vec4(vCol*a*a*1.8,1.); }`
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = 6; mat.userData.points = pts;
    scene.add(pts);
    return mat;
  };
  return { add, build, count: () => L.size.length };
}
export const WARM = [1, .6, .27], SODIUM = [1, .52, .18], WHITE = [1, .9, .76], COOL = [.75, .88, 1], RED = [1, .14, .08];

/* ---------- trees ---------- */
const TREE_VS = /* glsl */`
  uniform float uTime;
  attribute vec3 aTint;
  varying vec3 vW, vN, vTint; varying float vUp;
  void main(){
    vec3 p=position;
    vec4 o=instanceMatrix*vec4(0.,0.,0.,1.);
    float sway=sin(uTime*1.3+o.x*.05+o.z*.07)*.06*(p.y+1.);
    p.x+=sway; p.z+=sway*.6;
    vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);
    vW=w.xyz; vN=normalize(mat3(instanceMatrix)*normal); vTint=aTint; vUp=position.y*.5+.5;
    gl_Position=projectionMatrix*viewMatrix*w;
  }`;
const TREE_FS = COMMON + /* glsl */`
  varying vec3 vW, vN, vTint; varying float vUp;
  void main(){
    CLIP_REFLECTION(vW)
    vec3 n=normalize(vN);
    vec3 V=normalize(cameraPosition-vW);
    float lum=.75+.5*noise(vW.xz*.9+vW.y*.7);
    vec3 base=vTint*lum;
    float ao=mix(.45,1.,vUp);
    vec3 c=shade(base,n,vW,ao);
    float vis=sunVis(vW);
    // Back-lit canopies glow at the edges when you look toward the sun.
    float rim=pow(1.-max(dot(n,V),0.),2.5)*max(dot(-V,uLight),0.);
    c+=SUNC*vec3(.9,.8,.35)*rim*.55*vis;
    gl_FragColor=vec4(atmos(c,vW),1.);
  }`;
// Round normals so low-poly canopies shade like soft balls of leaves.
function roundNormals(g, cx = 0, cy = 0, cz = 0) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) - cx, y = p.getY(i) - cy, z = p.getZ(i) - cz, l = Math.hypot(x, y * .6, z) || 1;
    n.setXYZ(i, x / l, (y * .6) / l + .25, z / l);
  }
  n.needsUpdate = true;
  return g;
}
function treeGeometries() {
  const blob = roundNormals(new THREE.IcosahedronGeometry(1, 1));
  const pine = roundNormals(new THREE.ConeGeometry(1, 2.6, 7, 3).translate(0, .3, 0));
  // A clump of three canopies: woodland reads as forest instead of dots.
  const parts = [[0, 0, 0, 1], [.95, -.2, .45, .78], [-.6, -.25, -.8, .84], [.2, -.3, -.95, .62]].map(([x, y, z, s]) => {
    const g = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().scale(s, s * .85, s).translate(x, y, z);
    return roundNormals(g, x, y, z);
  });
  const clump = mergeGeometries(parts);
  return { blob, pine, clump };
}
export function buildTrees(scene, list, LOW) {
  // list: [{x, y, z, s, kind (0 round, 1 umbrella cypress, 2 pine), tint:[r,g,b]}]
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: TREE_VS, fragmentShader: TREE_FS });
  const { blob, pine, clump } = treeGeometries();
  const tiles = new Map(), T = 1800;
  for (const t of list) {
    const key = `${Math.floor(t.x / T)},${Math.floor(t.z / T)},${t.kind === 2 ? 1 : t.kind === 3 ? 2 : 0}`;
    (tiles.get(key) ?? tiles.set(key, []).get(key)).push(t);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const [key, arr] of tiles) {
    const geo = (key.endsWith(',1') ? pine : key.endsWith(',2') ? clump : blob).clone();
    const mesh = new THREE.InstancedMesh(geo, mat, arr.length);
    const tint = new Float32Array(arr.length * 3);
    arr.forEach((t, i) => {
      q.setFromAxisAngle(up, t.x * .37 + t.z * .11);
      if (t.kind === 1) s.set(t.s * 1.35, t.s * .7, t.s * 1.35); else if (t.kind === 2) s.set(t.s * .55, t.s, t.s * .55); else s.set(t.s, t.s * .9, t.s);
      p.set(t.x, t.y + (t.kind === 2 ? t.s * .9 : t.s * .55), t.z);
      mesh.setMatrixAt(i, m.compose(p, q, s));
      tint.set(t.tint, i * 3);
    });
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
    mesh.computeBoundingSphere();
    mesh.layers.set(2);
    scene.add(mesh);
  }
}

/* ---------- fog banks ---------- */
// Stacked translucent slices that drift; they thin out where hills rise through them.
export function buildFog(scene, banks) {
  for (const b of banks) for (let k = 0; k < b.layers; k++) {
    const y = b.y + k * b.gap;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uA: { value: b.a * (1 - k / (b.layers + 1)) }, uC: { value: new THREE.Vector4(b.x, b.z, b.w / 2, b.d / 2) },
        uY: { value: y }, uK: { value: k * 13.7 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: WORLD_VS,
      fragmentShader: COMMON + /* glsl */`
        uniform float uA, uY, uK; uniform vec4 uC; varying vec3 vW;
        void main(){
          CLIP_REFLECTION(vW)
          vec2 e=(vW.xz-uC.xy)/uC.zw;
          float edge=smoothstep(1.,.35,length(e));
          vec2 p=vW.xz*.0009+vec2(uTime*.010,uTime*.004)+uK;
          float n=fbm(p)*.75+fbm(p*3.1-uTime*.006)*.35;
          float ground=groundAt(vW.xz);
          float hug=smoothstep(uY+30.,uY-140.,ground)*(.6+.4*noise(vW.xz*.004));   // thins where hills rise through
          float a=smoothstep(.45,.85,n*(.5+.6*edge))*edge*hug;
          vec3 v=vW-cameraPosition; float dist=length(v);
          a*=smoothstep(120.,900.,dist);
          float lit=sunVis(vW+vec3(0.,25.,0.));
          vec3 c=mix(ambient(vec3(0.,1.,0.))*1.35+vec3(.05), SUNC*.82+vec3(.02,.03,.08), lit*(.35+.65*smoothstep(.5,.85,n))*min(1.,length(SUNC)));
          gl_FragColor=vec4(mix(c,haze(v),.3), a*uA);
        }`
    });
    const me = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.d).rotateX(-Math.PI / 2), mat);
    me.position.set(b.x, y, b.z); me.renderOrder = 5;
    scene.add(me);
  }
}
