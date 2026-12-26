// 森のぬし。はじめは苔の小山と枯れ木に見える、大きな鹿。角に三本のろうそくが立っている。
// からだは「丸い棒」をなめらかにつないだ形から面を起こし、骨で動かす。
import * as THREE from '../../lib/three.min.js';
import { MAT } from './forest.js';
import { surface } from '../gfx/shade.js';
import { LAYER } from '../gfx/tex.js';
import { Mesh3, V3, at, curve, put } from './kit.js';
import { candleGeo } from './props.js';
import { ground, STAG } from '../land.js';
import { clamp, lerp, smooth, noise, fbm, rng, damp } from '../util.js';

// 立った姿の関節。x が前、y が上、z が右
const J = { root: [-0.2, 2.75, 0], hips: [-1.35, 2.82, 0], chest: [0.95, 2.72, 0], neck: [1.35, 3.12, 0], neck2: [1.86, 3.86, 0], head: [2.28, 4.52, 0], nose: [3.2, 4.16, 0], tail: [-2.0, 3.0, 0], tailE: [-2.34, 2.5, 0], fu: [1.12, 2.55, 0.4], fl: [0.82, 1.82, 0.42], fc: [1.0, 0.98, 0.42], fh: [0.98, 0.26, 0.42], fe: [1.14, 0.03, 0.42], hu: [-1.35, 2.6, 0.38], hl: [-0.86, 1.86, 0.42], hc: [-1.62, 1.12, 0.42], hh: [-1.5, 0.26, 0.42], he: [-1.34, 0.03, 0.42] };
// 骨: 名前、親、はじまり、おわり、太さ(はじまりとおわり)
const S = (s) => [['fu', 'chest', 'fu', 'fl', 0.42, 0.24], ['fl', 'fu', 'fl', 'fc', 0.22, 0.135], ['fc', 'fl', 'fc', 'fh', 0.13, 0.095], ['fh', 'fc', 'fh', 'fe', 0.105, 0.13], ['hu', 'hips', 'hu', 'hl', 0.52, 0.27], ['hl', 'hu', 'hl', 'hc', 0.25, 0.13], ['hc', 'hl', 'hc', 'hh', 0.135, 0.095], ['hh', 'hc', 'hh', 'he', 0.105, 0.13]].map(([n, p, a, b, r, q]) => [n + s, ['chest', 'hips'].includes(p) ? p : p + s, a, b, r, q, s === 'l' ? -1 : 1]);
const BONES = [['root', null, 'root', 'root', 0.7, 0.7], ['hips', 'root', 'hips', 'root', 0.68, 0.7], ['chest', 'root', 'chest', 'root', 0.8, 0.72], ['neck', 'chest', 'neck', 'neck2', 0.6, 0.45], ['neck2', 'neck', 'neck2', 'head', 0.45, 0.34], ['head', 'neck2', 'head', 'nose', 0.33, 0.155], ['tail', 'hips', 'tail', 'tailE', 0.16, 0.07], ...S('r'), ...S('l')];
const pos = (n, side = 1) => { const p = J[n]; return V3(p[0], p[1], p[2] * side); }, ID = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

