// 島に置く物の形。1 単位がだいたいコネの背丈。どれも原点が足もと。
import * as THREE from 'three';
import { clay, ball, egg, cap, rope, box, cyl, ring, gable, tilt, move, U, cut, both, puff } from '../clay/sdf.js';
import { rng, TAU, hex, mix3 } from '../util.js';

export const K = {
  cream: '#fbf0dd', milk: '#fffaf0', peach: '#f9c3a7', coral: '#f3a093', rose: '#f5b3bf', berry: '#e58aa0', mint: '#a8dcc0', leaf: '#b9d98a', moss: '#9ccf9a', teal: '#8fd0c8', sky: '#a9d2ee', lilac: '#c9b8ea', plum: '#a58fc9',
  lemon: '#fbe08d', honey: '#f3c26b', wood: '#c69a7c', bark: '#a97f6b', cocoa: '#8e6a5e', stone: '#d5cfe0', pebble: '#e7dfe2', ink: '#4b3a46', water: '#9fd9dc',
};
const M4 = () => new THREE.Matrix4();
export const place = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => M4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));

const leafy = (list, k = 0.3) => U(k, ...list.map((b) => ball(...b)));

export const trees = [
  () => clay([ // もこもこの木
    { f: U(0.2, cap(0, -0.2, 0, 0.08, 2.1, 0, 0.42, 0.27), cap(0, 0, 0, 0.55, -0.12, 0.2, 0.26, 0.1), cap(0, 0, 0, -0.5, -0.12, 0.25, 0.26, 0.1), cap(0, 0, 0, 0.05, -0.12, -0.55, 0.26, 0.1), cap(0.05, 1.5, 0, 0.8, 2.3, 0.2, 0.17, 0.12)), c: K.wood, h: 0.11 },
    { f: leafy([[0, 3.1, 0, 1.28], [0.95, 2.75, 0.25, 0.82], [-0.95, 2.85, 0.2, 0.86], [0.1, 2.7, -0.95, 0.8], [0.2, 2.65, 0.9, 0.78], [0.35, 4.0, 0.05, 0.78], [-0.55, 3.8, -0.3, 0.68]], 0.22), c: K.mint, h: 0.17, lump: 0.09, lf: 1.5 },
  ], { ao: 0.9 }),
  () => clay([ // たまごの木
    { f: U(0.15, cap(0, -0.2, 0, -0.05, 1.7, 0, 0.36, 0.23), cap(0, 0, 0, 0.42, -0.12, 0.15, 0.2, 0.09), cap(0, 0, 0, -0.35, -0.12, -0.3, 0.2, 0.09)), c: K.bark, h: 0.1 },
    { f: U(0.35, egg(0, 2.95, 0, 1.12, 1.6, 1.12), ball(0.62, 2.2, 0.42, 0.62), ball(-0.6, 2.35, -0.3, 0.62)), c: K.leaf, h: 0.17, lump: 0.08, lf: 1.7 },
  ], { ao: 0.9 }),
  () => clay([ // 花の木
    { f: U(0.18, cap(0, -0.2, 0, 0.15, 1.5, 0, 0.36, 0.25), cap(0.15, 1.5, 0, -0.75, 2.6, 0.1, 0.22, 0.12), cap(0.15, 1.4, 0, 0.95, 2.4, -0.1, 0.22, 0.12), cap(0, 0, 0, 0.42, -0.12, 0.3, 0.22, 0.09), cap(0, 0, 0, -0.45, -0.12, 0.1, 0.22, 0.09)), c: K.cocoa, h: 0.1 },
    { f: leafy([[-0.85, 2.95, 0.1, 0.92], [0.95, 2.85, -0.1, 0.95], [0.05, 3.45, 0.05, 0.95], [0.1, 2.75, 0.75, 0.66], [0.05, 2.75, -0.8, 0.7]], 0.2), c: K.rose, h: 0.16, lump: 0.1, lf: 1.9 },
  ], { ao: 0.9 }),
  () => clay([ // ソフトクリームの木
    { f: cap(0, -0.2, 0, 0, 1, 0, 0.32, 0.25), c: K.wood, h: 0.1 },
    { f: U(0.12, egg(0, 1.25, 0, 1.25, 0.62, 1.25), egg(0.04, 2.0, 0, 1.0, 0.56, 1.0), egg(-0.03, 2.68, 0, 0.74, 0.5, 0.74), egg(0.03, 3.25, 0, 0.48, 0.42, 0.48), cap(0.03, 3.4, 0, 0.16, 3.95, 0, 0.24, 0.07)), c: K.teal, h: 0.15, lump: 0.05, lf: 2 },
  ], { ao: 0.8 }),
];

