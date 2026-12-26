// 森。地面、木、根、岩、草。
import * as THREE from '../../lib/three.min.js';
import { surface } from '../gfx/shade.js';
import { LAYER } from '../gfx/tex.js';
import { Mesh3, V3, at, curve, put, many, spread } from './kit.js';
import { BOUND, GRID, heights, ground, reach, TREES, LAMPS, STAG, DOME, TREE, inPool, POOL, SOLIDS, PLACES, SEATS } from '../land.js';
import { clamp, lerp, smooth, noise, fbm, rng } from '../util.js';

export const MAT = {};
export function materials() {
  const D = THREE.DoubleSide;
  Object.assign(MAT, {
    ground: surface({ flags: ['TERRAIN'], scale: 0.42, bump: 1.1 }), bark: surface({ layer: LAYER.bark, flags: ['UVMAP'], scale: 1, bump: 1.35, moss: 0.27, damp: 0.5, tint: [0.78, 0.77, 0.72] }), rock: surface({ layer: LAYER.stone, scale: 0.55, moss: 0.24, step: 1, bump: 1.2 }), block: surface({ layer: LAYER.stone, scale: 0.62, moss: 0.1, step: 1, bump: 1.15, tint: [0.92, 0.92, 0.9] }), slab: surface({ layer: LAYER.stone, scale: 0.6, moss: -0.18, step: 1, bump: 1.1, damp: 1.35, tint: [0.8, 0.82, 0.84] }),
    card: surface({ flags: ['CARD'], side: D, rough: 0.62, sway: 1, tint: [0.72, 0.8, 0.72] }), high: surface({ flags: ['CARD'], side: D, rough: 0.7, sway: 1.6, tint: [0.5, 0.58, 0.52] }),
    wood: surface({ layer: LAYER.wood, flags: ['UVMAP'], scale: 1.5, moss: -0.24, damp: 0.7, tint: [1.05, 0.93, 0.8] }), plank: surface({ layer: LAYER.wood, flags: ['UVMAP'], scale: 1.5, moss: -0.06, damp: 0.8, tint: [0.95, 0.86, 0.76] }), iron: surface({ layer: LAYER.stone, scale: 2.4, flags: ['DRY'], tint: [0.16, 0.14, 0.13], rough: 0.72, metal: 0.25 }), brass: surface({ layer: LAYER.leather, scale: 1.6, flags: ['DRY'], tint: [1.7, 2.0, 1.25], rough: 0.62, metal: 0.85 }), copper: surface({ layer: LAYER.leather, scale: 1.8, flags: ['DRY'], tint: [2.2, 2.0, 1.7], rough: 0.6, metal: 0.85 }),
    wax: surface({ layer: LAYER.paper, scale: 1.2, flags: ['DRY', 'WAX'], tint: [0.92, 0.86, 0.72], rough: 0.55, bump: 0.5 }), leather: surface({ layer: LAYER.leather, scale: 2.4, flags: ['DRY'], rough: 1.05, tint: [1.05, 1.5, 1.7] }), paper: surface({ layer: LAYER.paper, scale: 1.3, flags: ['DRY'], tint: [0.5, 0.46, 0.38], bump: 0.35 }), plaster: surface({ layer: LAYER.paper, scale: 0.28, tint: [0.62, 0.6, 0.55], moss: -0.34, bump: 1.6, damp: 0.5 }), bread: surface({ layer: LAYER.leather, scale: 1.1, flags: ['DRY', 'LOCAL'], tint: [1.2, 1.5, 1.3], bump: 1.8 }), crumb: surface({ layer: LAYER.paper, scale: 3, flags: ['DRY', 'LOCAL'], tint: [0.40, 0.34, 0.24], bump: 2.4 }), clay: surface({ layer: LAYER.leather, scale: 1.3, flags: ['DRY', 'LOCAL'], tint: [0.72, 0.86, 0.95], rough: 0.9 }),
    lacquer: surface({ layer: LAYER.wood, flags: ['UVMAP'], scale: 1.3, moss: -0.2, tint: [0.42, 0.34, 0.3], rough: 0.5, damp: 0.4 }),
  });
  for (const [k, o] of Object.entries({ block: 'pblock', plaster: 'pplaster', wood: 'pwood', iron: 'piron' })) { MAT[o] = MAT[k].clone(); MAT[o].defines = { ...MAT[k].defines, PAST: 1 }; for (const u in MAT[k].uniforms) MAT[o].uniforms[u] = MAT[k].uniforms[u]; MAT[o].side = D; }
  return MAT;
}

