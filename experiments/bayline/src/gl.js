// Shared uniforms, GLSL helpers and materials. Every world shader lights itself the same
// way: a low gold sun that is blocked by hills (the "sunline" map), a blue sky ambient,
// and haze whose colour is read from the painted sky at the horizon.
import * as THREE from 'three';

const deg = Math.PI / 180;
export const SUN_AZ = -72 * deg;       // where the painted sun sits, west-north-west
export const SUN_EL = 2.6 * deg;
export const LIGHT_EL = 7.5 * deg;     // a touch higher for shading, so hilltops catch it
const dirFrom = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
export const sunDir = dirFrom(SUN_AZ, SUN_EL);
export const lightDir = dirFrom(SUN_AZ, LIGHT_EL);
export const SKY_U_SUN = 550 / 1774;   // the sun's column in the sky painting

export { dirFrom };
export const U = {
  uSun: { value: sunDir.clone() }, uLight: { value: lightDir.clone() }, uTime: { value: 0 },
  uSky: { value: null }, uSkyU: { value: SKY_U_SUN }, uSunAz: { value: SUN_AZ },
  uSunline: { value: null }, uHeight: { value: null }, uBox: { value: new THREE.Vector4(0, 0, 1, 1) },
  uRefl: { value: 0 }, uReflY: { value: 0 }, uFogK: { value: 1 },
  // Time of day: light colours, how the painted sky is graded, and how many lamps are on.
  uSunC: { value: new THREE.Vector3(1.55, .86, .47) }, uAmbLo: { value: new THREE.Vector3(.12, .11, .15) },
  uAmbHi: { value: new THREE.Vector3(.30, .37, .62) }, uLightsK: { value: 1 }, uSkyGrade: { value: new THREE.Vector4(1, 1, 1, 1) },
  uSkySat: { value: 1 }, uSunK: { value: 1 }, uStars: { value: 0 }, uMoon: { value: dirFrom(120 * deg, 30 * deg) }, uMoonK: { value: 0 }
};

export const COMMON = /* glsl */`
  uniform vec3 uSun, uLight; uniform float uTime, uSkyU, uSunAz, uRefl, uReflY, uFogK;
  uniform sampler2D uSky, uSunline, uHeight; uniform vec4 uBox;
  uniform vec3 uSunC, uAmbLo, uAmbHi, uMoon; uniform vec4 uSkyGrade; uniform float uLightsK, uSkySat, uSunK, uStars, uMoonK;
  #define SUNC uSunC
  #define PI 3.14159265
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.; a*=.5; } return s; }
  float fbm3(vec2 p){ float a=.5, s=0.; for(int i=0;i<3;i++){ s+=a*noise(p); p=p*2.03+17.; a*=.5; } return s; }
  // The sky painting is an equirectangular strip from the horizon (v=0) to ~84 degrees up.
  vec2 skyUV(vec3 d){
    d=normalize(d);
    float u=uSkyU+(atan(d.x,-d.z)-uSunAz)/(2.*PI);
    float el=asin(clamp(d.y,-1.,1.))*(180./PI);
    return vec2(u, clamp(el/83.6,.002,.998));
  }
  vec3 gradeSky(vec3 c){ float l=dot(c,vec3(.299,.587,.114)); return mix(vec3(l),c,uSkySat)*uSkyGrade.rgb*uSkyGrade.a; }
  vec3 skyLod(vec3 d, float lod){ return gradeSky(textureLod(uSky, skyUV(d), lod).rgb); }
  vec3 haze(vec3 d){ vec2 uv=skyUV(d); return gradeSky(textureLod(uSky, vec2(uv.x,.03), 5.).rgb); }
  // 1 where the low sun reaches, 0 in the shadow of the hills.
  float sunVis(vec3 w){
    vec2 uv=(w.xz-uBox.xy)*uBox.zw;
    if(any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.)))) return 1.;
    float line=texture2D(uSunline, uv).r;
    return smoothstep(line-4., line+14., w.y);
  }
  float groundAt(vec2 xz){
    vec2 uv=(xz-uBox.xy)*uBox.zw;
    if(any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.)))) return -30.;
    return texture2D(uHeight, uv).r;
  }
  vec3 ambient(vec3 n){ return mix(uAmbLo, uAmbHi, n.y*.5+.5); }
  vec3 shade(vec3 base, vec3 n, vec3 w, float ao){
    float ndl=max(dot(n,uLight),0.);
    return base*(ambient(n)*ao + SUNC*ndl*sunVis(w));
  }
  // Aerial perspective: distance and low altitude both thicken the haze.
  vec3 atmos(vec3 c, vec3 w){
    vec3 v=w-cameraPosition; float d=length(v);
    float hf=exp(-max(w.y,0.)*.0016);
    float f=1.-exp(-d*(.000034+.00007*hf)*uFogK);
    float toSun=pow(max(dot(normalize(v.xz),normalize(uSun.xz)),0.),4.);
    vec3 hz=mix(haze(v)*vec3(.82,.84,1.02), haze(v)*1.12, toSun);   // bluer away from the sun
    return mix(c, hz, clamp(f,0.,.94));
  }
  // Called first in every world fragment shader: a reflection pass only draws above its mirror
  // plane (the bay at y=0, or a raised lake such as the Palace lagoon).
  #define CLIP_REFLECTION(w) if(uRefl>.5 && (w).y<uReflY-.5) discard;
`;

