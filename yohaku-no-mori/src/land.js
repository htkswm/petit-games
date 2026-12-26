// 森の形。どこを歩けるか、地面の高さ、灯りと本の場所。画面に関わるものは置かない(テストが Node から読む)。
// x は東が +、z は南が +。単位は m。はじまりは南のはし、大きな木は北のはし。
import { clamp, lerp, smooth, noise, fbm, seg, rng } from './util.js';

export const BOUND = { x0: -52, x1: 48, z0: -88, z1: 58 };
export const START = { x: 0, z: 45.2, yaw: 0 };
export const WATER = 2.78, POOL = { x0: -35.5, x1: -19, z0: -14, z1: -4 }, HALL = { x: -27.2, z: -9 };
export const STAG = { x: 0, z: 2.6, r: 3.7 }, GATE = { x: 0, z: -15.4 }, DOME = { x: -1, z: -38, r: 7.2 }, TREE = { x: 2, z: -68, r: 5.2 }, WALL = { x: 32, z: -9 }, SHELFDOOR = { x: 28.3, z: -11.35 }, LONE = { x: 4.4, z: -11.4, ry: -0.855, w: 2.7 }; // LONE は、森にぽつんと立つ本棚

// 歩ける所。線(両はしの高さつき)、円、箱
const L = (a, b, r, ya, yb = ya) => ({ k: 'line', a, b, r, ya, yb }), O = (c, r, y) => ({ k: 'round', c, r, y }), B = (x0, x1, z0, z1, y) => ({ k: 'box', x0, x1, z0, z1, y });
export const WALK = [
  O([0, 45], 2.3, 0), L([0, 45], [0.5, 39.5], 1.7, 0, 0.3), L([0.5, 39.5], [1.5, 27], 1.75, 0.3, 3.4), L([1.5, 27], [0.6, 18], 1.7, 3.4), O([0, 10.6], 7.6, 3.4),
  L([0.5, 39.5], [6, 38.6], 1.15, 0.3, 0.7), L([1, 31.6], [-8.4, 31.2], 1.15, 2.3, 2.5), O([-9.2, 31], 2.3, 2.5),
  L([0, 5], [0, -4], 1.7, 3.4, 3.6), O([0, -7.4], 4.3, 3.6),
  L([-3, -8], [-15.5, -9], 1.5, 3.6, 3.1), B(-38.2, -16.2, -16.4, -1.6, 3.05), L([-27, -16.4], [-26.4, -20.4], 1.2, 3.05, 3.3), L([-26.4, -20.4], [-18.4, -22.4], 1.35, 3.3, 3.5), O([-17.6, -22.2], 2.3, 3.5), L([-17, -22], [-8, -16], 1.25, 3.5, 3.7), L([-8, -16], [-2.6, -9.4], 1.2, 3.7, 3.6),
  L([3, -8], [11, -9], 1.5, 3.6, 3.9), B(10.5, 31.6, -10.9, -7.1, 3.9), L([28.3, -11], [27.6, -15.4], 1.0, 3.9, 4), L([27.6, -15.4], [23.6, -18], 1.5, 4), L([23.6, -18], [13.6, -19.6], 1.35, 4), O([13.6, -19.4], 2.2, 4), L([13.6, -19.4], [2.8, -10], 1.2, 4, 3.6),
  L([0, -10], [0, -20], 1.6, 3.6, 4.1), L([0, -20], [-1, -30.6], 1.7, 4.1, 6.5), O([DOME.x, DOME.z], 6.3, 6.5), L([-1, -44], [2, -56], 1.7, 6.5, 7.1), O([2, -59], 5.6, 7.2),
];
const edge = (w, x, z) => {
  if (w.k === 'round') return [Math.hypot(x - w.c[0], z - w.c[1]) - w.r, w.y];
  if (w.k === 'line') { const [d, t] = seg(x, z, w.a, w.b); return [d - w.r, lerp(w.ya, w.yb, t)]; }
  const dx = Math.max(w.x0 - x, x - w.x1), dz = Math.max(w.z0 - z, z - w.z1); return [dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz), w.y];
};
// 歩ける所のはしまでの距離。内側はマイナス
export const reach = (x, z) => { let d = 1e9; for (const w of WALK) d = Math.min(d, edge(w, x, z)[0]); return d; };
export const inPool = (x, z, m = 0) => x > POOL.x0 - m && x < POOL.x1 + m && z > POOL.z0 - m && z < POOL.z1 + m;

