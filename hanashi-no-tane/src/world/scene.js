// 島に物を置く。ぶつかる所と、足もとの影もここで決める。
import * as THREE from 'three';
import * as M from './models.js';
import { clayMat, initClay } from '../clay/material.js';
import { height, footY, inland, pathDist, grassy, feet, cleared, DECKS, PATHS, PATHS2, POND, SPA, SPOT, wet, deckAt, footprint } from './land.js';
import { bakeGround, bakeCoast, makeLand, makeGrass, makeWater } from './ground.js';
import { rng, TAU, noise2 } from '../util.js';

const { K, place } = M;
export const solids = []; // [x, z, r]

export async function buildIsland(scene, quality, progress) {
  initClay();
  const still = clayMat({ seeThrough: true }), windy = clayMat({ seeThrough: true, sway: 0.012, scale: 0.3 }), leafMat = clayMat({ sway: 0.09, scale: 0.6 }), glowMat = clayMat({ glow: 2.4, bump: 0.2 }), cloudMat = clayMat({ scale: 0.16, bump: 0.3, glow: 0.35, rough: 1 }), r = rng(1234), out = { spin: [], bob: [], waters: [], lamps: [] };
  const pause = async (p) => { progress(p); await new Promise((q) => setTimeout(q, 0)); };
  const one = (geo, mat, m, cast = true) => { const o = new THREE.Mesh(geo, mat); m.decompose(o.position, o.quaternion, o.scale); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };
  // 同じ形はまとめて描く。ただし島を区切っておき、画面の外の区画は描かない
  const many = (geo, mat, list, { cast = true, cell = 22 } = {}) => {
    const cells = new Map(); for (const m of list) { const k = cell ? `${Math.floor(m.elements[12] / cell)},${Math.floor(m.elements[14] / cell)}` : ''; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(m); }
    return [...cells.values()].map((l) => { const o = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((m, i) => o.setMatrixAt(i, m)); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); scene.add(o); return o; });
  };
  const at = (x, z, ry = 0, s = 1, dy = 0, rx = 0, rz = 0) => place(x, height(x, z) + dy, z, ry, s, rx, rz);
  const block = (x, z, rad, foot = rad, dark = 0.8) => { solids.push([x, z, rad]); if (foot) feet.push([x, z, foot, dark]); };
  const gone = new Set(), keepOut = (x, z, tall) => cleared(x, z, tall) && !!gone.add(`${x},${z}`); // みはらしの丘にかかる物は、置いたことにして取りのぞく
  const pair = (def, x, z, ry, s = 1) => { const m = at(x, z, ry, s); one(def.solid, still, m); one(def.glow, glowMat, m, false); };

  // 家・風車・灯台
  await pause(0.04); { const [x, z] = SPOT.pot; pair(M.pot(), x, z, 0.62); block(x, z, 2.35, 2.7); solids.push([x + 1.9, z - 1.4, 0.9], [x - 1.9, z + 1.4, 0.8]); out.spout = [x + 2.85 * Math.cos(0.62), height(x, z) + 2.95, z - 2.85 * Math.sin(0.62)]; }
  await pause(0.12); { const [x, z] = SPOT.wind, w = M.windmill(), m = at(x, z, 0.35); pair(w, x, z, 0.35); const s = one(w.sails, still, m); s.position.add(new THREE.Vector3(Math.sin(0.35) * 1.45, 3.7, Math.cos(0.35) * 1.45)); s.rotation.order = 'YXZ'; out.spin.push(s); block(x, z, 1.45, 1.7); }
  await pause(0.2); { const [x, z] = SPOT.isle, L = M.lighthouse(); one(L.solid, still, at(x, z, -0.9)); out.beacon = one(L.glow, (out.beaconMat = clayMat({ glow: 0, bump: 0.2 })), at(x, z), false); block(x, z, 1.2, 1.5); }
  // 橋・桟橋・湯の入り口
  await pause(0.27);
  for (const d of DECKS) one(M.plank(d.len, d.w * 0.82, d.id === 'bridge' ? 21 : 11, d.arch, d.id === 'bridge' ? 4 : 3), still, place(d.a[0], d.y, d.a[1], d.ang));
  one(M.noren(), still, at(-4.6, -24.4, 0.15)); solids.push([-5.75, -24.6, 0.25], [-3.45, -24.2, 0.25]); feet.push([-5.75, -24.6, 0.4, 0.7], [-3.45, -24.2, 0.4, 0.7]);

  // 木
  await pause(0.33);
  const T = M.trees.map(() => []), spots = [], near = (x, z, d) => spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < d);
  const keep = (x, z) => Math.hypot(x, z) > (z > 0 ? 19 : 11.5) && Math.hypot(x - SPOT.pot[0], z - SPOT.pot[1]) > 5.2 && pathDist(x, z) > 2.4 && Math.hypot(x - POND.x, z - POND.z) > POND.r + 2.4 && Math.hypot(x - SPA.x, z - SPA.z) > SPA.r + 2.8 && Math.hypot(x - SPOT.wind[0], z - SPOT.wind[1]) > 6.4 && inland(x, z) > 5.4 && Math.hypot(x - SPOT.isle[0], z - SPOT.isle[1]) > 12 && Math.hypot(x - SPOT.grove[0], z - SPOT.grove[1]) > 5.5;
  const tree = (x, z, k, s) => { spots.push([x, z]); const m = at(x, z, r() * TAU, s); if (!keepOut(x, z, true)) T[k].push(m); block(x, z, 0.5 * s, 1.5 * s, 0.75); };
  out.shakeTree = [-24.6, 22.6]; tree(...out.shakeTree, 1, 1.05);
  for (let i = 0; i < 900 && spots.length < 74; i++) {
    const wood = i < 260, a = r() * TAU, q = Math.sqrt(r()), x = wood ? SPOT.woods[0] + Math.cos(a) * q * 13 : (r() * 2 - 1) * 40, z = wood ? SPOT.woods[1] + Math.sin(a) * q * 13 : (r() * 2 - 1) * 40;
    if (!keep(x, z) || near(x, z, wood ? 3.1 : 4.6) || (!wood && z > 14 && r() < 0.55) || Math.hypot(x + 19, z - 21.5) < 3) continue;
    const n = noise2(x * 0.06 + 3, z * 0.06), k = wood ? (r() < 0.55 ? 0 : r() < 0.6 ? 3 : 1) : n > 0.25 ? 2 : n < -0.25 ? 3 : r() < 0.55 ? 1 : 0; tree(x, z, k, 0.78 + r() * 0.42);
  }
  for (let k = 0; k < 4; k++) { many(M.trees[k](), windy, T[k]); await pause(0.36 + k * 0.05); }

  // きのこの森
  { const big = [[-29.5, -8.5, 3.4], [-24.4, -10.4, 2.5], [-31.4, -3.2, 2.2], [-22.4, -1.6, 1.5], [-28.2, -12.6, 1.9]], cols = [K.coral, K.lilac, K.rose], L = cols.map(() => []);
    big.forEach(([x, z, s], i) => { L[i % 3].push(at(x, z, i, s)); block(x, z, 0.24 * s, 0.6 * s, 0.85); });
    for (let i = 0; i < 60; i++) { const a = r() * TAU, q = 2 + r() * 9, x = -27 + Math.cos(a) * q, z = -6 + Math.sin(a) * q; if (inland(x, z) < 4 || pathDist(x, z) < 1 || footprint(x, z) > 0.3 || Math.hypot(x + 27.2, z + 5) < 1.6) continue; const s = 0.22 + r() * r() * 0.7; L[i % 3].push(at(x, z, r() * 6, s, 0, (r() - 0.5) * 0.3)); feet.push([x, z, 0.5 * s, 0.6]); if (s > 0.5) solids.push([x, z, 0.2 * s]); }
    for (let i = 0; i < 26; i++) { const t = spots[Math.floor(r() * spots.length)], a = r() * TAU, x = t[0] + Math.cos(a) * 1.1, z = t[1] + Math.sin(a) * 1.1; L[i % 3].push(at(x, z, r() * 6, 0.2 + r() * 0.2)); }
    cols.forEach((c, i) => many(M.shroom(c, [1, 1.25, 0.85][i]), still, L[i])); one(M.bookPile(), still, at(-28.6, -4.5, 0.4)); block(-28.6, -4.5, 0.45, 0.6); }
  await pause(0.6);

  // やぶ・石・さく・灯り・小道の石
  { const B = [[], [], []], R = [[], []]; const free = (x, z, d) => !deckAt(x, z, 1.1) && inland(x, z) > 4.5 && pathDist(x, z) > d && Math.hypot(x, z) > 7 && !wet(x, z) && footprint(x, z) < 0.25 && Math.hypot(x - SPA.x, z - SPA.z) > SPA.r + 1.4 && Math.hypot(x - SPOT.wind[0], z - SPOT.wind[1]) > 4;
    for (let i = 0; i < 90; i++) { const x = (r() * 2 - 1) * 41, z = (r() * 2 - 1) * 41; if (!free(x, z, 1.6)) continue; const s = 0.7 + r() * 0.7, m = at(x, z, r() * 6, s); if (!keepOut(x, z)) B[i % 3].push(m); block(x, z, 0.42 * s, 0.75 * s, 0.7); }
    for (let i = 0; i < 46; i++) { const x = (r() * 2 - 1) * 43, z = (r() * 2 - 1) * 43; if (!free(x, z, 1.5)) continue; const s = 0.4 + r() * r() * 1.5, m = at(x, z, r() * 6, s); if (!keepOut(x, z)) R[i % 2].push(m); block(x, z, 0.6 * s, 0.95 * s, 0.75); }
    for (let i = 0; i < 17; i++) { const a = (i / 17) * TAU, s = 0.62 + r() * 0.3, x = SPA.x + Math.cos(a) * (SPA.r + 0.5), z = SPA.z + Math.sin(a) * (SPA.r + 0.5); if (Math.abs(Math.atan2(Math.sin(a - 1.25), Math.cos(a - 1.25))) < 0.42) continue; R[i % 2].push(at(x, z, r() * 6, s, -0.06)); block(x, z, 0.5 * s, 0.8 * s, 0.6); }
    for (let i = 0; i < 16; i++) { const a = r() * TAU, x = POND.x + Math.cos(a) * (POND.r + 0.9 + r()), z = POND.z + Math.sin(a) * (POND.r + 0.9 + r()); if (pathDist(x, z) < 1.8 || deckAt(x, z, 1)) continue; const s = 0.35 + r() * 0.5; R[i % 2].push(at(x, z, r() * 6, s)); block(x, z, 0.55 * s, 0.9 * s, 0.6); }
    [K.moss, K.leaf, K.teal].forEach((c, i) => many(M.bush(c), windy, B[i])); [0, 1].forEach((i) => many(M.rock(i), still, R[i])); await pause(0.68);
    const stones = [[], []]; let n = 0; for (const p of PATHS) for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); for (let d = 0.4; d < L; d += 1.02) { const t = d / L, x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t + (r() - 0.5) * 0.42, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t + (r() - 0.5) * 0.42; if (inland(x, z) < 2.4 || Math.hypot(x, z) < 4.9) continue; stones[n++ % 2].push(at(x, z, r() * 6, 0.85 + r() * 0.35, 0.0)); feet.push([x, z, 0.42, 0.35]); } }
    { const q = rng(4321); for (const p of PATHS2) for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); for (let d = 0.6; d < L; d += 1.02) { const t = d / L, x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t + (q() - 0.5) * 0.42, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t + (q() - 0.5) * 0.42; stones[n++ % 2].push(at(x, z, q() * 6, 0.85 + q() * 0.35)); feet.push([x, z, 0.42, 0.35]); } } }
    [0, 1].forEach((s) => many(M.steppingStone(s), still, stones[s], { cast: false }));
    for (const L of [solids, feet]) L.splice(0, L.length, ...L.filter((e) => !gone.has(`${e[0]},${e[1]}`)));
    const F = []; for (let i = 0; i < 9; i++) { const a = -2.75 + i * 0.262; const x = Math.cos(a) * 6.1, z = Math.sin(a) * 6.1; if (pathDist(x, z) < 1.25) continue; F.push(at(x, z, -a + Math.PI / 2, 0.8)); solids.push([x, z, 0.55]); feet.push([x, z, 0.6, 0.5]); }
    for (let i = 0; i < 5; i++) { const a = 0.2 + i * 0.41, x = SPOT.look[0] + Math.sin(a) * 4.5, z = SPOT.look[1] + Math.cos(a) * 4.5; F.push(at(x, z, a, 0.86)); solids.push([x, z, 0.6]); feet.push([x, z, 0.6, 0.5]); } many(M.fence(), still, F);
    const Q = [[5.7, -1.7], [-1.6, 15], [2.6, 25], [-13.4, -1.7], [-21, -5.6], [8, -10.4], [13.6, -14.6], [-2.8, -13.6], [-3.6, -20.6], [11.2, 8.6], [17.5, 20], [27.4, 22.4], [-10.6, 17.4], [-16.4, 17.2], [29.2, 26.7], [-9.6, -3.2], [16.4, -9.2], [24.6, -10.4]], lan = M.lantern();
    const lm = Q.map(([x, z], i) => { const a = i * 2.1; solids.push([x, z, 0.2]); feet.push([x, z, 0.35, 0.7]); out.lamps.push(new THREE.Vector3(x + Math.cos(a) * 0.55, height(x, z) + 1.95, z - Math.sin(a) * 0.55)); return at(x, z, a); }); many(lan.solid, still, lm); many(lan.glow, glowMat, lm, { cast: false }); }
  await pause(0.75);

  // こまかい物
  const small = (geo, x, z, ry, s = 1, rad = 0, mat = still) => { const o = one(geo, mat, at(x, z, ry, s)); if (rad) block(x, z, rad, rad * 1.3, 0.75); else feet.push([x, z, 0.35 * s, 0.5]); return o; };
  small(M.log(), -21.3, 22.8, 0.5, 1, 0.6); solids.push([-20.4, 22.3, 0.45], [-22.1, 23.3, 0.45]); small(M.stump(), -17.2, 23.6, 0, 1, 0.55); small(M.stump(), -28.3, 16.6, 1, 0.8, 0.45);
  small(M.watering(), 3.9, 3.0, 0.6, 1, 0.35); small(M.signboard(K.lemon), 4.0, 5.0, -0.35, 1, 0.25); small(M.signboard(K.mint), 9.9, 6.6, 0.5, 0.9, 0.2);
  out.bench = [21.3, -23.6]; { const [x, z] = out.bench; small(M.bench(), x, z, 0.5, 1.05); solids.push([x - 0.55, z + 0.05, 0.35], [x + 0.45, z - 0.5, 0.35]); }
  small(M.parasol(), 8.2, 33.6, 0, 1.15, 0.15); small(M.mat(), 8.9, 34.4, -0.35); out.shell = small(M.shell(), -4.5, 35.4, 0.6, 1.5); out.bottle = small(M.bottle(), 13.2, 34.6, 0.9, 1.25); small(M.starfish(), 5.4, 36.0, 0.3); small(M.starfish(), -8.7, 34.6, 1.3, 0.8); small(M.shell(), 1.6, 36.6, 2.4, 0.7);
  small(M.bucket(), -2.5, -26.4, 0.3, 1, 0.3); out.acorn = small(M.acorn(), 12.6, -24.4, 0.4, 1.5); out.acorn.rotation.z = 1.1;
  { const barrel = M.bucket(); small(barrel, -10.6, -9.9, 1, 1.9, 0.6); small(barrel, -11.5, -8.7, 1, 1.4, 0.4); }
  { const pads = [[], []]; for (let i = 0; i < 17; i++) { const a = r() * TAU, q = 1.2 + Math.sqrt(r()) * 4.2, x = POND.x + Math.cos(a) * q, z = POND.z + Math.sin(a) * q; if (Math.hypot(x - 18.6, z - 9.9) < 1.6 || Math.hypot(x - 20.6, z - 9.2) < 1.35) continue; pads[i % 3 ? 0 : 1].push(place(x, POND.y + 0.03, z, r() * 6, 0.7 + r() * 0.6)); } pads[0].push(place(20.6, POND.y + 0.03, 9.2, 2.2, 1.6)); [0, 1].forEach((f) => many(M.lily(f), still, pads[f], { cast: false }));
    const reeds = []; for (let i = 0; i < 40; i++) { const a = r() * TAU; if (Math.abs(Math.atan2(Math.sin(a - 2.9), Math.cos(a - 2.9))) < 0.5) continue; const q = POND.r - 0.2 + r() * 0.9; reeds.push(at(POND.x + Math.cos(a) * q, POND.z + Math.sin(a) * q, r() * 6, 0.8 + r() * 0.5)); } many(M.reed(), leafMat, reeds, { cast: false }); }
  { const L = [[], [], []]; for (let i = 0; i < 1500; i++) { const x = (r() * 2 - 1) * 42, z = (r() * 2 - 1) * 42, n = noise2(x * 0.22 + 9, z * 0.22); if (n < 0.12 || grassy(x, z) < 0.6 || footprint(x, z) > 0.35) continue; L[(Math.floor(n * 9) + (r() < 0.25 ? 1 : 0)) % 3].push(at(x, z, r() * 6, 0.95 + r() * 0.6)); } [K.milk, K.rose, K.lilac].forEach((c, i) => many(M.daisy(c), leafMat, L[i], { cast: false })); }
  await pause(0.82);
  // みはらしの丘。寝ころぶ敷物と、沖へ向いたベンチ、魚のふきながし。az は眺める向き(0 が +z、増えると左へ)
  { const [lx, lz] = SPOT.look, fwd = (a, d) => [Math.sin(a) * d, Math.cos(a) * d], view = (x, z, az, back, side, up, o) => { const [fx, fz] = fwd(az, back); return { eye: new THREE.Vector3(x - fx - Math.cos(az) * side, height(x, z) + up, z - fz + Math.sin(az) * side), az, ...o }; }; // side は右へずらす量。主役を左に寄せる
    const sx = lx - 1.3, sz = lz - 1.4, sa = 0.12, sr = sa - Math.PI / 2 + 0.3, [hx, hz] = fwd(sr, 0.22), bx = lx + 2.6, bz = lz - 0.5, ba = 0.76;
    small(M.mat(K.rose), sx, sz, sr); feet.push([sx, sz, 1.1, 0.8]); small(M.bench(), bx, bz, ba, 1.05); { const [cx, cz] = [Math.cos(ba) * 0.55, -Math.sin(ba) * 0.55]; solids.push([bx + cx, bz + cz, 0.35], [bx - cx, bz - cz, 0.35]); feet.push([bx, bz, 1, 0.7]); }
    const px = lx - 3.6, pz = lz + 1.7; small(M.pole(), px, pz, 0, 1, 0.24); out.flags = [[K.coral, 5.1, 1.25], [K.teal, 4.25, 1.05], [K.lemon, 3.55, 0.85]].map(([c, y, s]) => { const o = one(M.streamer(c), still, place(px + 0.04, height(px, pz) + y, pz, 0, s)); o.rotation.order = 'YXZ'; return o; });
    small(M.signboard(K.rose), 10.9, -11.1, -0.2, 1, 0.22);
    out.lookout = { sky: { x: sx + hx, z: sz + hz, dir: sr, seat: 0.05, at: [sx, sz], back: [sx + 1.4, sz + 0.5], view: view(sx, sz, sa, 3.7, 0.15, 0.8, { el: 0.27, fov: 52, focus: 24, power: 0.24, left: 0.5 }) }, far: { x: bx, z: bz, dir: ba, seat: 0.52, at: [bx, bz], back: [bx - 1.2, bz - 0.3], view: view(bx, bz, ba, 6.2, 1.25, 2.5, { el: 0.035, fov: 40, focus: 38, power: 0.17, left: 0.75 }) } };
    const I = [[], []]; for (const [a, d, s, k] of [[0.98, 118, 3.2, 1], [0.72, 104, 2.1, 0], [0.5, 126, 2.6, 1], [1.3, 110, 2.4, 0], [2.4, 112, 2.6, 1], [3.6, 118, 2.5, 0], [4.7, 112, 3, 1], [5.6, 116, 2.2, 0]]) { const [x, z] = fwd(a, d); I[k].push(place(lx + x, -0.25, lz + z, a * 3, s)); } [0, 1].forEach((k) => { const [o] = many(M.islet(k), still, I[k], { cast: false, cell: 0 }); o.receiveShadow = false; }); }
  await pause(0.84);
  { const L = [[], []]; for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU + r() * 0.3, q = 88 + r() * 50; L[i % 2].push(place(Math.cos(a) * q, 20 + r() * 20, Math.sin(a) * q, r() * 6, 3 + r() * 3.2)); } out.clouds = [0, 1].map((s) => { const [o] = many(M.cloud(s), cloudMat, L[s], { cast: false, cell: 0 }); o.receiveShadow = false; o.frustumCulled = false; return o; });
    const q = rng(88), H = [[], []]; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + q() * 0.4, d = 62 + q() * 34; H[i % 2].push(place(Math.cos(a) * d, 46 + q() * 26, Math.sin(a) * d, Math.atan2(-Math.cos(a), -Math.sin(a)), 2.2 + q() * 2.4, 0.65)); } [0, 1].forEach((s) => { const [o] = many(M.cloud(s), cloudMat, H[s], { cast: false, cell: 0 }); o.receiveShadow = false; o.frustumCulled = false; out.clouds.push(o); }); } // 上のほうの雲は、寝ころんだときのため

  // 地面は、足もとの影が出そろってから焼く
  feet.push([0, 0, 3.7, 0.25]);
  const ground = bakeGround(quality > 0 ? 768 : 512); await pause(0.92); scene.add(makeLand(ground.tex)); const coast = bakeCoast(); for (const k of ['sea', 'pond', 'spa']) { const w = makeWater(k, coast); scene.add(w); out.waters.push(w); }
  await pause(0.96); out.grass = makeGrass(ground, [0.35, 0.8, 1][quality]); scene.add(out.grass); out.still = still; out.glowMat = glowMat; progress(1); return out;
}
export { footY };