export const bush = (c = K.moss) => clay([{ f: leafy([[0, 0.3, 0, 0.52], [0.5, 0.2, 0.1, 0.36], [-0.48, 0.22, 0.05, 0.38], [0.1, 0.2, 0.42, 0.34]], 0.15), c, h: 0.09, lump: 0.05, lf: 3 }], { ao: 0.5 });
export const rock = (s = 0) => {
  const f = U(0.25, egg(0, 0.25, 0, 0.85, 0.62, 0.66), egg(0.45 - s * 0.7, 0.12, 0.25, 0.5, 0.4, 0.42));
  return clay([{ f, c: s ? K.pebble : K.stone, h: 0.09, lump: 0.08, lf: 1.6 }, { f: both(puff(f, 0.05), egg(-0.1 + s * 0.25, 0.92, -0.05, 0.62, 0.42, 0.5), 0.05), c: K.moss, h: 0.08, lump: 0.05, lf: 3 }], { ao: 0.6 });
};
export const shroom = (cap1 = K.coral, tall = 1) => {
  const r = rng(tall * 90 + 3), top = 0.95 * tall, dome = cut(egg(0, top, 0, 0.62, 0.5, 0.62), box(0, top - 0.5, 0, 0.9, 0.42, 0.9, 0.05), 0.12);
  const dots = [...Array(7)].map((_, i) => { const a = i * 2.4 + r(), e = i ? 0.55 + r() * 0.5 : 1.45; return ball(Math.cos(a) * Math.cos(e) * 0.6, top + Math.sin(e) * 0.48, Math.sin(a) * Math.cos(e) * 0.6, 0.075 + r() * 0.05); });
  return clay([{ f: U(0.12, cap(0, -0.1, 0, 0.03, top, 0, 0.22, 0.15), ball(0, 0.02, 0, 0.25)), c: K.cream, h: 0.055 }, { f: dome, c: cap1, h: 0.06, lump: 0.025 }, { f: egg(0, top - 0.07, 0, 0.5, 0.06, 0.5), c: K.peach, h: 0.05 }, { f: U(0.01, ...dots), c: K.milk, h: 0.035 }], { ao: 0.45 });
};
export const lantern = () => {
  const solid = clay([
    { f: U(0.08, cap(0, -0.1, 0, 0.04, 2.3, 0, 0.1, 0.075), cap(0.04, 2.25, 0, 0.55, 2.42, 0, 0.065, 0.055), ball(0, 0.05, 0, 0.17)), c: K.cocoa, h: 0.05 },
    { f: U(0.04, cyl(0.55, 2.2, 0, 0.2, 0.045, 0.03, 0.09), cap(0.55, 2.24, 0, 0.55, 2.4, 0, 0.03)), c: K.teal, h: 0.035 }, { f: cyl(0.55, 1.76, 0, 0.14, 0.035, 0.03), c: K.teal, h: 0.035 },
  ]);
  return { solid, glow: clay([{ f: egg(0.55, 1.97, 0, 0.145, 0.19, 0.145), c: K.lemon, h: 0.035 }], { ground: false }) };
};
export const fence = () => clay([
  { f: U(0.05, cap(-0.8, -0.1, 0, -0.78, 0.62, 0, 0.1, 0.085), cap(0.8, -0.1, 0, 0.82, 0.58, 0, 0.1, 0.085)), c: K.wood, h: 0.055 },
  { f: U(0.02, cap(-1.0, 0.42, 0.06, 1.0, 0.38, 0.07, 0.06), cap(-1.0, 0.2, 0.06, 1.0, 0.18, 0.07, 0.055)), c: K.peach, h: 0.05 },
]);
export const steppingStone = (s) => clay([{ f: U(0.1, egg(0, 0, 0, 0.42, 0.1, 0.34), egg(0.12 - s * 0.24, 0, 0.08, 0.32, 0.1, 0.32)), c: s ? K.pebble : K.cream, h: 0.055, lump: 0.02 }], { ao: 0.25 });