function terrain(scene) {
  const { nx, nz, s } = GRID, N = 47, lampNear = (x, z) => { let k = 0; for (const l of LAMPS) k = Math.max(k, smooth(4.5, 1, Math.hypot(l.x - x, l.z - z))); return k; };
  for (let J = 0; J < nz - 1; J += N) for (let I = 0; I < nx - 1; I += N) { // 47 ますごとに切り分ける
    const w = Math.min(N, nx - 1 - I), h = Math.min(N, nz - 1 - J), m = new Mesh3(); for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const gi = I + i, gj = J + j, x = BOUND.x0 + gi * s, z = BOUND.z0 + gj * s, H = (a, b) => heights[clamp(gj + b, 0, nz - 1) * nx + clamp(gi + a, 0, nx - 1)], ax = H(-1, 0) - H(1, 0), az = H(0, -1) - H(0, 1), l = Math.hypot(ax, 2 * s, az), d = reach(x, z), n = noise(x * 0.33, z * 0.33, 5); const mud = smooth(0.5, -0.9, d) * 0.92 + n * 0.12, mos = smooth(-0.1, 1.6, d) * 0.62 - 0.12 + n * 0.3 - smooth(9, 16, d) * 0.35 + lampNear(x, z) * 0.12, wet = smooth(0.4, -1.2, d) * (0.34 + 0.3 * noise(x * 0.17, z * 0.17, 8)) + (inPool(x, z, 1.5) ? 0.2 : 0); m.vert(x, H(0, 0), z, 0, 0, mud, mos, wet, ax / l, 2 * s / l, az / l); }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i; m.quad(a, a + w + 1, a + w + 2, a + 1); } put(scene, m.geo(), MAT.ground, { name: 'ground' });
  }
}

