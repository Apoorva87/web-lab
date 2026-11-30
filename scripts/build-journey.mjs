import { cp, mkdir, rm, writeFile, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
export const root = new URL('../',import.meta.url);
export const entries = {
 bayline:['index.html','styles.css','resume.js','src','assets','_headers'],
 coastline:['index.html','styles.css','app.mjs','lighting.mjs','scene.mjs','atmosphere.mjs','atmosphere-dom.mjs','vehicle.mjs','content.mjs','assets','_headers']
};
export async function buildJourney(output = new URL('dist/',root)) {
 await rm(output,{recursive:true,force:true});await mkdir(output,{recursive:true});
 const headers=[];
 for(const [scene,files] of Object.entries(entries)) {
  const dest=new URL(`${scene}/`,output);await mkdir(dest,{recursive:true});
  for(const name of files) await cp(new URL(`experiments/${scene}/${name}`,root),new URL(name,dest),{recursive:true});
  await cp(new URL('shared/',root),new URL('shared/',dest),{recursive:true});
  headers.push((await readFile(new URL('_headers',dest),'utf8')).replace('/*',`/${scene}/*`));
 }
 await writeFile(new URL('_headers',output),headers.join('\n'));
 await writeFile(new URL('index.html',output),'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Apoorva Karnik</title><meta http-equiv="refresh" content="0;url=bayline/"><a href="bayline/">Visit San Francisco</a> · <a href="coastline/">Visit Big Sur</a></html>');
 return output;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {await buildJourney();console.log('Built connected scenes into dist/');}
