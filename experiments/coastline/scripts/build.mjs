import { cp, mkdir, rm } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
for (const name of ['index.html', 'styles.css', 'app.mjs', 'lighting.mjs', 'scene.mjs', 'content.mjs', 'assets', '_headers']) {
  await cp(new URL(name, root), new URL(name, dist), { recursive: true });
}
console.log('Built Coastline into dist/');