// 1 本の幹。gy があれば根もとと根を地面に沿わせる
export function trunk(m, R, H, seed, gy = null, roots = 6, leafy = null) {
  const r = rng(seed), K = Array.from({ length: roots }, (_, i) => ({ a: (i + (r() - 0.5) * 0.6) / roots * 6.283, s: 0.6 + r() * 0.8 })), lean = V3((r() - 0.5) * 0.09, 0, (r() - 0.5) * 0.09), tw = (r() - 0.5) * 0.16, base = gy ? Math.min(...[0, 1, 2, 3, 4, 5].map((k) => gy(Math.cos(k * 1.05) * R * 1.9, Math.sin(k * 1.05) * R * 1.9))) - 0.35 : -0.5, rows = 30, path = [];
  for (let i = 0; i <= rows; i++) { const t = (i / rows) ** 1.7, y = lerp(base, H, t); path.push(V3(lean.x * y * t * 6 + Math.sin(y * 0.31 + seed) * 0.08 * R * y * 0.35, y, lean.z * y * t * 6 + Math.cos(y * 0.27 + seed * 1.3) * 0.08 * R * y * 0.35)); }
  const f = m.count, ti = m.i.length, S = Math.max(18, Math.round(26 * Math.min(1.5, R + 0.5))), reps = Math.max(2, Math.round(R * 6.283 * 0.62)), ridge = (g, y) => { let q = 0; for (const k of K) { const d = Math.cos(g - k.a - tw * y); q = Math.max(q, k.s * Math.max(0, (d - 0.62) / 0.38) ** 1.4); } return q; };
  // 幹は縦に立っているので、輪は水平に置く
  let L = 0; for (let i = 0; i <= rows; i++) { const p = path[i], y = p.y - (gy ? base + 0.35 : 0); if (i) L += path[i].distanceTo(path[i - 1]); for (let k = 0; k <= S; k++) { const g = (k / S) * 6.283185, fl = Math.exp(-Math.max(y, 0) / (0.75 * R + 0.35)), nn = fbm(Math.cos(g) * 1.3 + seed, Math.sin(g) * 1.3, y * 0.35, 3), q = R * (1 - 0.62 * smooth(0, H, y) ** 0.8) * (1 + 0.16 * nn + fl * (0.28 + 1.25 * ridge(g, y)) + 0.1 * ridge(g, y) * smooth(5, 0, y)); m.vert(p.x + Math.cos(g) * q, p.y, p.z + Math.sin(g) * q, (k / S) * reps, L * 0.62, 0.45 + 0.55 * smooth(-0.1, 1.3, y), 0.42 * smooth(2.6, 0, y) + 0.12 * Math.cos(g + 1.9) - 0.12, 0.2); } }
  for (let i = 0; i < rows; i++) for (let k = 0; k < S; k++) { const a = f + i * (S + 1) + k; m.quad(a, a + S + 1, a + S + 2, a + 1); } m.smooth(f, 1e3, ti);
  // 根
  for (const k of K) { const len = R * (1.9 + r() * 2.2) * k.s + 0.5, pts = []; let a = k.a; const n = 7; for (let i = 0; i <= n; i++) { const t = i / n, d = R * 0.75 + len * t; a += (r() - 0.5) * 0.36 * t; const x = Math.cos(a) * d, z = Math.sin(a) * d, gr = gy ? gy(x, z) : 0; pts.push(V3(x, gr + lerp(R * 0.62, 0.02, smooth(0, 0.42, t)) - smooth(0.6, 1, t) * 0.26 + (i % 2 ? 0.05 : -0.02) * R, z)); } m.tube(curve(pts, 16), (t, g) => R * 0.33 * k.s * (1 - t * 0.82) * (1 + 0.14 * Math.sin(g * 3 + t * 9)) + 0.02, 9, { uv: [2, 0.6], ao: (t) => 0.55 + 0.45 * t, moss: 0.24, wet: 0.2, seed: r() }); }
  // 枝。先に葉の板を付ける
  const tips = [], nb = leafy?.n ?? 6; for (let b = 0; b < nb; b++) { const t = lerp(0.42, 0.96, (b + r() * 0.7) / nb), y0 = H * t, i = clamp(Math.floor(((y0 - base) / (H - base)) ** (1 / 1.7) * rows), 0, rows), p = path[i].clone(), a = b * 2.4 + r() * 0.9, l = (H * 0.26 + r() * H * 0.16) * (1.15 - t * 0.5), up = 0.25 + r() * 0.5, e = (q, w = 0) => V3(p.x + Math.cos(a + w) * l * q, p.y + l * q * up + Math.sin(q * 3) * 0.3, p.z + Math.sin(a + w) * l * q), pts = curve([p, e(0.35, 0.12), e(0.7, -0.1), e(1, 0.16)], 9, 0.35, seed + b), br = R * (0.36 - 0.2 * t); m.tube(pts, (q) => br * (1 - q * 0.86) + 0.012, 7, { uv: [1, 0.6], moss: 0.05, ao: () => 0.9 }); tips.push([pts[5], 0.8], [pts[7], 1], [pts[9], 1.1]);
    for (let s = 0; s < 3; s++) { const q = pts[3 + s * 2], a2 = a + (s % 2 ? 1 : -1) * (0.5 + r() * 0.6), l2 = l * (0.3 + r() * 0.24), z = curve([q, V3(q.x + Math.cos(a2) * l2 * 0.5, q.y + l2 * 0.2, q.z + Math.sin(a2) * l2 * 0.5), V3(q.x + Math.cos(a2) * l2, q.y + l2 * 0.42, q.z + Math.sin(a2) * l2)], 4, 0.1, b + s); m.tube(z, (w) => br * 0.42 * (1 - w * 0.85) + 0.008, 5, { uv: [1, 0.6], ao: () => 0.9 }); tips.push([z[4], 0.85], [z[2], 0.7]); } }
  if (leafy) for (const [p, k] of tips) for (let c = 0; c < leafy.c; c++) { const s = leafy.s * k * (0.7 + r() * 0.6), a = r() * 6.283, d = V3(Math.cos(a), -0.15 + r() * 0.5, Math.sin(a)).normalize(), sd = V3(-d.z, (r() - 0.5) * 1.1, d.x).normalize().multiplyScalar(s * 0.5), q = p.clone().add(V3((r() - 0.5) * s, (r() - 0.5) * s * 0.7, (r() - 0.5) * s)); leafy.m.count; const L2 = leafy.m, f2 = L2.count, cu = 2, U = (u, w) => [(cu + 0.01 + u * 0.98) / 4, (0.01 + w * 0.98) / 2], up = V3(d.x * 0.2, 1, d.z * 0.2).normalize(); for (const [t, w] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const v = q.clone().addScaledVector(d, (t - 0.25) * s).addScaledVector(sd, w * 2 - 1), [uu, vv] = U(t, w); L2.vert(v.x, v.y, v.z, uu, vv, 0.75 + r() * 0.25, 0, t, up.x, up.y, up.z); } L2.quad(f2, f2 + 1, f2 + 2, f2 + 3); }
  return tips;
}