const segs = BONES.map(([, , a, b, r, q, s]) => { const A = pos(a, s), B = pos(b, s), d = B.clone().sub(A); return { a: A, d, l: d.lengthSq() || 1, r, q }; });
const cone = (s, x, y, z) => { const px = x - s.a.x, py = y - s.a.y, pz = z - s.a.z, t = clamp((px * s.d.x + py * s.d.y + pz * s.d.z) / s.l); return Math.hypot(px - s.d.x * t, py - s.d.y * t, pz - s.d.z * t) - lerp(s.r, s.q, t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const X = [ // 骨のない肉づき。胸もと、たてがみ、頬、耳
  { a: V3(1.25, 2.3, 0), d: V3(0.35, 0.75, 0), r: 0.46, q: 0.5 }, { a: V3(-0.9, 2.35, 0), d: V3(1.6, -0.1, 0), r: 0.56, q: 0.68 }, { a: V3(1.55, 3.0, 0), d: V3(0.6, 0.9, 0), r: 0.44, q: 0.34 }, { a: V3(2.36, 4.36, 0), d: V3(0.25, -0.1, 0), r: 0.27, q: 0.2 }, { a: V3(1.0, 3.2, 0), d: V3(-0.5, -0.02, 0), r: 0.42, q: 0.34 },
  ...[-1, 1].map((s) => ({ a: V3(2.12, 4.7, s * 0.24), d: V3(-0.3, 0.16, s * 0.62), r: 0.115, q: 0.035, k: 0.08 })), ...[-1, 1].map((s) => ({ a: V3(2.52, 4.62, s * 0.2), d: V3(0.14, -0.05, 0), r: 0.075, q: 0.06, k: 0.1 })),
].map((s) => ({ ...s, l: s.d.lengthSq() }));
// 顔は、首より細くする
const face = (x, y) => smooth(1.95, 2.5, x) * smooth(3.7, 4.1, y);
function sdf(x, y, z) {
  const fc = face(x, y); z *= 1 + 0.42 * fc;
  let d = 1e9; for (let i = 0; i < segs.length; i++) { const c = cone(segs[i], x, y, z); d = smin(d, c, i > 6 ? 0.2 : 0.42); } for (const s of X) d = smin(d, cone(s, x, y, z), s.k ?? 0.36);
  if (d < 0.35) { const a = Math.atan2(z, y - 2.8), up = smooth(1.2, 2.4, y), rib = Math.sin((x * 1.1 + y * 1.6 + noise(x * 1.3, y * 1.3, z * 1.3) * 1.5) * 5.2 + a * 2.2); d -= (1 - fc * 0.75) * up * 0.045 * rib * (0.6 + 0.4 * noise(x * 2, y * 2, z * 2)) + (1 - fc * 0.6) * 0.1 * fbm(x * 1.7, y * 1.7, z * 1.7 + 4, 4) * (0.35 + up * 0.65); }
  if (fc > 0) d += 0.05 * fc * Math.exp(-((x - 2.62) ** 2 + (y - 4.6) ** 2) / 0.012) * smooth(0.12, 0.3, Math.abs(z)); return d;
}
// 面を起こす(ます目ごとに 1 点を置く方式)
function body(res) {
  const lo = V3(-2.9, -0.2, -1.35), nx = Math.ceil(6.5 / res), ny = Math.ceil(5.4 / res), nz = Math.ceil(2.7 / res), g = new Float32Array((nx + 1) * (ny + 1) * (nz + 1)), I = (i, j, k) => (k * (ny + 1) + j) * (nx + 1) + i, m = new Mesh3(), id = new Int32Array(g.length).fill(-1);
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) g[I(i, j, k)] = sdf(lo.x + i * res, lo.y + j * res, lo.z + k * res);
  const C = []; for (let q = 0; q < 8; q++) C.push([q & 1, (q >> 1) & 1, (q >> 2) & 1]); const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = C.map(([a, b, c]) => g[I(i + a, j + b, k + c)]); let s = 0; for (const x of v) if (x < 0) s++; if (!s || s === 8) continue; let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += lerp(C[a][0], C[b][0], t); y += lerp(C[a][1], C[b][1], t); z += lerp(C[a][2], C[b][2], t); n++; } id[I(i, j, k)] = m.vert(lo.x + (i + x / n) * res, lo.y + (j + y / n) * res, lo.z + (k + z / n) * res); }
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { const a = g[I(i, j, k)] < 0; for (const [ax, u, w] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) { const b = g[I(i + ax[0], j + ax[1], k + ax[2])] < 0; if (a === b) continue; const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([p, r]) => id[I(i - p * u[0] - r * w[0], j - p * u[1] - r * w[1], k - p * u[2] - r * w[2])]); if (q.some((x) => x < 0)) continue; a ? m.quad(q[0], q[1], q[2], q[3]) : m.quad(q[0], q[3], q[2], q[1]); } }
  m.smooth(); return m;
}
// どの骨についていくか
function weights(m, fix) { const si = [], sw = []; for (let i = 0; i < m.count; i++) { const [x, y, z] = fix ? fix[i] : [m.p[i * 3], m.p[i * 3 + 1], m.p[i * 3 + 2]], w = segs.map((s, k) => { if (k === 0) return 1 / (Math.max(cone(s, x, y, z), 0) + 0.12) ** 3 * 0.4; if (k > 6 && Math.sign(s.a.z) !== Math.sign(z || 1)) return 0; return 1 / (Math.max(cone(s, x, y, z), 0) + 0.05 + (k > 6 ? 0.03 : 0.02)) ** 3; }).map((v, k) => [v, k]).sort((a, b) => b[0] - a[0]).slice(0, 4), t = w.reduce((q, e) => q + e[0], 0); for (const [v, k] of w) { si.push(k); sw.push(v / t); } } return [si, sw]; }
const skinned = (m, fix) => { const g = m.geo(), [a, b] = weights(m, fix); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(a, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(b, 4)); return g; };