// ポットの家
export const pot = () => {
  const body = egg(0, 1.75, 0, 2.05, 1.8, 1.95), door = U(0.03, box(0, 0.62, 1.8, 0.48, 0.66, 0.4, 0.1), tilt(cyl(0, 1.2, 1.8, 0.48, 0.4, 0.08), Math.PI / 2, 0, 0, 0, 1.2, 1.8));
  const win = (a, y) => { const x = Math.sin(a) * 1.93, z = Math.cos(a) * 1.84; return { hole: ball(x, y, z, 0.4), frame: tilt(ring(x, y, z, 0.36, 0.085, 'z'), 0, a, 0, x, y, z), bar: tilt(U(0.02, cap(x - 0.34, y, z, x + 0.34, y, z, 0.04), cap(x, y - 0.34, z, x, y + 0.34, z, 0.04)), 0, a, 0, x, y, z), pane: ball(x * 0.96, y, z * 0.96, 0.33) }; };
  const w1 = win(0.72, 1.95), w2 = win(-0.72, 1.95), w3 = win(2.3, 1.9);
  const petals = [...Array(12)].flatMap((_, i) => { const a = i * 0.93, y = 0.7 + ((i * 37) % 11) * 0.17, r = Math.sqrt(Math.max(0, 1 - ((y - 1.75) / 1.8) ** 2)); return Math.abs(Math.sin(a / 2)) < 0.42 ? [] : [[Math.sin(a) * 2.05 * r, y, Math.cos(a) * 1.95 * r]]; });
  const solid = clay([
    { f: cut(cut(U(0.2, body, cyl(0, 0.12, 0, 1.45, 0.2, 0.1, 1.6)), door, 0.06), U(0.01, w1.hole, w2.hole, w3.hole), 0.06), c: K.cream, h: 0.11, lump: 0.045, lf: 1.4 },
    { f: U(0.02, ...petals.map((p) => ball(...p, 0.17))), c: K.sky, h: 0.07 }, { f: U(0.02, ...petals.map((p) => ball(p[0] * 1.055, p[1], p[2] * 1.055, 0.08))), c: K.lemon, h: 0.045 },
    { f: U(0.12, cap(1.75, 1.35, 0, 2.55, 2.0, 0, 0.42, 0.27), cap(2.55, 2.0, 0, 2.85, 2.75, 0, 0.27, 0.22), ring(2.88, 2.82, 0, 0.17, 0.09)), c: K.peach, h: 0.08 },
    { f: rope([[-1.75, 2.55, 0], [-2.5, 2.7, 0], [-2.85, 2.05, 0], [-2.5, 1.3, 0], [-1.85, 1.0, 0]], 0.18), c: K.peach, h: 0.075 },
    { f: U(0.1, cut(egg(0, 3.1, 0, 1.5, 0.72, 1.45), box(0, 2.55, 0, 2, 0.5, 2, 0.05), 0.08), ring(0, 3.07, 0, 1.38, 0.13)), c: K.coral, h: 0.1, lump: 0.03 }, { f: U(0.08, ball(0, 3.98, 0, 0.27), cyl(0, 3.75, 0, 0.14, 0.12, 0.04)), c: K.lemon, h: 0.06 },
    { f: both(puff(door, -0.05), box(0, 0.7, 1.72, 0.6, 1.2, 0.14, 0.03), 0.03), c: K.mint, h: 0.06 }, { f: ball(0.24, 0.72, 1.92, 0.07), c: K.honey, h: 0.03 },
    { f: U(0.03, ...[...Array(9)].map((_, i) => { const a = Math.PI * (i / 8), x = Math.cos(a) * 0.62, y = i === 0 || i === 8 ? 0.55 : 1.15 + Math.sin(a) * 0.58; return egg(x, y, 1.83 - Math.max(0, y - 1.4) * 0.12, 0.17, 0.15, 0.16); }), egg(0.63, 0.2, 1.72, 0.18, 0.18, 0.16), egg(-0.63, 0.2, 1.72, 0.18, 0.18, 0.16)), c: K.rose, h: 0.06 },
    { f: U(0.02, w1.frame, w1.bar, w2.frame, w2.bar, w3.frame, w3.bar), c: K.wood, h: 0.05 },
    { f: box(0, 0.05, 2.35, 0.7, 0.09, 0.32, 0.06), c: K.stone, h: 0.06 },
  ], { ao: 0.6 });
  return { solid, glow: clay([{ f: U(0.01, w1.pane, w2.pane, w3.pane), c: K.lemon, h: 0.08 }], { ground: false }) };
};