function trees(scene, dense) {
  const near = TREES.slice(0, 40), far = TREES.slice(40), bark = new Map(), leaf = new Map(), cell = (t) => `${Math.floor(t.x / 26)},${Math.floor(t.z / 26)}`, get = (m, k) => { if (!m.has(k)) m.set(k, new Mesh3()); return m.get(k); };
  for (const t of near) { const o = new Mesh3(), l = new Mesh3(), y = ground(t.x, t.z), H = 11 + t.R * 5 + (t.s % 100) / 40; trunk(o, t.R, H, t.s % 9973, (x, z) => ground(t.x + x, t.z + z) - y, 6, { m: l, n: 7, c: dense ? 3 : 2, s: 2.1 }); const M = at(t.x, y, t.z); get(bark, cell(t)).add(o, M); get(leaf, cell(t)).add(l, M); }
  for (const m of bark.values()) put(scene, m.geo(), MAT.bark); for (const m of leaf.values()) put(scene, m.geo(), MAT.high, { card: true });
  const kinds = Array.from({ length: 5 }, (_, i) => { const o = new Mesh3(), l = new Mesh3(); trunk(o, 0.5, 14, 100 + i * 37, null, 5, { m: l, n: 6, c: dense ? 2 : 1, s: 2.6 }); return [o.geo(), l.geo(), []]; }); const r = rng(5);
  for (const t of far) { const s = t.R / 0.5, y = ground(t.x, t.z), h = lerp(0.78, 1.25, r()); kinds[t.s % 5][2].push({ m: at(t.x, y - 0.12, t.z, r() * 6.28, [s, h, s], (r() - 0.5) * 0.06, (r() - 0.5) * 0.06) }); }
  for (const [a, b, list] of kinds) { spread(scene, a, MAT.bark, list, { cell: 34 }); spread(scene, b, MAT.high, list, { cell: 34, card: true }); }
}