// 角。左右に太い枝が 1 本ずつ、そこから先が分かれる
function antlers() {
  const m = new Mesh3(), tips = [], ivy = new Mesh3(), r = rng(8); for (const s of [-1, 1]) { const P = (x, y, z) => V3(x, y, z * s), main = curve([P(-0.02, 0.18, 0.13), P(-0.25, 0.62, 0.42), P(-0.62, 1.2, 0.98), P(-0.66, 1.95, 1.46), P(-0.25, 2.7, 1.72), P(0.22, 3.2, 1.6)], 30, 0.07, s * 3 + 5), rad = (t) => 0.115 * (1 - t * 0.8) + 0.012, bark = { uv: [1, 0.9], moss: 0.12 }; m.tube(main, (t, g) => rad(t) * (1 + 0.14 * Math.sin(g * 3 + t * 22)) * (1 + 0.5 * Math.exp(-t * 26)), 10, { ...bark, cap: true });
    const tine = (i, to, w = 1) => { const a = main[i], b = P(...to), mid = a.clone().lerp(b, 0.45).add(V3((r() - 0.5) * 0.18, -0.13, (r() - 0.5) * 0.18)), c = curve([a, mid, b], 12, 0.035, i + s), R = rad(i / 30) * 0.74 * w; m.tube(c, (t, g) => R * (1 - t * 0.86) * (1 + 0.12 * Math.sin(g * 3 + t * 15)) + 0.007, 8, { ...bark, cap: true }); tips.push(b); return c; };
    const f = tine(3, [0.92, 0.95, 0.44]); tine(7, [0.42, 1.52, 1.02], 0.8); const h = tine(13, [0.34, 2.25, 0.86], 0.95), k = tine(18, [-1.25, 2.72, 1.98], 1); tine(22, [0.62, 2.76, 2.2], 0.9); tine(25, [-0.42, 3.36, 1.42], 0.9); for (const [q, t, e] of [[f, 8, [0.5, 1.22, 0.62]], [h, 8, [0.42, 2.42, 1.22]], [k, 7, [-1.35, 2.3, 1.42]]]) { const a = q[t], b = P(...e); m.tube(curve([a, a.clone().lerp(b, 0.5).add(V3(0, -0.05, 0)), b], 7), (w) => 0.026 * (1 - w * 0.8) + 0.004, 6, bark); }
    for (const c of [main.slice(8), k, h, main.slice(4)]) for (let i = 0; i < 2; i++) { const p = c[Math.floor(r() * (c.length - 1))], a = r() * 6.28, w = 0.16 + r() * 0.12, l = 0.4 + r() * 0.55; ivy.card(1, V3(p.x, p.y, p.z), V3(p.x, p.y - l, p.z), V3(Math.cos(a) * w, 0, Math.sin(a) * w), { seg: 2, v0: 0.01, v1: 0.99, ao0: 0.9, ao1: 0.8, up: 0.1, sway: 0.7 }); }
  } return { m, ivy, tips };
}

// 姿。骨ごとに [前後のまげ, 左右のまげ, ひねり]
const LIE = { root: [0.0, 0, -0.1], hips: [-0.05, 0, 0], chest: [0.05, -0.08, 0], neck: [-1.516, -1.173, 0.233], neck2: [0.094, -0.007, 0.159], head: [1.294, -0.83, 0.721], tail: [0.3, 0, 0], fur: [-0.95, 0, -0.42], flr: [2.35, 0, 0], fcr: [-2.7, 0, 0], fhr: [-0.5, 0, 0], ful: [-0.75, 0, 0.42], fll: [2.15, 0, 0], fcl: [-2.75, 0, 0], fhl: [-0.5, 0, 0], hur: [0.75, 0, -0.5], hlr: [-1.5, 0, 0], hcr: [2.05, 0, 0], hhr: [0.5, 0, 0], hul: [0.65, 0, 0.5], hll: [-1.4, 0, 0], hcl: [2.0, 0, 0], hhl: [0.5, 0, 0] };