export function rawGround(x, z) {
  let d = 1e9, s = 0, h = 0; for (const w of WALK) { const [e, y] = edge(w, x, z), k = 1 / (Math.max(e, 0) + 0.45) ** 4; d = Math.min(d, e); s += k; h += k * y; }
  h /= s; const o = Math.max(d, 0), n = fbm(x * 0.085, z * 0.085, 3, 3);
  h += smooth(0.1, 5.5, o) * (1.25 + n * 1.5) + smooth(6, 24, o) * (1.7 + n * 2.2) + fbm(x * 0.5, z * 0.5, 9, 3) * (0.05 + 0.4 * smooth(0, 2.5, o));
  const tr = Math.hypot(x - TREE.x, z - TREE.z); h += smooth(9.5, 5, tr) * 0.5;
  const px = Math.max(POOL.x0 - x, x - POOL.x1, POOL.z0 - z, z - POOL.z1); if (px < 0.4) h = lerp(h, 2.25, smooth(0.4, -0.7, px));
  return h;
}
// 高さは 0.5 m のます目に覚えておき、あいだはなめらかにつなぐ
export const GRID = { s: 0.5, nx: (BOUND.x1 - BOUND.x0) * 2 + 1, nz: (BOUND.z1 - BOUND.z0) * 2 + 1 };
const H = new Float32Array(GRID.nx * GRID.nz); for (let j = 0; j < GRID.nz; j++) for (let i = 0; i < GRID.nx; i++) H[j * GRID.nx + i] = rawGround(BOUND.x0 + i * GRID.s, BOUND.z0 + j * GRID.s);
export const heights = H;
export function ground(x, z) { const u = clamp((x - BOUND.x0) / GRID.s, 0, GRID.nx - 1.001), v = clamp((z - BOUND.z0) / GRID.s, 0, GRID.nz - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * GRID.nx + i; return lerp(lerp(H[k], H[k + 1], a), lerp(H[k + GRID.nx], H[k + GRID.nx + 1], a), b); }
// 足もとの高さ。石段や床の上では、小さなでこぼこを拾わない
export function floorY(x, z) { let s = 0, h = 0; for (const w of WALK) { const [e, y] = edge(w, x, z), k = 1 / (Math.max(e, 0) + 0.45) ** 4; s += k; h += k * y; } return inPool(x, z) ? Math.max(h / s, WATER - 0.02) : h / s; }

// ---- 灯り。h は地面から炎までの高さ、r は光の届く距離、i は明るさ、c は色、pre は はじめから灯っている
const WARM = [1, 0.55, 0.23], PALE = [1, 0.66, 0.36];
const lamp = (id, x, z, kind, h, r = 9, i = 1, o = {}) => ({ id, x, z, kind, h, r, i, c: WARM, ...o });
export const LAMPS = [
  lamp('a1', -1.75, 41.6, 'stand', 1.42), lamp('a2', 2.75, 35.6, 'stand', 1.42), lamp('a3', -0.95, 29.6, 'rock', 0.55), lamp('a4', 3.75, 24.2, 'stand', 1.42), lamp('post', 6.9, 39.6, 'lantern', 1.5, 7, 0.8), lamp('stove', -10.4, 32.2, 'rock', 0.95, 7.5, 0.9),
  lamp('b1', -5.7, 14.6, 'stand', 1.42), lamp('clock', 6.9, 10.9, 'stand', 1.42),
  lamp('x1', 2.7, -6.1, 'lantern', 1.75, 9.5), lamp('w0', -10.3, -6.6, 'rock', 0.6), lamp('h1', -17.3, -15.3, 'stand', 1.42, 9), lamp('h2', -37.2, -14.6, 'stand', 1.42, 9), lamp('h3', -37, -3.2, 'stand', 1.42, 9), lamp('piano', -18.9, -23.6, 'fixed', 1.42, 7.5, 0.9),
  lamp('e1', 12, -7.5, 'stand', 1.42, 8), lamp('e2', 20.2, -10.5, 'floor', 0.34, 8), lamp('e3', 28.2, -9, 'floor', 0.32, 9.5, 1.15), lamp('fish', 24.4, -19.4, 'carousel', 1.12, 9.5, 1.1, { c: PALE }), lamp('window', 13.9, -21.1, 'fixed', 1.2, 7, 0.8),
  lamp('n1', 1.9, -20.6, 'stand', 1.42), lamp('n2', -2.75, -27.6, 'rock', 0.6),
  lamp('o1', -5.6, -34.2, 'stand', 1.42, 8, 0.9, { pre: 1 }), lamp('o2', 3.7, -34.4, 'floor', 0.34, 8, 0.9, { pre: 1 }), lamp('o3', 3.8, -41.4, 'stand', 1.42, 8, 0.9, { pre: 1 }), lamp('o4', -5.9, -41.6, 'floor', 0.34, 8, 0.9, { pre: 1 }),
  lamp('t1', -1.6, -49.6, 'rock', 0.6), lamp('t2', 6.6, -56.2, 'stand', 1.42), lamp('big', 2, -62.6, 'big', 1.95, 13, 1.7),
];
export const DOMELAMPS = ['o1', 'o2', 'o3', 'o4'];

// ---- 本。on は置き場所(stand 書見台 / rock 石の上 / table 食卓 / floor 床の上)、a は向き
export const PLACES = [
  { id: 'hajimari', x: -0.85, z: 42.3, on: 'stand', a: 0.35 }, { id: 'kaidan', x: 3.15, z: 32.7, on: 'rock', a: -0.9 }, { id: 'post', x: 7.35, z: 38.1, on: 'post', a: -1.6 }, { id: 'yakan', x: -8.5, z: 33.5, on: 'rock', a: 3.0 },
  { id: 'shika', x: -3.7, z: 4.6, on: 'rock', a: 0.6 }, { id: 'tokei', x: 7.3, z: 9.2, on: 'stand', a: -1.4 }, { id: 'isu', x: -7.2, z: 11.2, on: 'bench', a: 1.4 }, { id: 'michi', x: -3.1, z: -4.6, on: 'stand', a: 0.8 },
  { id: 'ame', x: -11.6, z: -10.6, on: 'rock', a: 0.2 }, { id: 'mizu', x: -17.2, z: -3.2, on: 'stand', a: 0.9 }, { id: 'asagohan', x: HALL.x + 1.5, z: HALL.z + 0.18, on: 'table', a: 0.15, need: 'whole' }, { id: 'piano', x: -15.9, z: -23.6, on: 'rock', a: -0.5 },
  { id: 'yuude', x: 14.6, z: -10.35, on: 'stand', a: 0.1 }, { id: 'tana', x: 23.2, z: -7.55, on: 'stand', a: 3.1 }, { id: 'neko', x: 30.3, z: -9.7, on: 'floor', a: -1.2, need: 'cat' }, { id: 'gentou', x: 22.3, z: -16.7, on: 'rock', a: 2.6 }, { id: 'mado', x: 15.6, z: -20.2, on: 'rock', a: -0.7 },
  { id: 'kaban', x: -1.75, z: -21.8, on: 'rock', a: 0.7 }, { id: 'kesu', x: -1, z: -34.4, on: 'stand', a: 0 }, { id: 'hoshi', x: 1.6, z: -36.6, on: 'floor', a: -0.6, need: 'stars' }, { id: 'yoru', x: -2.5, z: -46.6, on: 'rock', a: 0.6 }, { id: 'kuchi', x: 3.65, z: -53.2, on: 'rock', a: -0.8 },
  { id: 'yohaku', x: 2, z: -60.6, on: 'stand', a: 0, need: 'wave' }, { id: 'atogaki', x: -1.8, z: -57.6, on: 'rock', a: 0.8, need: 'dawn' },
];
// すわれる所。x, z にすわって yaw の方を見る
export const SEATS = [
  { id: 'clearing', x: -7.05, z: 12.4, yaw: -1.35, pitch: 0.05, h: 1.12 }, { id: 'pool', x: -16.6, z: -9, yaw: 1.57, pitch: -0.1, h: 1.05 }, { id: 'window', x: 12.2, z: -18.1, yaw: -0.5, pitch: 0, h: 1.05 }, { id: 'dome', x: -1, z: -42.6, yaw: Math.PI, pitch: 0.34, h: 0.95 }, { id: 'tree', x: 5.6, z: -55.6, yaw: 0.35, pitch: 0.16, h: 1.05 },
];

// ---- ぶつかるもの。円と、太さのある線
export const SOLIDS = [
  ...LAMPS.filter((l) => l.kind !== 'fixed').map((l) => [l.x, l.z, l.kind === 'floor' ? 0.22 : l.kind === 'big' ? 0.75 : l.kind === 'carousel' ? 0.42 : 0.3]), ...PLACES.filter((p) => p.on !== 'floor' && p.on !== 'table').map((p) => [p.x, p.z, p.on === 'bench' ? 0 : 0.34]).filter((s) => s[2]),
  [-7.5, 12.4, 0.55], [-7.5, 11.4, 0.5], [-9.9, 32.6, 0.6], [-17.4, -24, 0.9], [-18.6, -24, 0.7], [-1, -38, 0.95], [13.1, -21.3, 0.3], [14.7, -21.3, 0.3], [2.9, -5.9, 0.2], [7.3, 38.1, 0.3], [HALL.x - 1, HALL.z, 0.62, 'whole'], [HALL.x, HALL.z, 0.62, 'whole'], [HALL.x + 1, HALL.z, 0.62, 'whole'],
];
export const WALLS = [
  { a: [11.2, -11.15], b: [27.35, -11.15], r: 0.3 }, { a: [29.25, -11.15], b: [32, -11.15], r: 0.3 }, { a: [11.2, -6.85], b: [32, -6.85], r: 0.3 }, { a: [32, -11.2], b: [32, -6.8], r: 0.3 },
  { a: [27.3, -11.15], b: [29.3, -11.15], r: 0.35, until: 'cat' }, { a: [LONE.x - 1.0, LONE.z - 1.15], b: [LONE.x + 1.0, LONE.z + 1.15], r: 0.35, until: 'cat' }, { a: [-1.8, GATE.z], b: [1.8, GATE.z], r: 0.25, until: 'gate' }, { a: [0.05, 24.9], b: [-1.4, 24.9], r: 0.35 }, { a: [2.95, 24.9], b: [4.4, 24.9], r: 0.35 },
];
// 動けるようにする。f は できごとの覚え書き(stag, whole, cat, gate)
export function push(x, z, f = {}, r = 0.32) {
  for (let n = 0; n < 3; n++) {
    const d = reach(x, z) + r * 0.6; if (d > 0) { const e = 0.05, gx = reach(x + e, z) - reach(x - e, z), gz = reach(x, z + e) - reach(x, z - e), l = Math.hypot(gx, gz) || 1; x -= (gx / l) * d; z -= (gz / l) * d; }
    if (!f.whole && inPool(x, z, r)) { const o = [x - POOL.x0 + r, POOL.x1 + r - x, z - POOL.z0 + r, POOL.z1 + r - z], m = Math.min(...o); if (m === o[0]) x = POOL.x0 - r; else if (m === o[1]) x = POOL.x1 + r; else if (m === o[2]) z = POOL.z0 - r; else z = POOL.z1 + r; }
    const ring = (cx, cz, cr) => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1e-4; if (l < cr + r) { x = cx + (dx / l) * (cr + r); z = cz + (dz / l) * (cr + r); } };
    if (!f.stag) ring(STAG.x, STAG.z, STAG.r);
    for (const s of SOLIDS) if (!s[3] || f[s[3]]) ring(s[0], s[1], s[2]);
    for (const w of WALLS) if (!w.until || !f[w.until]) { const [, t] = seg(x, z, w.a, w.b); ring(lerp(w.a[0], w.b[0], t), lerp(w.a[1], w.b[1], t), w.r); }
    const dx = x - DOME.x, dz = z - DOME.z, l = Math.hypot(dx, dz); if (l > 6.2 && l < 8.2 && Math.abs(dx) > 1.25) { x = DOME.x + (dx / l) * 6.2; z = DOME.z + (dz / l) * 6.2; }
  }
  return [x, z];
}