function plants(scene, dense) {
  const r = rng(31), fern = Array.from({ length: 3 }, (_, k) => { const m = new Mesh3(), n = 8 + k * 2; for (let i = 0; i < n; i++) { const a = (i + r() * 0.5) / n * 6.283, l = 0.62 + r() * 0.34, e = 0.75 + r() * 0.45, d = V3(Math.cos(a), e, Math.sin(a)).normalize().multiplyScalar(l), s = V3(-Math.sin(a), (r() - 0.5) * 0.25, Math.cos(a)).multiplyScalar(l * 0.36); m.card(0, V3(d.x * 0.05, -0.03, d.z * 0.05), d, s, { seg: 5, u0: 0.14, u1: 0.86, bend: V3(Math.cos(a) * l * 0.42, -l * 0.62, Math.sin(a) * l * 0.42), ao0: 0.25 }); } return m.geo(); });
  const cross = (cell, w, h, n, o = {}) => { const m = new Mesh3(); for (let i = 0; i < n; i++) { const a = i / n * 3.1416 + 0.3, s = V3(Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2); m.card(cell, V3(0, -0.02, 0), V3((r() - 0.5) * 0.1, h, (r() - 0.5) * 0.1), s, { ao0: 0.35, up: 1.2, ...o }); } return m.geo(); };
  const grass = cross(3, 0.95, 0.62, 3), flower = cross(4, 0.42, 0.5, 2), tuft = cross(7, 0.62, 0.3, 3, { v1: 0.45 }), flat = (cell, w) => { const m = new Mesh3(); m.card(cell, V3(0, 0, -w / 2), V3(0, 0.02, w / 2), V3(w / 2, 0, 0), { ao0: 0.9, sway: 0, up: 2 }); return m.geo(); }, ivy = flat(6, 1), litter = flat(5, 1.1);
  const F = [[], [], []], Gs = [], Fl = [], Tf = [], Iv = [], Lt = [], tilt = (x, z) => [Math.atan2(ground(x, z + 0.3) - ground(x, z - 0.3), -0.6) + Math.PI, Math.atan2(ground(x + 0.3, z) - ground(x - 0.3, z), 0.6)];
  const bad = (x, z) => Math.hypot(x - DOME.x, z - DOME.z) < 9 && reach(x, z) < 0.6 || Math.hypot(x - TREE.x, z - TREE.z) < 6.2 || inPool(x, z, 0.2) || SOLIDS.some((s) => Math.hypot(s[0] - x, s[1] - z) < s[2] * 0.8 + 0.12) || PLACES.some((p) => Math.hypot(p.x - x, p.z - z) < 0.5) || (x > 10.4 && x < 32.3 && z > -11.5 && z < -6.5) || SEATS.some((s) => Math.hypot(s.x - x, s.z - z) < 1);
  for (let i = 0; i < (dense ? 26000 : 15000); i++) {
    const x = lerp(-46, 40, r()), z = lerp(-80, 52, r()), d = reach(x, z); if (d > 13 || d < -1.2 || bad(x, z)) continue; const y = ground(x, z), n = noise(x * 0.24, z * 0.24, 21), q = r(), lit = LAMPS.reduce((k, l) => Math.max(k, smooth(4.6, 1.2, Math.hypot(l.x - x, l.z - z))), 0), near = smooth(9, 1, d); const [tx, tz] = tilt(x, z), v = 0.72 + r() * 0.5, tone = [v, v * (0.92 + r() * 0.16), v];
    if (d > 0.12 && n > -0.15 && q < 0.13 * (0.35 + near)) F[i % 3].push({ m: at(x, y, z, r() * 6.28, lerp(0.7, 1.45, r()) * (d < 0.6 ? 0.72 : 1)), c: tone });
    else if (d > -0.05 && q < 0.30 * near + 0.04 && n < 0.35) Gs.push({ m: at(x, y, z, r() * 6.28, lerp(0.55, 1.15, r()) * (d < 0.5 ? 0.6 : 1)), c: tone });
    else if (d > -0.35 && q < 0.31 + 0.3 * lit && lit > 0.05) Fl.push({ m: at(x, y, z, r() * 6.28, lerp(0.55, 1.0, r())) });
    else if (d > -0.1 && q < 0.62) Tf.push({ m: at(x, y, z, r() * 6.28, lerp(0.5, 1.2, r())), c: [v * 0.9, v * 0.95, v * 0.8] });
    else if (d > 0.2 && q < 0.72) Iv.push({ m: at(x, y + 0.05, z, r() * 6.28, lerp(0.6, 1.3, r()), tx, -tz), c: tone }); else if (q > 0.86) Lt.push({ m: at(x, y + 0.025, z, 0, lerp(0.5, 1, r()), tx * 1, -tz), c: [v * 0.9, v * 0.85, v * 0.8] });
  }
  F.forEach((l, i) => spread(scene, fern[i], MAT.card, l, { card: true, color: true })); spread(scene, grass, MAT.card, Gs, { card: true, color: true, cast: false }); spread(scene, flower, MAT.card, Fl, { card: true, cast: false }); spread(scene, tuft, MAT.card, Tf, { card: true, color: true, cast: false }); spread(scene, ivy, MAT.card, Iv, { card: true, color: true, cast: false }); spread(scene, litter, MAT.card, Lt, { card: true, color: true, cast: false });
  return { ferns: F.flat().length, grass: Gs.length, flowers: Fl.length, tufts: Tf.length };
}