export class Stag {
  static LIE = LIE;
  constructor(scene, lights, flames) {
    this.g = new THREE.Group(); scene.add(this.g); this.scene = scene; this.yaw = 0; this.pos = V3(STAG.x + 0.1, 0, STAG.z - 0.55); this.bones = BONES.map(([n, , a, , , , s]) => { const b = new THREE.Bone(); b.name = n; b.userData.rest = pos(a, s); return b; }); BONES.forEach(([, p], i) => { const b = this.bones[i], P = p ? this.bones[ID[p]] : null; b.position.copy(b.userData.rest); if (P) { b.position.sub(P.userData.rest); P.add(b); } }); this.inner = new THREE.Group(); this.inner.add(this.bones[0]); this.g.add(this.inner); this.base = this.bones.map((b) => b.position.clone());
    const skel = (this.skel = new THREE.Skeleton(this.bones)); this.inner.updateMatrixWorld(true); skel.calculateInverses(); const B = body(0.078), fur = surface({ layer: LAYER.bark, scale: 0.52, flags: ['LOCAL'], bump: 1.5, moss: 0.3, tint: [0.92, 0.86, 0.72], damp: 0.4 }); this.mat = fur; for (let i = 0; i < B.count; i++) { const x = B.p[i * 3], y = B.p[i * 3 + 1], z = B.p[i * 3 + 2], ny = B.n[i * 3 + 1]; B.c[i * 3] = 0.62 + 0.38 * smooth(-0.9, 0.3, ny); B.c[i * 3 + 1] = 0.34 * smooth(2.4, 3.3, y) * smooth(-0.1, 0.7, ny) - 0.42 * smooth(1.7, 0.9, y) - 0.5 * smooth(2.4, 2.9, x) + 0.1 * smooth(1.6, 1.0, Math.abs(x - 1.5)); B.c[i * 3 + 2] = 0; const ey = Math.exp(-((x - 2.62) ** 2 + (y - 4.59) ** 2) / 0.02) * smooth(0.06, 0.16, Math.abs(z)), no = smooth(0.26, 0.1, Math.hypot(x - 3.28, y - 4.12, z)); B.c[i * 3] *= 1 - 0.75 * Math.max(ey, no); B.c[i * 3 + 1] -= 0.4 * (ey + no); }
    const mk = (geo, mat, card) => { const o = new THREE.SkinnedMesh(geo, mat); o.bind(skel, new THREE.Matrix4()); o.frustumCulled = false; o.layers.enable(card ? 3 : 2); this.g.add(o); return o; }; this.body = mk(skinned(B), fur);
    // 背中の草木
    const L = new Mesh3(), fix = [], r = rng(6), up = V3(0, 1, 0); let made = 0; for (let t = 0; t < 5000 && made < 120; t++) { const i = Math.floor(r() * B.count), n = V3(B.n[i * 3], B.n[i * 3 + 1], B.n[i * 3 + 2]), p = V3(B.p[i * 3], B.p[i * 3 + 1], B.p[i * 3 + 2]); if (n.y < 0.32 || p.y < 2.6 || p.x > 2.0) continue; made++; const q = new THREE.Quaternion().setFromUnitVectors(up, n.clone().lerp(up, 0.35).normalize()), k = made % 3 === 0 ? 0 : 1, c = new Mesh3(); if (k === 0) { const N = 7; for (let j = 0; j < N; j++) { const a = (j + r() * 0.6) / N * 6.283, l = 0.34 + r() * 0.34, d = V3(Math.cos(a), 0.8 + r() * 0.5, Math.sin(a)).normalize().multiplyScalar(l); c.card(0, V3(0, -0.04, 0), d, V3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(l * 0.34), { seg: 4, u0: 0.14, u1: 0.86, bend: V3(Math.cos(a) * l * 0.4, -l * 0.6, Math.sin(a) * l * 0.4), ao0: 0.35 }); } } else { const cell = r() < 0.7 ? 7 : 3, w = 0.36 + r() * 0.3, h = cell === 7 ? 0.2 : 0.34; for (let j = 0; j < 3; j++) { const a = j * 1.05 + r(), sd = V3(Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2); c.card(cell, V3(0, -0.05, 0), V3(0, h, 0), sd, { ao0: 0.4, up: 1, v1: cell === 7 ? 0.45 : 0.015 }); } } L.add(c, new THREE.Matrix4().compose(p, q, V3(1, 1, 1))); while (fix.length < L.count) fix.push([p.x, p.y, p.z]); }
    // のど もとの、長い苔
    for (let i = 0; i < 26; i++) { const t = r(), p = V3(lerp(1.2, 2.2, t), lerp(2.35, 4.0, t) - 0.05, (r() - 0.5) * 0.7), a = r() * 3.14, l = 0.35 + r() * 0.4; L.card(1, p, V3(p.x, p.y - l, p.z), V3(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2), { seg: 2, v0: 0.01, v1: 0.99, ao0: 0.7, ao1: 0.8, up: 0.2, sway: 0.6 }); while (fix.length < L.count) fix.push([p.x, p.y, p.z]); }
    this.leaf = mk(skinned(L, fix), MAT.card, true);
    const A = antlers(), H = this.bones[ID.head]; this.antler = put(H, A.m.geo(), surface({ layer: LAYER.bark, scale: 1, flags: ['UVMAP'], bump: 1.2, moss: 0.08, damp: 0.4, tint: [1.0, 0.95, 0.85] })); this.strand = put(H, A.ivy.geo(), MAT.card, { card: true }); for (const o of [this.antler, this.strand]) o.frustumCulled = false;
    // 目。眠っているあいだは閉じている
    let ez = 0.6; while (ez > 0.05 && sdf(2.62, 4.59, ez) > 0) ez -= 0.004; this.eyes = [-1, 1].map((s) => { const g = new Mesh3().turn(Array.from({ length: 9 }, (_, i) => [Math.sin(i / 8 * 3.1416) * 0.068, -Math.cos(i / 8 * 3.1416) * 0.068]), 14), o = put(H, g.geo(), surface({ layer: LAYER.leather, flags: ['DRY', 'LOCAL'], tint: [0.12, 0.09, 0.06], rough: 0.12, bump: 0 }), { cast: false }); o.position.set(0.34, 0.07, s * (ez - 0.018)); return o; });
    // 角のろうそく三本。手のとどく枝先に立てる
    const wax = MAT.wax; this.can = [[0.92, 0.95, 0.44], [0.92, 0.95, -0.44], [0.34, 2.25, 0.86]].map((p, i) => { const l = lights.add({ id: 's' + (i + 1), x: 0, y: 0, z: 0, r: 9, i: 0.72, c: [1, 0.55, 0.23] }); const g = new THREE.Group(); g.position.set(...p); H.add(g); const m = new THREE.InstancedMesh(candleGeo(i + 11), wax, 2); m.setMatrixAt(0, at(0, -0.01, 0, i, [0.036, 0.17, 0.036])); m.setMatrixAt(1, at(0.05, -0.07, 0.03, i, [0.026, 0.12, 0.026])); const w = new THREE.Color(0, 0, 0); m.setColorAt(0, w); m.setColorAt(1, w); m.frustumCulled = false; g.add(m); return { l, g, m, f: [flames.add(0, 0, 0, 0.052, l), flames.add(0, 0, 0, 0.04, l, 0.15)] }; });
    this.t = -1; this.stir = 0; this.walk = 0; this.gone = false; this.look = 0; this.breath = 0; this.shake = 0; this.bow = 0; this.pose(0, 0); this.sync();
  }
  // k: 0 ねている 〜 1 立っている。w は歩きの進みぐあい
  pose(k, time) {
    const seg = (a, b) => smooth(a, b, k), nk = seg(0.02, 0.38), hi = seg(0.3, 0.68), fr = seg(0.46, 0.92), br = Math.sin(time * 0.75) * (1 - k * 0.6), B = this.bones, st = this.stir, w = this.walk, wk = this.gait || 0;
    for (const [n] of BONES) { const o = B[ID[n]], L = LIE[n] || [0, 0, 0], front = /^f/.test(n), hind = /^h[ulch]/.test(n) && n !== 'hips' && n !== 'head', q = n.startsWith('neck') || n === 'head' ? nk : hind ? hi : front ? fr : n === 'root' ? hi : seg(0.2, 0.8); let a = L[0] * (1 - q), b = L[1] * (1 - q), c = L[2] * (1 - q);
      if (n === 'root') a += -0.34 * hi * (1 - fr); if (n === 'chest') a += 0.1 * hi * (1 - fr);
      if (n === 'neck') { a += 0.02 * br + st * 0.05 - 0.1 * Math.sin(k * 3.14) - 0.05 * wk + 0.045 * wk * Math.sin(w * 2 + 0.4); b += this.look * 0.4; } if (n === 'neck2') { a += -0.06 * wk; b += this.look * 0.45; } if (n === 'neck2') a -= 0.16 * this.bow; if (n === 'head') { a += -0.42 * this.bow + 0.03 * br * (1 - k) + st * 0.05 * Math.sin(time * 2.1) + 0.08 * wk - 0.05 * wk * Math.sin(w * 2 + 0.4) + 0.3 * seg(0.05, 0.3) * seg(0.7, 0.3); b += this.look * 0.4 + this.shake * Math.sin(time * 9) * 0.1; c += this.look * 0.12 + this.shake * Math.cos(time * 9) * 0.1; } if (n === 'tail') b += 0.2 * Math.sin(time * 1.3) * k;
      // 歩き。右後ろ、右前、左後ろ、左前の順
      if (wk && (front || hind)) { const l = n.endsWith('l'), ph = w + (l ? 3.1416 : 0) + (front ? 1.5708 : 0), sw = Math.sin(ph), up = Math.max(0, Math.cos(ph)); const p = n.slice(0, 2); if (p === 'fu') a += wk * (0.3 * sw + 0.08 * up); if (p === 'fl') a += wk * (0.62 * up - 0.02); if (p === 'fc') a += -wk * 1.05 * up; if (p === 'fh') a += -wk * (0.5 * up - 0.18 * sw); if (p === 'hu') a += wk * (0.29 * sw + 0.2 * up); if (p === 'hl') a += -wk * 0.62 * up; if (p === 'hc') a += wk * 0.72 * up; if (p === 'hh') a += -wk * (0.5 * up + 0.12 * sw); }
      o.rotation.set(c, b, a, 'YZX'); if (n === 'chest') o.scale.setScalar(1 + 0.012 * br); }
    // いちばん低い所が地面につくように、からだの高さを決める
    const R = B[0]; R.position.set(-0.2, 0, 0); this.inner.position.set(0, 0, 0); this.inner.updateMatrixWorld(true); const v = V3(), gi = new THREE.Matrix4().copy(this.g.matrixWorld).invert(); let lo = 1e9; for (const [n, , , e, , q, s] of BONES) { if (n === 'root' || n === 'tail') continue; const o = B[ID[n]], rest = o.userData.rest, y = v.copy(pos(e, s)).sub(rest).applyMatrix4(o.matrixWorld).applyMatrix4(gi).y; const y0 = v.setFromMatrixPosition(o.matrixWorld).applyMatrix4(gi).y; const body = ['hips', 'chest'].includes(n); lo = Math.min(lo, body ? y0 - lerp(0.34, 0.6, hi) : n === 'head' ? y - 0.05 + 0.2 * (1 - nk) : y - q * 0.75 + 0.42 * (1 - hi), body ? 9 : n === 'head' || n.startsWith('neck') ? y0 - 0.2 + 0.3 * (1 - nk) : 9); }
    this.low = this.low === undefined ? lo : lo; R.position.y = -lo + 0.018 * br * (1 - k) + (this.gait || 0) * 0.035 * Math.sin(this.walk * 2);
  }
  sync() { const p = this.pos, c = Math.cos(this.yaw), s = Math.sin(this.yaw); let y = 0; for (const [a, b] of [[1.1, 0.4], [1.1, -0.4], [-1.5, 0.4], [-1.5, -0.4]]) y += ground(p.x + c * a + s * b, p.z - s * a + c * b) / 4; this.g.position.set(p.x, y - 0.06, p.z); this.g.rotation.y = this.yaw; this.g.updateMatrixWorld(true); const v = V3(); for (const q of this.can) { v.setFromMatrixPosition(q.g.matrixWorld); q.l.p.set(v.x, v.y + 0.3, v.z); q.f[0].x = v.x; q.f[0].y = v.y + 0.175; q.f[0].z = v.z; v.set(0.05, -0.07, 0.03).applyMatrix4(q.g.matrixWorld); q.f[1].x = v.x; q.f[1].y = v.y + 0.125; q.f[1].z = v.z; const k = q.l.on; q.m.instanceColor.setXYZ(0, k, k, k); q.m.instanceColor.setXYZ(1, k, k, k); q.m.instanceColor.needsUpdate = true; } }
  start() { if (this.t < 0) this.t = 0; }
  // 立ち上がり、こちらを見て、東の霧へ歩いていく
  update(dt, time, eye) {
    if (this.gone) return; if (this.still) { const w = Math.atan2(-(eye.z - this.pos.z), eye.x - this.pos.x) - this.yaw; this.look = damp(this.look, clamp(Math.atan2(Math.sin(w), Math.cos(w)), -1.4, 1.4) / 1.25, 0.8, dt); this.bow = 0.45; this.shake = smooth(0.985, 1, Math.sin(time * 0.21)); this.pose(1, time); this.sync(); return; }
    if (this.t >= 0) this.t += dt; const t = this.t, k = t < 0 ? 0 : smooth(1.2, 12.5, t) * 0.55 + clamp((t - 1.2) / 11.3) * 0.45; const PATH = [[0.1, 2.05], [2.5, 3.0], [5.5, 4.2], [8.8, 5.6], [12.5, 7.2], [16, 8.2], [21, 8], [28, 7], [38, 6]];
    this.eyeK = t < 0 ? 0 : smooth(3.2, 4.6, t); for (const e of this.eyes) e.scale.setScalar(0.001 + this.eyeK); const lk = t < 0 ? 0 : smooth(12.5, 14.5, t) * smooth(20.5, 18, t); if (eye) { const dx = eye.x - this.g.position.x, dz = eye.z - this.g.position.z, want = Math.atan2(-dz, dx) - this.yaw; this.lookT = clamp(Math.atan2(Math.sin(want), Math.cos(want)), -1.5, 1.5) / 1.25; } this.look = damp(this.look, lk * (this.lookT || 0), 2, dt); this.bow = damp(this.bow, lk, 1.6, dt); this.shake = t > 0 ? smooth(8.8, 9.4, t) * smooth(11.6, 10.6, t) : 0;
    const go = t < 0 ? 0 : smooth(19.5, 22, t); this.gait = go; if (go > 0) { const sp = 1.55 * go; this.s = (this.s || 0) + sp * dt; this.walk += dt * sp * 1.62; let d = this.s, i = 0; while (i < PATH.length - 2) { const l = Math.hypot(PATH[i + 1][0] - PATH[i][0], PATH[i + 1][1] - PATH[i][1]); if (d < l) break; d -= l; i++; } const a = PATH[i], b = PATH[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = d / l; this.pos.set(lerp(a[0], b[0], u), 0, lerp(a[1], b[1], u)); const y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); this.yaw = damp(this.yaw, y, 0.7, dt); if (this.s > 34) this.leave(); }
    this.pose(k, time); this.sync(); this.k = k;
  }
  // 夜明けに、もういちど会う
  appear(x, z, yaw) { this.pos.set(x, 0, z); this.yaw = yaw; this.gone = false; this.still = true; this.g.visible = true; this.gait = 0; this.look = 0; for (const e of this.eyes) e.scale.setScalar(1); for (const q of this.can) { q.l.gone = false; q.l.baked = false; q.l.want = 1; } this.pose(1, 0); this.sync(); }
  leave() { this.gone = true; this.g.visible = false; for (const q of this.can) { q.l.want = q.l.on = 0; q.l.gone = true; } }
}
