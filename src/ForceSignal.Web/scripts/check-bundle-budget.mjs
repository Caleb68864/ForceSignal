/* global console, process, URL -- a Node script */
// Holds the built web app to its size budget. Run after `npm run build` (scripts/verify.ps1 does).
//
// Two numbers, both gzip, because gzip is what a phone on venue wifi actually downloads:
// - the entry chunk every device loads to open the app, and
// - everything loaded later, which today is the animated map: Pixi and the playback layer.
// And one rule: no Pixi renderer code in the entry chunk. The animated map is a per-device choice;
// a device that leaves it off should not pay for it. A static import of anything in
// src/components/map/pixi from the main app would quietly break that, and this is what notices.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const budget = {
  // 114 (was 147): the ground views are lazy chunks since the post-redesign cleanup; the entry measured 113.6 kB (107.2 before the 2026-12-21 vite update, which splits chunks differently).
  entryKb: 114,
  // 164 (was 160) for the Phase 2 shell: Home, New game, Join and the game menu are lazy chunks (about 3 kB gzip) so the entry stays under 147.
  // 171 (was 164) for the Phase 3 setup board: SetupScreen, the board, the numbers, table, fleet and ship editor sheets are lazy chunks (about 6.3 kB gzip); the entry went down.
  // 195 (was 171) for the Phase 4 play screens: the play, orders, fire, ships and debrief screens and the map are lazy chunks (about 23 kB gzip more); the entry went down from 146.6 to 131.2.
  // 196 (was 195) for Phase 5: the ground menu and debrief are lazy chunks (about 4 kB gzip); the ground views stay in the entry (it is 137.3 of 147).
  // 222 (was 196): StarGrunt and Dirtside views moved here from the entry (about 25 kB gzip).
  lazyKb: 222,
};

const dist = new URL('../dist/', import.meta.url).pathname;
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const entryName = /<script type="module"[^>]*src="\/assets\/([^"]+\.js)"/.exec(html)?.[1];
if (!entryName) {
  console.error('No entry script in dist/index.html - run `npm run build` first.');
  process.exit(1);
}

const kb = (bytes) => Math.round((bytes / 1024) * 10) / 10;
const gzipped = (name) => gzipSync(readFileSync(join(dist, 'assets', name)), { level: 9 }).length;
const scripts = readdirSync(join(dist, 'assets')).filter((name) => name.endsWith('.js'));
const entry = gzipped(entryName);
const lazy = scripts.filter((name) => name !== entryName).reduce((total, name) => total + gzipped(name), 0);
const entryText = readFileSync(join(dist, 'assets', entryName), 'utf8');
// Strings that live inside the code of Pixi and the animated map, never in a chunk's file name: the
// entry chunk lists the lazy chunks by name for preloading, so a file name would always be found.
const leaked = ['PixiJS', 'pixi-map-canvas', 'forcesignal:pixi-first-paint'].filter((marker) => entryText.includes(marker));

const problems = [];
if (kb(entry) > budget.entryKb) {
  problems.push(`entry chunk ${entryName} is ${kb(entry)} kB gzip, over the ${budget.entryKb} kB budget`);
}

if (kb(lazy) > budget.lazyKb) {
  problems.push(`lazily loaded chunks total ${kb(lazy)} kB gzip, over the ${budget.lazyKb} kB budget`);
}

if (leaked.length > 0) {
  problems.push(`the entry chunk contains animated-map code (${leaked.join(', ')}): something imports it statically`);
}

console.log(`entry ${kb(entry)} / ${budget.entryKb} kB gzip · lazy ${kb(lazy)} / ${budget.lazyKb} kB gzip (${scripts.length - 1} chunks)`);
if (problems.length > 0) {
  for (const problem of problems) {
    console.error(`Bundle budget: ${problem}.`);
  }

  process.exit(1);
}
