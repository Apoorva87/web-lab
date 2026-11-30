// Original procedural fan-art miniature. No downloaded character assets.
// Face points toward -Z; the intended hero camera sees the back from +Z.
export function createCharacter(THREE) {
  const group = new THREE.Group();
  group.name = 'Seated observer';
  const V = (x,y,z) => new THREE.Vector3(x,y,z);
  const ramp = new THREE.DataTexture(new Uint8Array([80,80,80,255,145,145,145,255,205,205,205,255,255,255,255,255]),4,1);
  ramp.magFilter=THREE.NearestFilter; ramp.minFilter=THREE.NearestFilter; ramp.needsUpdate=true;
  const mat = color => new THREE.MeshToonMaterial({color,gradientMap:ramp});
  const olive=mat('#657052'), oliveDark=mat('#454e3c'), oliveLight=mat('#778062');
  const cloth=mat('#303837'), fold=mat('#222a2a'), hair=mat('#21241f');
  const hairLight=mat('#30332a'), skin=mat('#d5ad8c'), skinShade=mat('#b48d70');
  const seam=mat('#343f32'), leather=mat('#242d2a'), sole=mat('#161d1c');
  const paper=mat('#d9ccb0'), pageEdge=mat('#b6a88c'), pencilMat=mat('#8b603c');
  const metal=new THREE.MeshStandardMaterial({color:'#a2aa91',metalness:0.45,roughness:0.65});

  function mesh(geo, material, pos, scale, parent=group) {
    const o=new THREE.Mesh(geo,material); if(pos)o.position.copy(pos); if(scale)o.scale.copy(scale);
    o.castShadow=true; o.receiveShadow=true; parent.add(o); return o;
  }
  function ball(p,s,m=cloth,parent=group) {return mesh(new THREE.SphereGeometry(1,20,14),m,V(...p),V(...s),parent);}
  function box(p,s,m,parent=group) {return mesh(new THREE.BoxGeometry(...s),m,V(...p),null,parent);}
  function tube(points,r,m,parent=group) {
    return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>V(...p))),Math.max(12,points.length*5),r,6,false),m,null,null,parent);
  }
  function limb(a,b,r1,r2,m,parent=group) {
    const va=V(...a),vb=V(...b),d=vb.clone().sub(va);
    const o=mesh(new THREE.CylinderGeometry(r2,r1,d.length(),16),m,va.clone().add(vb).multiplyScalar(.5),null,parent);
    o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());
    ball(a,[r1,r1,r1],m,parent); ball(b,[r2,r2,r2],m,parent);return o;
  }
  function spike(base,tip,r,m=hair) {
    const a=V(...base),b=V(...tip),d=b.clone().sub(a);
    const o=mesh(new THREE.ConeGeometry(r,d.length(),5),m,a.clone().add(b).multiplyScalar(.5));
    o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o;
  }

  // Relaxed asymmetric seated pose. Knees and boots point out toward the view.
  ball([0,1.03,.08],[.56,.35,.43],cloth);
  limb([-.32,1.06,.03],[-.58,.65,-.64],.24,.22,cloth);
  limb([-.58,.65,-.64],[-.52,.21,-1.18],.215,.15,cloth);
  limb([.32,1.08,0],[.59,1.5,-.85],.245,.22,cloth);
  limb([.59,1.5,-.85],[.65,.23,-1.21],.195,.145,cloth);
  ball([-.52,.16,-1.33],[.2,.15,.34],leather);
  ball([.65,.15,-1.35],[.20,.15,.34],leather);
  ball([-.52,.055,-1.34],[.205,.052,.34],sole);
  ball([.65,.052,-1.35],[.205,.05,.34],sole);
  // Close-fitting ankle wraps and subtle transverse folds.
  for(let i=0;i<5;i++){
    const y=.28+i*.055;
    const a=mesh(new THREE.CylinderGeometry(.157,.158,.022,18),oliveDark,V(.65,y,-1.19+i*.012));
    a.rotation.x=-.08;
  }
  tube([[-.53,.57,-.83],[-.58,.58,-.68],[-.48,.59,-.49]],.012,fold);
  tube([[.41,1.43,-.87],[.59,1.51,-.94],[.76,1.44,-.83]],.015,fold);
  tube([[.48,.77,-1.11],[.62,.78,-1.2],[.78,.78,-1.11]],.013,fold);

  // Organic torso, sleeveless armor vest and high padded collar.
  const torso=ball([0,1.66,.06],[.51,.73,.33],cloth);
  torso.rotation.x=-.09;
  const body=ball([0,1.72,.09],[.54,.67,.355],olive);
  body.rotation.x=-.085;
  ball([-.44,2.02,.025],[.24,.27,.27],olive);
  ball([.44,2.02,.025],[.24,.27,.27],olive);
  ball([0,2.28,.075],[.34,.13,.29],oliveDark);
  ball([0,2.32,.075],[.31,.11,.255],olive);
  // Vest back panels and stitched edge lines, visible from the hero camera.
  tube([[-.43,2.07,.29],[-.43,1.75,.38],[-.42,1.41,.31],[-.3,1.22,.32]],.012,seam);
  tube([[.43,2.07,.29],[.43,1.75,.38],[.42,1.41,.31],[.3,1.22,.32]],.012,seam);
  tube([[-.42,2.03,.29],[0,1.99,.436],[.42,2.03,.29]],.013,seam);
  tube([[-.47,1.4,.28],[0,1.35,.43],[.47,1.4,.28]],.014,seam);
  // Muted embroidered spiral insignia, built as actual geometry.
  const spiral=[];
  for(let i=0;i<=64;i++){
    const t=i/64*Math.PI*3.5, r=.015+i/64*.126;
    spiral.push([Math.cos(t)*r,1.78+Math.sin(t)*r,.437]);
  }
  tube(spiral,.012,mat('#8b6451'));
  // Padded utility pouches: recessed body, flap, edging, press studs.
  for(const x of [-.29,0,.29]){
    const p=ball([x,1.18,.36],[.143,.2,.12],oliveDark);
    ball([x,1.2,.39],[.127,.17,.105],olive);
    box([x,1.28,.486],[.2,.09,.035],oliveLight);
    ball([x,1.27,.51],[.018,.018,.01],metal);
    tube([[x-.10,1.14,.46],[x-.10,1.04,.44],[x+.1,1.04,.44],[x+.1,1.14,.46]],.007,seam);
  }
  // Shoulder straps and two small fasteners.
  for(const s of [-1,1]){
    tube([[s*.33,2.17,-.08],[s*.41,2.17,.13],[s*.34,2.08,.32]],.045,oliveLight);
    ball([s*.33,2.07,.345],[.024,.024,.012],metal);
  }

  // Neck and head. A full model supports looking around, but no facial detail.
  limb([0,2.27,-.01],[0,2.49,-.03],.16,.16,skin);
  const head=ball([0,2.68,-.045],[.285,.36,.268],skin);
  const scalp=ball([0,2.78,.01],[.302,.32,.272],hair);
  ball([-.285,2.65,-.015],[.055,.092,.048],skin);
  ball([.285,2.65,-.015],[.055,.092,.048],skin);
  ball([-.315,2.655,-.006],[.012,.049,.025],skinShade);
  ball([.315,2.655,-.006],[.012,.049,.025],skinShade);
  // Close-cropped nape curves and swept hair strands avoid a featureless sphere.
  for(let i=-3;i<=3;i++){
    const x=i*.067;
    tube([[x,2.57,.21],[x*.95,2.74,.275],[x*.6,2.95,.18],[0,3.01,.1]],.009,i%2?hairLight:hair);
  }
  for(let i=0;i<7;i++){
    const x=(i-3)*.075;
    spike([x,2.8,-.18],[x*.93,2.61-Math.abs(i-3)*.013,-.27],.075);
  }
  ball([0,3.02,.12],[.12,.115,.13],hair);
  const tie=mesh(new THREE.TorusGeometry(.105,.025,8,18),oliveDark,V(0,3.06,.1));
  tie.rotation.x=Math.PI*.5;
  // Signature swept spiky ponytail, dynamic asymmetry and several layered locks.
  const fan=[
    [[-.03,3.08,.1],[-.48,3.34,.21],.115],
    [[-.03,3.10,.1],[-.36,3.55,.16],.13],
    [[0,3.11,.1],[-.14,3.69,.13],.14],
    [[.03,3.11,.1],[.13,3.65,.12],.13],
    [[.04,3.10,.1],[.36,3.52,.18],.13],
    [[.03,3.08,.1],[.48,3.31,.25],.12],
    [[0,3.10,.14],[.20,3.48,.44],.14],
    [[-.02,3.1,.14],[-.19,3.43,.46],.13],
  ];
  for(let i=0;i<fan.length;i++)spike(...fan[i],i%3===0?hairLight:hair);

  // One arm rests across the raised knee; the other balances on the rock.
  limb([.48,2.03,-.015],[.79,1.71,-.42],.19,.155,cloth);
  limb([.79,1.71,-.42],[.58,1.55,-.96],.13,.085,skin);
  ball([.54,1.51,-1.025],[.11,.055,.15],skin);
  for(let i=0;i<4;i++)limb([.47+i*.045,1.5,-1.04],[.45+i*.044,1.46,-1.16+(i===3?.025:0)],.021,.017,skin);
  limb([-.48,2.01,.015],[-.65,1.5,.11],.18,.14,cloth);
  limb([-.65,1.5,.11],[-.72,1.07,.34],.115,.075,skin);
  ball([-.72,1.035,.39],[.11,.05,.125],skin);
  for(let i=0;i<4;i++)limb([-.79+i*.046,1.03,.42],[-.8+i*.046,1.01,.53],.019,.015,skin);
  // Mesh undersleeve cuffs, with crosshatching at the right elbow.
  limb([.77,1.73,-.39],[.77,1.67,-.49],.151,.143,fold);
  for(let i=0;i<4;i++)tube([[.67,1.72-i*.02,-.41],[.79,1.7-i*.02,-.49],[.88,1.7-i*.02,-.43]],.007,oliveDark);

  // Open notebook in lap: angled leaves, visible thickness, quiet drawn diagrams.
  const book=new THREE.Group(); group.add(book);book.position.set(-.06,1.22,-.66);book.rotation.set(-.3,0,-.09);
  const left=box([-.145,.008,0],[.28,.035,.39],pageEdge,book);
  const right=box([.145,.008,0],[.28,.035,.39],pageEdge,book);
  left.rotation.z=.065;right.rotation.z=-.065;
  box([-.145,.031,0],[.272,.009,.38],paper,book).rotation.z=.065;
  box([.145,.031,0],[.272,.009,.38],paper,book).rotation.z=-.065;
  tube([[0,.025,-.18],[0,.026,0],[0,.025,.18]],.009,pencilMat,book);
  const ink=mat('#868475');
  for(let i=0;i<4;i++)tube([[.05,.04,-.11+i*.055],[.11,.043,-.11+i*.055],[.23,.04,-.105+i*.055]],.0023,ink,book);
  tube([[-.23,.045,-.1],[-.08,.045,-.08],[-.12,.045,.07],[-.23,.045,-.1]],.003,ink,book);
  limb([.4,1.52,-1.12],[.3,1.49,-1.36],.011,.01,pencilMat);
  group.userData.originalProceduralAsset=true;
  return group;
}