export const windmill = () => ({
  solid: clay([
    { f: cut(cyl(0, 1.85, 0, 1.25, 2, 0.12, 0.85), box(0, 0.55, 1.2, 0.36, 0.72, 0.5, 0.12), 0.05), c: K.milk, h: 0.11, lump: 0.04 },
    { f: U(0.05, ring(0, 1.45, 0, 1.13, 0.09), ring(0, 2.75, 0, 0.99, 0.08)), c: K.sky, h: 0.06 },
    { f: U(0.15, egg(0, 3.9, 0, 1.08, 0.95, 1.08), ball(0, 4.86, 0, 0.2)), c: K.rose, h: 0.1, lump: 0.03 },
    { f: box(0, 0.5, 1.02, 0.34, 0.66, 0.1, 0.08), c: K.wood, h: 0.06 }, { f: ball(0.2, 0.55, 1.14, 0.06), c: K.honey, h: 0.03 }, { f: cap(0, 3.7, 0.7, 0, 3.7, 1.42, 0.16), c: K.wood, h: 0.06 }, { f: ring(0, 2.15, 0.99, 0.26, 0.07, 'z'), c: K.wood, h: 0.045 },
  ], { ao: 0.6 }),
  glow: clay([{ f: ball(0, 2.15, 0.85, 0.26), c: K.lemon, h: 0.05 }], { ground: false }),
  sails: clay([{ f: ball(0, 0, 0, 0.24), c: K.honey, h: 0.05 }, ...[0, 1, 2, 3].flatMap((i) => {
    const a = (i * Math.PI) / 2, t = (f) => tilt(f, 0, 0, a);
    return [{ f: t(cap(0, 0.1, 0, 0, 2.3, 0, 0.07, 0.055)), c: K.wood, h: 0.05 }, { f: t(tilt(box(0.3, 1.45, 0.02, 0.28, 0.82, 0.05, 0.05), 0, 0.22, 0)), c: [K.peach, K.lemon, K.mint, K.lilac][i], h: 0.06 }];
  })], { ground: false, ao: 0.3 }),
});
export const lighthouse = () => ({
  solid: clay([
    { f: cyl(0, 1.7, 0, 1.0, 1.9, 0.12, 0.66), c: K.milk, h: 0.1, lump: 0.035, paint: (x, y, z, c) => (Math.floor((y + 0.15 + Math.sin(Math.atan2(z, x) * 3) * 0.04) / 0.72) % 2 ? hex(K.coral) : c) },
    { f: U(0.05, cyl(0, 3.66, 0, 0.95, 0.09, 0.05), cyl(0, 3.6, 0, 0.7, 0.2, 0.08)), c: K.sky, h: 0.07 }, { f: U(0.02, ...[...Array(8)].map((_, i) => cap(Math.cos((i * TAU) / 8) * 0.82, 3.7, Math.sin((i * TAU) / 8) * 0.82, Math.cos((i * TAU) / 8) * 0.82, 4.02, Math.sin((i * TAU) / 8) * 0.82, 0.045)), ring(0, 4.03, 0, 0.82, 0.045)), c: K.milk, h: 0.045 },
    { f: U(0.1, cut(egg(0, 4.6, 0, 0.72, 0.62, 0.72), box(0, 4.2, 0, 1, 0.4, 1, 0.05), 0.05), ball(0, 5.25, 0, 0.13)), c: K.coral, h: 0.07 },
    { f: box(0, 0.5, 0.96, 0.32, 0.6, 0.12, 0.1), c: K.teal, h: 0.06 }, { f: ball(0.18, 0.5, 1.09, 0.055), c: K.honey, h: 0.03 },
  ], { ao: 0.6 }),
  glow: clay([{ f: egg(0, 4.25, 0, 0.4, 0.42, 0.4), c: K.lemon, h: 0.06 }], { ground: false }),
});

export const plank = (len, w, n, arch, posts) => {
  const parts = [], r = rng(41), slab = clay([{ f: box(0, 0, 0, (len / n) * 0.46, 0.07, w, 0.05), c: K.wood, h: 0.05, lump: 0.015 }], { ground: false, ao: 0.2 });
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; parts.push({ geo: slab, m: place(t * len, Math.sin(t * Math.PI) * arch - 0.07 + r() * 0.03, (r() - 0.5) * 0.12, (r() - 0.5) * 0.05, 1, 0, Math.atan(Math.cos(t * Math.PI) * arch * Math.PI / len)), tint: ['#d8ab8a', '#cfa07f', '#deb696'][i % 3] }); }
  const f = [];
  for (let i = 0; i <= posts; i++) for (const s of [-1, 1]) { const x = (i / posts) * len, y = Math.sin((i / posts) * Math.PI) * arch; f.push(cap(x, y - 1.7, s * w, x, y + (arch ? 0.62 : 0.2), s * w, 0.11, 0.1)); }
  if (arch) for (const s of [-1, 1]) f.push(rope([...Array(7)].map((_, i) => [(i / 6) * len, Math.sin((i / 6) * Math.PI) * arch + 0.5, s * w]), 0.06));
  parts.push({ f: U(0.03, ...f), c: K.bark, h: 0.075 });
  return clay(parts, { ground: false, ao: 0.3 });
};

