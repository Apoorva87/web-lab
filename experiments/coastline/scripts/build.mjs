import {writeFile} from 'node:fs/promises';
import {buildJourney} from '../../../scripts/build-journey.mjs';
const output = new URL('../dist/',import.meta.url);
await buildJourney(output);
await writeFile(new URL('index.html',output),'<!doctype html><html lang="en"><meta charset="utf-8"><title>Apoorva Karnik</title><meta http-equiv="refresh" content="0;url=coastline/"><a href="coastline/">Enter the scene</a></html>');
console.log('Built connected scenes into coastline/dist/');
