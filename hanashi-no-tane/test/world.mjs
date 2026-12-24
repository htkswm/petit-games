// 島の検査。画面を使わずに島を組み立てて、すべての場所へ歩いて行けるか、ことばの抜け、空の生きもの、細かさの自動調整を確かめる。
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildIsland, solids } from '../src/world/scene.js';
import { blocked, HOMES, SEEDS, SPA, SPOT } from '../src/world/land.js';
import { Nav } from '../src/world/nav.js';
import { FLOWERS, FOLK, MORE, SAY, SKY } from '../src/words.js';
import { SkyLife, SKY_KINDS } from '../src/actors/skylife.js';
import { Tune } from '../src/tune.js';

const island = await buildIsland(new THREE.Scene(), 0, () => {});
solids.push([SPA.x, SPA.z, SPA.r - 0.15]);
for (const k in HOMES) if (k !== 'capy') solids.push([HOMES[k][0], HOMES[k][1], 0.45]);
const nav = new Nav(blocked, solids), start = [-3.4, 4.7], xz = (o) => [o.position.x, o.position.z];
assert(nav.free(...start), '出発点に立てない');

// [場所, 届く距離]
const goals = { ...Object.fromEntries(Object.entries(SEEDS).map(([k, p]) => [k, [p, 1.05]])), mole: [HOMES.mole, 2.2], owl: [HOMES.owl, 2.4], sheep: [HOMES.sheep, 2.4], frog: [HOMES.frog, 3.3], hog: [HOMES.hog, 2.2], spa: [[-5, -25.9], 1.9], tree: [island.shakeTree, 2], shell: [xz(island.shell), 1.6], bottle: [xz(island.bottle), 1.6], light: [SPOT.isle, 2.5], star: [island.bench, 1.9], 'どんぐり': [xz(island.acorn), 1.4], 空をながめる敷物: [island.lookout.sky.at, 1.9], 遠くをながめるベンチ: [island.lookout.far.at, 1.9] };
for (const [name, [[x, z], reach]] of Object.entries(goals)) {
  const p = nav.path(...start, x, z), [ex, ez] = p.at(-1), left = Math.hypot(ex - x, ez - z);
  assert(left < reach, `${name} に歩いて行けない(あと ${left.toFixed(1)})`);
  let a = start; for (const b of p.slice(0, -1)) { assert(nav.clear(...a, ...b), `${name} への道が何かにぶつかる`); a = b; }
}

// みはらしの丘: 立ちあがった所で動けなくならない。どの生きものも、画面に入ってきて、最後まで通りすぎる
for (const k of ['sky', 'far']) { const P = island.lookout[k]; assert(nav.free(...P.back), `${k} から立ちあがった所がふさがっている`); assert(SAY[k], `${k} のことばが無い`); }
const life = new SkyLife(new THREE.Scene()), seen = {};
for (const where of ['sky', 'far']) for (const night of [0, 1]) for (const aspect of [16 / 9, 9 / 19]) {
  life.look(where, island.lookout[where].view, aspect); const came = new Set();
  for (let t = 0; t < 1500; t += 1 / 12) { life.update(1 / 12, true, t, night, (k) => { came.add(k); seen[k] = 1; }, () => {}); assert(life.live.length <= 3, '一度に出すぎ'); for (const o of life.live) for (const v of [...o.g.position, o.g.rotation.x, o.g.rotation.y, o.g.rotation.z]) assert(Number.isFinite(v), `${o.k} の位置がおかしい`); }
  assert(came.has('whale') && came.has('fish') && came.has('birds'), `${where} に出ない生きものがいる`); assert.equal(came.has('jelly'), night === 1, 'くらげは夜だけ'); assert.equal(came.has('turtle') && came.has('boat'), where === 'far', '海の生きものは沖だけ');
  life.leave(); for (let t = 0; t < 200; t += 1 / 12) life.update(1 / 12, true, t, night, () => {}, () => {}); assert.equal(life.live.length, 0, '眺めおわっても残っている');
}
for (const k of SKY_KINDS) { assert(seen[k], `${k} が一度も出ない`); assert(SKY[k], `${k} のことばが無い`); }

// 細かさの自動調整。cost は、細かさ 1 のときに描くのにかかる時間。hz は、画面や録画ソフトが許すこま数
const settle = (cost, hz) => { const t = new Tune(); let n = 0; for (let i = 0; i < 9000; i++) n += t.push(Math.ceil((cost * t.scale ** 2) / (1 / hz) - 1e-9) / hz); return [t.scale, n]; };
assert.deepEqual(settle(0.01, 60), [1, 0], '軽いのに下げた'); assert.deepEqual(settle(0.005, 30), [1, 2], '30 こまに抑えられているだけなのに、下げたままになった');
assert.equal(settle(0.025, 60)[0], 0.8, 'すこし重いときは中くらい'); assert.equal(settle(0.045, 60)[0], 0.6, 'とても重いときは低く');

assert.equal(FLOWERS.length, 15); for (const k of ['id', 'name', 'ask']) assert.equal(new Set(FLOWERS.map((f) => f[k])).size, 15, `${k} が重なっている`);
for (const f of FLOWERS) assert(f.id in goals, `${f.id} の取り方が無い`);
assert.equal(new Set([...MORE, ...FLOWERS.map((f) => f.ask)]).size, MORE.length + 15, 'お題が重なっている');
for (const k in HOMES) for (const part of ['hello', 'give', 'lines', 'all']) assert(FOLK[k][part]?.length, `${k} の ${part} が無い`);
console.log(`OK: ${Object.keys(goals).length} か所へ歩いて行ける。お題は ${MORE.length + 15} 個。空と沖の生きものは ${SKY_KINDS.length} 種類。`);