export const lily = (flower) => clay([
  { f: cut(egg(0, 0, 0, 0.62, 0.05, 0.62), tilt(box(0.5, 0, 0, 0.5, 0.3, 0.09, 0.02), 0, 0.5, 0), 0.03), c: K.moss, h: 0.05 },
  ...(flower ? [{ f: U(0.03, ...[...Array(7)].map((_, i) => tilt(egg(0, 0.2, 0.14, 0.09, 0.2, 0.05), 0.5, 0, 0, 0, 0.06, 0)).map((f, i) => tilt(f, 0, (i * TAU) / 7, 0))), c: K.rose, h: 0.035 }, { f: ball(0, 0.14, 0, 0.09), c: K.lemon, h: 0.03 }] : []),
], { ground: false, ao: 0.2 });
export const reed = () => clay([{ f: U(0.02, cap(0, -0.4, 0, 0.05, 1.15, 0, 0.03), cap(0.14, -0.4, 0.05, 0.2, 0.85, 0.05, 0.028), cap(-0.12, -0.4, 0.04, -0.3, 0.8, 0.08, 0.05, 0.015)), c: K.moss, h: 0.03 }, { f: U(0.01, cap(0.05, 0.95, 0, 0.06, 1.25, 0, 0.075), cap(0.2, 0.7, 0.05, 0.21, 0.95, 0.05, 0.065)), c: K.bark, h: 0.03 }], { ground: false });
export const stump = () => clay([{ f: U(0.12, cyl(0, 0.28, 0, 0.5, 0.36, 0.08), cap(0, 0.05, 0, 0.62, -0.08, 0.2, 0.2, 0.09), cap(0, 0.05, 0, -0.5, -0.08, 0.42, 0.2, 0.09), cap(0, 0.05, 0, -0.2, -0.08, -0.62, 0.2, 0.09)), c: K.bark, h: 0.07 }, { f: cyl(0, 0.645, 0, 0.41, 0.03, 0.02), c: K.peach, h: 0.045, paint: (x, y, z, c) => (Math.sin(Math.hypot(x, z) * 38) > 0.55 ? hex('#e0a387') : c) }]);
export const log = () => clay([{ f: tilt(cyl(0, 0, 0, 0.36, 1.1, 0.06), 0, 0, Math.PI / 2), c: K.bark, h: 0.07 }].map((p) => ({ ...p, f: move(p.f, 0, 0.3, 0) })).concat([-1, 1].map((s) => ({ f: move(tilt(cyl(0, 0, 0, 0.28, 0.03, 0.02), 0, 0, Math.PI / 2), s * 1.1, 0.3, 0), c: K.peach, h: 0.05 }))));
export const bench = () => clay([{ f: U(0.02, box(0, 0.45, 0, 0.95, 0.07, 0.3, 0.05), tilt(box(0, 0.85, -0.3, 0.95, 0.2, 0.06, 0.05), -0.18, 0, 0, 0, 0.85, -0.3)), c: K.peach, h: 0.055 }, { f: U(0.03, cap(-0.75, -0.05, 0.18, -0.75, 0.42, 0.16, 0.08), cap(0.75, -0.05, 0.18, 0.75, 0.42, 0.16, 0.08), cap(-0.75, -0.05, -0.2, -0.75, 0.98, -0.36, 0.08), cap(0.75, -0.05, -0.2, 0.75, 0.98, -0.36, 0.08)), c: K.wood, h: 0.05 }]);
export const parasol = () => clay([
  { f: cap(0, -0.2, 0, 0.12, 2.3, 0, 0.06), c: K.milk, h: 0.045 },
  { f: cut(egg(0.12, 1.95, 0, 1.5, 0.72, 1.5), egg(0.12, 1.78, 0, 1.46, 0.7, 1.46), 0.03), c: K.coral, h: 0.075, paint: (x, y, z, c) => (Math.floor(((Math.atan2(z, x - 0.12) / TAU + 1) * 8) % 8) % 2 ? hex(K.milk) : c) }, { f: ball(0.12, 2.72, 0, 0.1), c: K.lemon, h: 0.035 },
], { ao: 0.5 });
export const mat = () => clay([{ f: box(0, 0.03, 0, 0.72, 0.05, 1.15, 0.05), c: K.sky, h: 0.06, paint: (x, y, z, c) => (Math.floor((z + 4) / 0.33) % 2 ? hex(K.milk) : c) }, { f: tilt(cap(-0.4, 0.17, -0.85, 0.4, 0.17, -0.85, 0.14), 0, 0, 0), c: K.lemon, h: 0.05 }]);
export const shell = () => clay([{ f: U(0.03, ...[-0.6, -0.3, 0, 0.3, 0.6].map((a) => tilt(cap(0, 0.12, -0.1, 0, 0.2, 0.42, 0.07, 0.13), 0, a, 0, 0, 0.12, -0.12)), ball(0, 0.1, -0.16, 0.12)), c: K.rose, h: 0.04 }]);
export const starfish = () => clay([{ f: U(0.1, ...[0, 1, 2, 3, 4].map((i) => cap(0, 0.06, 0, Math.cos((i * TAU) / 5) * 0.32, 0.03, Math.sin((i * TAU) / 5) * 0.32, 0.1, 0.05))), c: K.honey, h: 0.035 }]);
export const bottle = () => clay([{ f: move(tilt(U(0.08, cyl(0, 0, 0, 0.17, 0.28, 0.08), cap(0, 0.25, 0, 0, 0.45, 0, 0.075)), 0, 0, 1.25), 0, 0.15, 0), c: K.water, h: 0.035 }, { f: move(tilt(cyl(0, 0.52, 0, 0.075, 0.07, 0.03), 0, 0, 1.25), 0, 0.15, 0), c: K.wood, h: 0.03 }, { f: move(tilt(ring(0, 0, 0, 0.175, 0.03), 0, 0, 1.25), 0, 0.15, 0), c: K.milk, h: 0.025 }]);
export const bucket = () => clay([{ f: cut(cyl(0, 0.2, 0, 0.27, 0.22, 0.04, 0.3), cyl(0, 0.32, 0, 0.22, 0.22, 0.03, 0.25), 0.02), c: K.peach, h: 0.04 }, { f: U(0.01, ring(0, 0.1, 0, 0.285, 0.025), ring(0, 0.32, 0, 0.3, 0.025)), c: K.honey, h: 0.03 }, { f: egg(0.05, 0.4, 0, 0.19, 0.07, 0.15), c: K.milk, h: 0.035 }]);
export const watering = () => clay([{ f: U(0.05, cyl(0, 0.27, 0, 0.27, 0.26, 0.06, 0.24), cap(0.2, 0.2, 0, 0.62, 0.55, 0, 0.07, 0.05), cap(0.6, 0.53, 0, 0.7, 0.61, 0, 0.1, 0.12)), c: K.sky, h: 0.045 }, { f: rope([[-0.2, 0.48, 0], [-0.5, 0.55, 0], [-0.55, 0.28, 0], [-0.24, 0.12, 0]], 0.045), c: K.sky, h: 0.04 }]);
export const signboard = (c = K.lemon) => clay([{ f: cap(0, -0.1, 0, 0.02, 1.15, 0, 0.08, 0.07), c: K.wood, h: 0.045 }, { f: U(0.05, box(0, 0.92, 0.09, 0.5, 0.27, 0.055, 0.05), tilt(box(0.42, 0.92, 0.09, 0.2, 0.2, 0.055, 0.05), 0, 0, Math.PI / 4, 0.42, 0.92, 0.09)), c, h: 0.045 }, { f: U(0.01, cap(-0.3, 1.0, 0.15, 0.3, 0.99, 0.15, 0.025), cap(-0.3, 0.87, 0.15, 0.12, 0.87, 0.15, 0.025)), c: K.cocoa, h: 0.025 }]);
export const noren = () => clay([
  { f: U(0.04, cap(-1.15, -0.1, 0, -1.1, 2.35, 0, 0.12, 0.1), cap(1.15, -0.1, 0, 1.1, 2.35, 0, 0.12, 0.1), cap(-1.4, 2.35, 0, 1.4, 2.35, 0, 0.1), cap(-1.15, 1.95, 0, 1.15, 1.95, 0, 0.06)), c: K.wood, h: 0.06 },
  ...[-0.7, 0, 0.7].map((x, i) => ({ f: box(x, 1.55, 0.02, 0.32, 0.4, 0.045, 0.04), c: K.sky, h: 0.05 })), { f: U(0.02, ...[-0.24, 0, 0.24].map((x) => rope([[x, 1.45, 0.08], [x + 0.04, 1.54, 0.08], [x - 0.03, 1.63, 0.08], [x + 0.02, 1.74, 0.08]], 0.035))), c: K.milk, h: 0.03 },
], { ao: 0.35 });
export const bookPile = () => clay([[0, 0.1, 0.42, 0.1, 0.32, K.berry, 0.1], [0.04, 0.29, 0.38, 0.09, 0.3, K.teal, -0.2], [-0.03, 0.46, 0.34, 0.08, 0.27, K.lemon, 0.25]].flatMap(([x, y, a, b, c, col, r]) => [{ f: tilt(box(x, y, 0, a, b, c, 0.04), 0, r, 0), c: col, h: 0.045 }, { f: tilt(box(x + 0.03, y, 0.02, a, b * 0.62, c, 0.02), 0, r, 0), c: K.milk, h: 0.04 }]));
export const cloud = (s) => clay([{ f: leafy(s ? [[0, 0, 0, 1.3], [1.4, -0.2, 0.1, 0.95], [-1.35, -0.15, 0, 1.0], [0.6, 0.5, 0.1, 0.95], [2.3, -0.4, 0, 0.55]] : [[0, 0, 0, 1.1], [1.1, -0.15, 0.1, 0.8], [-1.05, -0.2, 0, 0.75]], 0.35), c: '#ffffff', h: 0.2, lump: 0.12, lf: 1.2 }], { ground: false, ao: 1 });
export const acorn = () => clay([{ f: U(0.03, egg(0, 0.2, 0, 0.14, 0.19, 0.14), cap(0, 0.06, 0, 0, 0, 0, 0.05, 0.02)), c: K.honey, h: 0.03 }, { f: U(0.02, cut(egg(0, 0.3, 0, 0.175, 0.13, 0.175), box(0, 0.17, 0, 0.3, 0.1, 0.3, 0.02), 0.02), cap(0, 0.4, 0, 0.03, 0.5, 0, 0.025)), c: K.cocoa, h: 0.03 }], { ground: false });
export const daisy = (c) => clay([{ f: cap(0, -0.05, 0, 0.02, 0.24, 0, 0.018), c: K.leaf, h: 0.022 }, { f: U(0.01, ...[0, 1, 2, 3, 4].map((i) => egg(0.02 + Math.cos((i * TAU) / 5) * 0.07, 0.26, Math.sin((i * TAU) / 5) * 0.07, 0.052, 0.022, 0.052))), c, h: 0.022 }, { f: ball(0.02, 0.275, 0, 0.036), c: c === K.lemon ? K.milk : K.lemon, h: 0.018 }], { ground: false, ao: 0.12 });