// ---- 木の場所。道に近い順に並べる。近い木だけ、根を地面に沿わせて 1 本ずつ作る
export const TREES = (() => {
  const r = rng(77), out = [[-4.7, 35.2, 1.25], [7.2, 33.2, 1.3], [-5.2, 24.6, 0.95], [8.4, 26, 0.9], [-4.9, 42.6, 0.8], [5.4, 44, 0.85], [9.8, 9.6, 1.1], [-10.2, 7.4, 1.2], [7.9, 1.2, 1.0], [-6.4, -1.6, 0.85], [4.3, -14.9, 0.8], [-9.4, -12.1, 0.75], [-12.6, -13.4, 0.9], [4.6, -26, 1.0], [-6, -23.4, 0.9], [7.6, -48, 1.05], [-6.2, -51.4, 1.1], [20.4, -22.6, 0.9], [8.6, -17.6, 0.75], [-22.6, -25.4, 0.95], [-13.4, 35, 0.8], [-41, -9, 1.2]];
  for (let i = 0; i < 9000 && out.length < 330; i++) {
    const x = lerp(BOUND.x0 + 2, BOUND.x1 - 2, r()), z = lerp(BOUND.z0 + 2, BOUND.z1 - 2, r()), d = reach(x, z), R = lerp(0.24, 0.72, r() ** 1.7);
    if (d < R + 1.7 || d > 26 || Math.hypot(x - TREE.x, z - TREE.z) < 14.5 || Math.hypot(x - DOME.x, z - DOME.z) < 10.6 || (x > 9 && x < 35 && z > -13.6 && z < -4.2) || (x > -41 && x < -14 && z > -19 && z < 1) || (Math.abs(x + 9.5) < 4.6 && Math.abs(z - 31.5) < 4.4)) continue;
    if (out.some((t) => Math.hypot(t[0] - x, t[1] - z) < 1.9 + (t[2] + R) * 1.5)) continue; out.push([x, z, R]);
  }
  return out.map(([x, z, R]) => ({ x, z, R, d: reach(x, z), s: Math.floor(r() * 1e6) })).sort((a, b) => a.d - a.R * 1.5 - (b.d - b.R * 1.5));
})();

