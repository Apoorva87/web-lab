import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
const build = await import('../scripts/build-journey.mjs').catch(() => ({}));
const server = await import('../scripts/serve-journey.mjs').catch(() => ({}));
test('combined build contains both entry points and shared browser assets',async()=>{
 assert.equal(typeof build.buildJourney,'function');
 await build.buildJourney();
 for(const scene of ['bayline','coastline']) {
  const html=await readFile(new URL(`../dist/${scene}/index.html`,import.meta.url),'utf8');
  assert.match(html,/<title>Apoorva Karnik<\/title>/);
  for(const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)){
   const ref=match[1];if(/^(https?:|mailto:)/.test(ref))continue;
   const target=new URL(`../dist/${scene}/${ref}`,import.meta.url);
   assert.ok((await stat(target)).isFile()||(await stat(target)).isDirectory(),ref);
  }
  for(const file of ['light-core.js','boot.js','journey.mjs','journey-state.mjs','scene-lighting.mjs','identity.css','journey.css','assets/compass.svg','assets/playfair-display.woff2']) assert.ok((await stat(new URL(`../dist/${scene}/shared/${file}`,import.meta.url))).isFile());
 }
});
test('preview serves pages with CSP and rejects repository/private paths',async()=>{
 assert.equal(typeof server.createPreviewHandler,'function');
 const handle=server.createPreviewHandler();
 async function request(url) {
  let result;
  const res={writeHead:(status,headers={})=>{result={status,headers};},end:body=>{result.body=body;}};
  await handle({url},res);return result;
 }
 for(const path of ['/bayline/','/coastline/']) {const r=await request(path);assert.equal(r.status,200);assert.match(r.headers['Content-Security-Policy'],/default-src 'self'/);}
 for(const path of ['/.git/config','/coastline/.env','/coastline/README.md','/coastline/%2e%2e%2f%2e%2e%2f.git/config','/bayline/src/../../package.json']) assert.equal((await request(path)).status,404,path);
 assert.match((await request('/coastline/shared/assets/playfair-display.woff2')).headers['Content-Type'],/font\/woff2/);
});
test('standalone scene build includes the other destination, and source gallery assets resolve',async()=>{
 const {execFileSync}=await import('node:child_process');
 for(const scene of ['bayline','coastline']) {
  execFileSync(process.execPath,[`experiments/${scene}/scripts/build.mjs`],{cwd:new URL('../',import.meta.url)});
  for(const dest of ['bayline','coastline']) assert.ok((await stat(new URL(`../experiments/${scene}/dist/${dest}/index.html`,import.meta.url))).isFile());
  const html=await readFile(new URL(`../experiments/${scene}/index.html`,import.meta.url),'utf8');
  for(const [,ref] of html.matchAll(/(?:src|href)="(shared\/[^"#]+)"/g)) assert.ok((await stat(new URL(`../experiments/${scene}/${ref}`,import.meta.url))).isFile(),ref);
 }
});
