// Coordinates are traced from the 1672×941 coast photograph, in the inland lane.
const ROAD = [[1674,610],[1618,588],[1560,553],[1535,532],[1538,509],[1540,489],[1531,474],[1509,463],[1477,453],[1437,443],[1405,434],[1399,428],[1421,424],[1455,422]];
const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
function pointAt(progress) {
  const t=clamp(progress,0,.999999)*(ROAD.length-1),i=Math.floor(t),u=t-i;
  const a=ROAD[Math.max(0,i-1)],b=ROAD[i],c=ROAD[Math.min(ROAD.length-1,i+1)],d=ROAD[Math.min(ROAD.length-1,i+2)];
  return [0,1].map(k=>.5*((2*b[k])+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(-a[k]+3*b[k]-3*c[k]+d[k])*u*u*u));
}
export function roadPosition(progress) {
  const [x,y]=pointAt(progress),a=pointAt(Math.max(0,progress-.001)),b=pointAt(Math.min(.99999,progress+.001));
  return {x,y,angle:Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI+90,scale:.38+clamp((y-422)/188,0,1)*1.02};
}
export function advanceTraffic(current,delta,paused=false) {
  if(paused||!Number.isFinite(delta))return current;
  return current+Math.min(Math.abs(delta),240)*.00022;
}
export const SKYLINE = [[0,276],[520,274],[650,264],[720,258],[790,253],[880,246],[975,234],[1060,220],[1135,202],[1210,180],[1275,165],[1325,176],[1390,174],[1450,148],[1510,121],[1580,98],[1630,87],[1672,82]];
export function skyHeight(x) {
  for(let i=1;i<SKYLINE.length;i++)if(x<=SKYLINE[i][0]){const a=SKYLINE[i-1],b=SKYLINE[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);}
  return SKYLINE.at(-1)[1];
}