export const ROCKS = [], TOPS = [];
// 岩の上の、その場所の高さ
export function topAt(x, z, y) { const v = V3(); let h = -1e9; for (const [cx, cz, g, m] of TOPS) { if (Math.hypot(cx - x, cz - z) > 0.6) continue; const p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); if (Math.hypot(v.x - x, v.z - z) < 0.07) h = Math.max(h, v.y); } } return h > -1e8 ? h : y; }
function rocks(scene) {
  for (let i = 0; i < 6; i++) { const m = new Mesh3(); m.rock(11 + i * 7, { n: 13, cuts: 10 + i, flat: 0.62 + (i % 3) * 0.16 }); ROCKS.push(m.geo()); } const L = ROCKS.map(() => []), r = rng(91);
  for (let i = 0; i < 2600; i++) { const x = lerp(-44, 40, r()), z = lerp(-78, 52, r()), d = reach(x, z), s = 0.16 + 0.95 * r() ** 2.6; if (d < s * 0.75 + 0.05 || d > 11 || r() > (d < 2.2 ? 0.55 : 0.16) || inPool(x, z, 1) || Math.hypot(x - TREE.x, z - TREE.z) < 7 || (Math.hypot(x - DOME.x, z - DOME.z) < 9.4) || (x > 10 && x < 33 && z > -12.4 && z < -5.6)) continue; if (TREES.slice(0, 60).some((t) => Math.hypot(t.x - x, t.z - z) < t.R * 1.7 + s * 0.6)) continue; const v = 0.75 + r() * 0.4; L[i % 6].push({ m: at(x, ground(x, z) + s * 0.12, z, r() * 6.28, [s * (0.9 + r() * 0.5), s * (0.7 + r() * 0.5), s], (r() - 0.5) * 0.4, (r() - 0.5) * 0.4), c: [v, v, v * 0.97] }); }
  // 灯りや本をのせる岩。上の面の高さを決めた高さに合わせる
  for (const l of [...LAMPS, ...PLACES.map((p) => ({ ...p, kind: p.on }))]) if (l.kind === 'rock') { const k = Math.floor(Math.abs(l.x * 7 + l.z)) % ROCKS.length, top = l.h ? l.h - 0.15 : 0.6, g = ROCKS[k]; g.computeBoundingBox(); const m = at(l.x, ground(l.x, l.z) + top * 0.3, l.z, l.x, [0.46, top * 0.7 / g.boundingBox.max.y, 0.42]); L[k].push({ m, c: [0.9, 0.9, 0.88] }); TOPS.push([l.x, l.z, g, m]); }
  L.forEach((l, i) => spread(scene, ROCKS[i], MAT.rock, l, { color: true })); return L.flat().length;
}

export function forest(scene, dense) { terrain(scene); trees(scene, dense); const a = plants(scene, dense), n = rocks(scene); return { ...a, rocks: n }; }