export const WORLD_VS = /* glsl */`
  varying vec3 vW;
  void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;

/* ---------- buildings, bridges and other lit solids ---------- */
// aSeed: integer part = facade type (0 plain, 1 rowhouse, 2 glass tower, 3 stone tower), fraction = random.
const LIT_VS = /* glsl */`
  attribute float aSeed; uniform float uH;
  varying vec3 vW, vN, vLN, vL, vC; varying float vSeed, vH;
  void main(){
    vec4 p=vec4(position,1.); vec3 n=normal; vec3 sc=vec3(1.); vH=uH; vSeed=aSeed;
    #ifdef USE_INSTANCING
      sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      n=mat3(instanceMatrix)*(n/(sc*sc)); p=instanceMatrix*p; vH=sc.y;
    #endif
    vLN=normal; vL=position*sc;
    vC=vec3(1.);
    #ifdef USE_COLOR
      vC*=color;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vC*=instanceColor;
    #endif
    vec4 w=modelMatrix*p; vW=w.xyz; vN=mat3(modelMatrix)*n;
    gl_Position=projectionMatrix*viewMatrix*w;
  }`;
const LIT_FS = COMMON + /* glsl */`
  uniform vec3 uColor; uniform float uEmis, uFlat, uFlute, uGlow;
  varying vec3 vW, vN, vLN, vL, vC; varying float vSeed, vH;
  void main(){
    CLIP_REFLECTION(vW)
    vec3 base=uColor*vC, c;
    if(uFlat>.5){ gl_FragColor=vec4(atmos(base*uEmis*(.4+.6*uLightsK),vW),1.); return; }
    vec3 n=normalize(vN);
    float type=floor(vSeed+.001), sd=fract(vSeed)*37.1+.123;
    float up=vL.y+vH*.5;
    float ao=mix(.55,1.,smoothstep(0.,22.,up));
    if(uFlute>0.){   // fluted bridge towers: vertical recessed ribs
      float u=abs(vLN.x)>abs(vLN.z) ? vL.z : vL.x;
      ao*=.82+.18*smoothstep(.15,.45,abs(fract(u/uFlute)-.5));
    }
    c=shade(base,n,vW,ao);
    if(type>.5 && abs(vLN.y)<.5){
      float u=abs(vLN.x)>abs(vLN.z) ? vL.z : vL.x;
      vec3 V=normalize(cameraPosition-vW);
      if(type<1.5){                                                  // rowhouse
        vec2 g=vec2(u/3.9+.5, (up-1.)/3.3); vec2 id=floor(g), f=fract(g);
        float detail=smoothstep(1.1,.3,max(fwidth(g.x),fwidth(g.y)));
        float win=step(.22,f.x)*step(f.x,.78)*step(.28,f.y)*step(f.y,.86)*step(up,vH-2.)*step(1.,id.y);
        float lit=step(.64,hash(id+sd));
        vec3 wc=mix(vec3(1.,.58,.26),vec3(1.,.74,.44),hash(id.yx+sd))*(.8+.7*hash(id*1.3+sd));
        vec3 glass=mix(vec3(.05,.06,.1), wc*1.45*uLightsK, lit*min(1.,uLightsK*1.6));
        vec3 near=mix(c, glass, win);
        vec3 far=c+wc*.17*step(4.,vH)*uLightsK;
        c=mix(far, near, detail);
      } else {                                                       // towers
        bool glassy=type<2.5;
        vec2 cell=glassy ? vec2(3.2,3.9) : vec2(3.6,3.9);
        vec2 g=vec2(u/cell.x+.5, up/cell.y); vec2 id=floor(g), f=fract(g);
        float detail=smoothstep(1.,.3,max(fwidth(g.x),fwidth(g.y)));
        float r1=hash(id+sd), r2=hash(id.yx*1.7+sd);
        float floorLit=step(.35,hash(vec2(id.y,sd)));                // whole floors tend to be on or off
        float lit=step(.5,r1)*floorLit + step(.94,r1);
        vec3 wc=mix(vec3(1.,.68,.36),vec3(.84,.9,1.),step(.72,r2))*(.5+.8*r2);
        float crown=smoothstep(vH-9.,vH-3.,up)*(1.-smoothstep(vH-3.,vH-1.,up))*step(.78,fract(sd*3.1));
        if(glassy){
          float pane=step(.06,f.x)*step(f.x,.94)*step(.2,f.y)*step(f.y,.94);
          vec3 R=reflect(-V,n);
          float fr=.18+.82*pow(1.-max(dot(V,n),0.),4.);
          vec3 sky=skyLod(R,2.5)*(.35+.65*sunVis(vW));
          vec3 gl=mix(base*.10, sky, fr*.9)+wc*lit*1.05*uLightsK;
          vec3 near=mix(c*.75, gl, pane);
          vec3 far=mix(c*.7, mix(base*.1,sky,.35+.4*fr), .85)+wc*.42*uLightsK;
          c=mix(far, near, detail);
        } else {
          float pane=step(.25,f.x)*step(f.x,.75)*step(.3,f.y)*step(f.y,.85);
          vec3 near=mix(c, mix(vec3(.05,.06,.1), wc*1.7*uLightsK, lit), pane);
          vec3 far=c*.9+wc*.32*uLightsK;
          c=mix(far, near, detail);
        }
        c+=vec3(1.,.86,.66)*crown*.7*uLightsK;
      }
    } else if(type>.5){
      c=base*(ambient(n)*.55)*(.75+.5*noise(vW.xz*.3));            // roofs
    }
    // Floodlit structures glow warmer toward their base.
    c+=uEmis*base*(1.+uGlow*smoothstep(80.,0.,up))*(.35+.65*uLightsK);
    gl_FragColor=vec4(atmos(c,vW),1.);
  }`;
export function lit(o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uColor: { value: new THREE.Color(o.color ?? 0xffffff) }, uH: { value: o.h ?? 1 },
      uEmis: { value: o.emis ?? 0 }, uFlat: { value: o.flat ? 1 : 0 }, uFlute: { value: o.flute ?? 0 }, uGlow: { value: o.glow ?? 0 } },
    vertexShader: LIT_VS, fragmentShader: LIT_FS, vertexColors: !!o.vc, side: o.side ?? THREE.FrontSide
  });
}

/* ---------- deterministic randomness ---------- */
export function rng(seed) {
  let s = seed | 0;
  return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
