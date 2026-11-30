import { cp } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
for (const scene of ['bayline', 'coastline']) await cp(new URL('shared/', root), new URL(`experiments/${scene}/shared/`, root), { recursive: true });
