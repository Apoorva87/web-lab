// A compact sedan projected into the photograph's oblique ground plane.
// Dimensions are metres; scale is pixels/metre in the photograph, not the viewport.
export function vehicleGeometry(angle, scale, paint) {
  const elevation=.55, theta=(angle-90)*Math.PI/180;
  const heading=Math.atan2(Math.sin(theta)/elevation,Math.cos(theta));
  const fx=Math.cos(heading),fy=Math.sin(heading),rx=-fy,ry=fx;
  function project([side,forward,height]) {
    const x=rx*side+fx*forward,z=ry*side+fy*forward;
    return {x:x*scale,y:(z*elevation-height*.835)*scale,depth:z*.835+height*elevation};
  }
  const faces=[];
  function face(points,fill,kind='body') {
    const p=points.map(project);
    faces.push({points:p.map(v=>[v.x,v.y]),depth:p.reduce((n,v)=>n+v.depth,0)/p.length,fill,kind});
  }
  const tint=(factor)=>'#'+paint.match(/[a-f\d]{2}/gi).map(c=>Math.min(255,Math.round(parseInt(c,16)*factor)).toString(16).padStart(2,'0')).join('');
  // Tires are small extruded cylinders, so the visible side changes on bends.
  for(const side of [-1,1])for(const axle of [-1.45,1.4]){
    const ring=(x)=>Array.from({length:10},(_,i)=>[x,axle+Math.cos(i*Math.PI/5)*.33,.34+Math.sin(i*Math.PI/5)*.33]);
    const outer=ring(side*.98),inner=ring(side*.77);
    for(let i=0;i<10;i++)face([outer[i],outer[(i+1)%10],inner[(i+1)%10],inner[i]],'#101720','wheel');
    face(outer,'#18212a','wheel');
    face(Array.from({length:10},(_,i)=>[side*.985,axle+Math.cos(i*Math.PI/5)*.17,.34+Math.sin(i*Math.PI/5)*.17]),'#707d88','wheel');
  }
  const lower=[[-.88,-2.22,.34],[.88,-2.22,.34],[.88,2.22,.34],[-.88,2.22,.34]];
  const belt=[[-.87,-2.12,.79],[.87,-2.12,.79],[.82,2.08,.72],[-.82,2.08,.72]];
  for(let i=0;i<4;i++)face([lower[i],lower[(i+1)%4],belt[(i+1)%4],belt[i]],tint(i===0?.57:i===1?.72:i===2?.8:.9));
  face([belt[0],belt[1],[.8,-1.55,.8],[-.8,-1.55,.8]],tint(.88)); // trunk
  face([[-.8,1.05,.8],[.8,1.05,.8],belt[2],belt[3]],tint(1.05)); // hood
  const base=[[-.8,-1.55,.8],[.8,-1.55,.8],[.8,1.05,.8],[-.8,1.05,.8]];
  const roof=[[-.65,-.92,1.42],[.65,-.92,1.42],[.64,.38,1.42],[-.64,.38,1.42]];
  for(let i=0;i<4;i++)face([base[i],base[(i+1)%4],roof[(i+1)%4],roof[i]],i===2?'#577184':'#243d50','glass');
  face(roof,tint(1.12));
  // B-pillars separate front and rear side windows.
  for(const side of [-1,1])face([[side*.805,-.43,.81],[side*.805,-.29,.81],[side*.65,-.29,1.42],[side*.65,-.43,1.42]],tint(.68));
  face([[-.63,2.17,.42],[.63,2.17,.42],[.63,2.12,.56],[-.63,2.12,.56]],'#18232e');
  for(const side of [-1,1]){
    face([[side*.42,2.24,.59],[side*.78,2.24,.59],[side*.78,2.24,.72],[side*.42,2.24,.72]],'#fff1d0','headlight');
    face([[side*.45,-2.24,.57],[side*.82,-2.24,.57],[side*.82,-2.24,.73],[side*.45,-2.24,.73]],'#ee3c30','taillight');
  }
  faces.sort((a,b)=>a.depth-b.depth);
  return {faces,project};
}