// ---- 道さがし。クリックした所まで、角をよけて歩く
const NS = 0.3, memo = new Map(); const open = (i, j, f, id) => { const k = `${id}${i},${j}`; let v = memo.get(k); if (v === undefined) { const x = i * NS, z = j * NS, [a, b] = push(x, z, f); v = Math.hypot(a - x, b - z) < 0.03; memo.set(k, v); } return v; };
const clear = (a, b, f) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.12); for (let i = 1; i <= n; i++) { const x = lerp(a[0], b[0], i / n), z = lerp(a[1], b[1], i / n), [p, q] = push(x, z, f); if (Math.hypot(p - x, q - z) > 0.05) return false; } return true; };
// (x, z) から (tx, tz) の r m 以内までの折れ線。行けないときは、いちばん近い所まで
export function route(x, z, tx, tz, r, f = {}) {
  const id = ['stag', 'whole', 'cat', 'gate'].map((k) => (f[k] ? 1 : 0)).join(''), key = (i, j) => (i + 500) * 1000 + j + 500, s = [Math.round(x / NS), Math.round(z / NS)], prev = new Map([[key(...s), null]]), q = [s]; let best = s, bd = 1e9;
  for (let h = 0; h < q.length; h++) { const c = q[h], d = Math.hypot(c[0] * NS - tx, c[1] * NS - tz); if (d < bd) { bd = d; best = c; if (d < Math.max(r, 0.25)) break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const i = c[0] + a, j = c[1] + b, k = key(i, j); if (prev.has(k) || !open(i, j, f, id) || (a && b && !(open(c[0] + a, c[1], f, id) && open(c[0], c[1] + b, f, id)))) continue; prev.set(k, c); q.push([i, j]); } }
  const P = []; for (let c = best; c; c = prev.get(key(...c))) P.push([c[0] * NS, c[1] * NS]); P.reverse(); P[0] = [x, z]; const out = []; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 40); while (j > i + 1 && !clear(P[i], P[j], f)) j--; out.push(P[j]); i = j; } return { way: out, left: bd };
}
