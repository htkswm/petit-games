// 島の検査。画面を使わずに島を組み立てて、すべての場所へ歩いて行けるかと、ことばの抜けを確かめる。
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildIsland, solids } from '../src/world/scene.js';
import { blocked, HOMES, SEEDS, SPA, SPOT } from '../src/world/land.js';
import { Nav } from '../src/world/nav.js';
import { FLOWERS, FOLK, MORE } from '../src/words.js';

const island = await buildIsland(new THREE.Scene(), 0, () => {});
solids.push([SPA.x, SPA.z, SPA.r - 0.15]);
for (const k in HOMES) if (k !== 'capy') solids.push([HOMES[k][0], HOMES[k][1], 0.45]);
const nav = new Nav(blocked, solids), start = [-3.4, 4.7], xz = (o) => [o.position.x, o.position.z];
assert(nav.free(...start), '出発点に立てない');

// [場所, 届く距離]
const goals = { ...Object.fromEntries(Object.entries(SEEDS).map(([k, p]) => [k, [p, 1.05]])), mole: [HOMES.mole, 2.2], owl: [HOMES.owl, 2.4], sheep: [HOMES.sheep, 2.4], frog: [HOMES.frog, 3.3], hog: [HOMES.hog, 2.2], spa: [[-5, -25.9], 1.9], tree: [island.shakeTree, 2], shell: [xz(island.shell), 1.6], bottle: [xz(island.bottle), 1.6], light: [SPOT.isle, 2.5], star: [island.bench, 1.9], 'どんぐり': [xz(island.acorn), 1.4] };
for (const [name, [[x, z], reach]] of Object.entries(goals)) {
  const p = nav.path(...start, x, z), [ex, ez] = p.at(-1), left = Math.hypot(ex - x, ez - z);
  assert(left < reach, `${name} に歩いて行けない(あと ${left.toFixed(1)})`);
  let a = start; for (const b of p.slice(0, -1)) { assert(nav.clear(...a, ...b), `${name} への道が何かにぶつかる`); a = b; }
}

assert.equal(FLOWERS.length, 15); for (const k of ['id', 'name', 'ask']) assert.equal(new Set(FLOWERS.map((f) => f[k])).size, 15, `${k} が重なっている`);
for (const f of FLOWERS) assert(f.id in goals, `${f.id} の取り方が無い`);
assert.equal(new Set([...MORE, ...FLOWERS.map((f) => f.ask)]).size, MORE.length + 15, 'お題が重なっている');
for (const k in HOMES) for (const part of ['hello', 'give', 'lines', 'all']) assert(FOLK[k][part]?.length, `${k} の ${part} が無い`);
console.log(`OK: ${Object.keys(goals).length} か所へ歩いて行ける。お題は ${MORE.length + 15} 個。`);