// たねと花。花は 15 しゅるい
export const seed = (c) => clay([{ f: U(0.08, egg(0, 0, 0, 0.17, 0.2, 0.15), cap(0, 0.1, 0, 0.02, 0.24, 0, 0.07, 0.025)), c, h: 0.03 }, { f: U(0.02, tilt(egg(0.09, 0.3, 0, 0.1, 0.03, 0.05), 0, 0, 0.45, 0, 0.27, 0), tilt(egg(-0.07, 0.3, 0, 0.08, 0.028, 0.045), 0, 0, -0.5, 0, 0.27, 0)), c: K.moss, h: 0.022 }, { f: U(0.01, ball(-0.055, 0.02, 0.142, 0.02), ball(0.055, 0.02, 0.142, 0.02)), c: K.ink, h: 0.012 }], { ground: false, ao: 0.15 });
export const mound = () => clay([{ f: egg(0, 0, 0, 0.42, 0.17, 0.42), c: '#c39684', h: 0.05, lump: 0.03, lf: 5 }], { ao: 0.2 });
export const leaves = (H, bend = 0) => clay([{ f: U(0.03, rope([[0, -0.05, 0], [bend * 0.3, H * 0.5, 0], [bend, H, 0]], 0.045, 0.034), tilt(egg(0.2, H * 0.3, 0, 0.2, 0.035, 0.085), 0, 0.5, 0.5, 0, H * 0.26, 0), tilt(egg(-0.18, H * 0.36, 0, 0.18, 0.035, 0.08), 0, -0.4, -0.55, 0, H * 0.32, 0)), c: K.moss, h: 0.034 }], { ground: false, ao: 0.2 });
const petal = (n, f, c, off = 0) => ({ f: U(0.012, ...[...Array(n)].map((_, i) => tilt(f, 0, (i * TAU) / n + off, 0))), c, h: 0.03 });
const up = (a, len, w, th, r0 = 0.08) => tilt(egg(0, 0, r0 + len, w, th, len), -a, 0, 0);
export const heads = [
  () => [petal(11, up(0.12, 0.17, 0.06, 0.03, 0.06), K.milk), { f: egg(0, 0.04, 0, 0.11, 0.075, 0.11), c: K.lemon, h: 0.028 }],
  () => [petal(5, up(0.25, 0.13, 0.11, 0.035, 0.03), K.lilac), { f: ball(0, 0.05, 0, 0.055), c: K.lemon, h: 0.025 }],
  () => [petal(6, tilt(cap(0, 0, 0.05, 0, -0.14, 0.27, 0.06, 0.09), 0, 0, 0), K.sky), { f: egg(0, 0.05, 0, 0.16, 0.12, 0.16), c: K.sky, h: 0.03 }],
  () => [petal(5, up(0.95, 0.15, 0.085, 0.035, 0.03), K.plum), { f: ball(0, 0.1, 0, 0.055), c: K.lemon, h: 0.025 }],
  () => [petal(6, up(0.7, 0.13, 0.13, 0.05, 0.03), K.coral), petal(5, up(1.05, 0.1, 0.09, 0.04, 0.0), K.rose, 0.5), { f: ball(0, 0.13, 0, 0.055), c: K.lemon, h: 0.025 }],
  () => [petal(4, up(0.45, 0.15, 0.16, 0.035, 0.02), K.honey), { f: egg(0, 0.05, 0, 0.075, 0.08, 0.075), c: K.cocoa, h: 0.025 }],
  () => [petal(12, up(0.1, 0.17, 0.055, 0.035, 0.07), K.berry), petal(10, up(0.55, 0.13, 0.05, 0.035, 0.04), K.rose, 0.3), petal(6, up(1.0, 0.09, 0.045, 0.035, 0.01), K.peach, 0.1)],
  () => [{ f: leafy([[0, 0.12, 0, 0.17], [0.14, 0.08, 0.05, 0.12], [-0.13, 0.09, 0.05, 0.12], [0.02, 0.07, -0.13, 0.12], [0.02, 0.08, 0.14, 0.11]], 0.04), c: K.milk, h: 0.034, lump: 0.02, lf: 9 }, petal(5, up(-0.3, 0.1, 0.05, 0.025, 0.05), K.wood)],
  () => [petal(8, up(0.3, 0.17, 0.075, 0.035, 0.04), K.sky), petal(7, up(0.75, 0.13, 0.065, 0.035, 0.02), K.milk, 0.4), { f: ball(0, 0.07, 0, 0.065), c: K.lemon, h: 0.025 }],
  () => [{ f: cut(U(0.05, egg(0, -0.08, 0, 0.15, 0.2, 0.15), ring(0, -0.2, 0, 0.16, 0.035)), egg(0, -0.22, 0, 0.12, 0.16, 0.12), 0.02), c: K.plum, h: 0.028 }, { f: ball(0, -0.24, 0, 0.045), c: K.lemon, h: 0.022 }],
  () => [petal(8, up(0.35, 0.14, 0.13, 0.055, 0.05), K.rose), petal(7, up(0.75, 0.12, 0.11, 0.05, 0.02), K.milk, 0.4), petal(5, up(1.1, 0.08, 0.08, 0.045, 0), K.rose, 0.2)],
  () => [petal(6, up(0.55, 0.2, 0.075, 0.03, 0.03), K.water), { f: U(0.005, ...[0, 1, 2, 3].map((i) => cap(0, 0.04, 0, Math.cos(i * 1.6) * 0.08, 0.22, Math.sin(i * 1.6) * 0.08, 0.013, 0.024))), c: K.honey, h: 0.02 }],
  () => [{ f: box(0, 0.1, 0, 0.2, 0.14, 0.045, 0.04), c: K.milk, h: 0.03 }, { f: U(0.01, cap(-0.17, 0.21, 0.05, 0, 0.08, 0.055, 0.017), cap(0.17, 0.21, 0.05, 0, 0.08, 0.055, 0.017)), c: K.coral, h: 0.018 }, { f: ball(0, 0.08, 0.06, 0.035), c: K.berry, h: 0.018 }, petal(6, up(-0.15, 0.09, 0.07, 0.03, 0.1), K.peach)],
  () => [petal(14, up(0.15, 0.17, 0.05, 0.03, 0.12), K.lemon), { f: egg(0, 0.03, 0, 0.17, 0.075, 0.17), c: K.wood, h: 0.032 }],
  () => [petal(5, tilt(cap(0, 0, 0.03, 0, 0.02, 0.26, 0.09, 0.035), 0, 0, 0), K.lemon), petal(5, tilt(cap(0, 0.05, 0.03, 0, 0.07, 0.15, 0.06, 0.025), 0, 0, 0), K.milk, 0.63), { f: ball(0, 0.08, 0, 0.05), c: K.coral, h: 0.022 }],
];
export const head = (i) => clay(heads[i](), { ground: false, ao: 0.16 });
void mix3; void gable;
