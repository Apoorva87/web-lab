import http from 'node:http';
import path from 'node:path';
import {readFile,stat} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {buildJourney,root} from './build-journey.mjs';
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.ttf':'font/ttf','.vrm':'model/gltf-binary','.pdf':'application/pdf','.txt':'text/plain'};
export function createPreviewHandler(output=new URL('dist/',root),defaultScene='bayline') {
 const base=fileURLToPath(output);
 return async(req,res)=>{
  try {
   const url=new URL(req.url,'http://localhost');let name=decodeURIComponent(url.pathname);
   if(name==='/'){res.writeHead(302,{Location:`/${defaultScene}/`});res.end();return;}
   if(name.split('/').some(part=>part.startsWith('.')||part.includes('\\'))){res.writeHead(404);res.end();return;}
   if(/^\/(bayline|coastline)$/.test(name)){res.writeHead(302,{Location:name+'/'});res.end();return;}
   if(name.endsWith('/'))name+='index.html';
   const scene=name.split('/')[1];if(!['bayline','coastline'].includes(scene))throw Error('route');
   const target=path.resolve(base,'.'+name);if(!target.startsWith(base)||!(await stat(target)).isFile())throw Error('file');
   const headers=await readFile(path.join(base,scene,'_headers'),'utf8');
   const csp=headers.match(/Content-Security-Policy: (.*)/)[1];
   res.writeHead(200,{'Content-Type':types[path.extname(target)]||'application/octet-stream','Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache','Referrer-Policy':'strict-origin-when-cross-origin'});
   res.end(await readFile(target));
  }catch{res.writeHead(404);res.end('Not found');}
 };
}
export function createPreviewServer(output,defaultScene) { return http.createServer(createPreviewHandler(output,defaultScene)); }
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
 await buildJourney();const selected=process.argv.find(x=>x.startsWith('--scene='))?.split('=')[1];const scene=selected==='coastline'?'coastline':'bayline';
 const server=createPreviewServer(undefined,scene);server.listen(Number(process.env.PORT||8800),'127.0.0.1',()=>console.log(`Journey preview: http://127.0.0.1:${server.address().port}/${scene}/`));
}
