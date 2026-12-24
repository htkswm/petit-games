// 島の形。高さ・道・水・歩ける所を、描画なしでも計算できるようにまとめる。
import { smooth, lerp, clamp, noise2, fbm2, hex, mix3 } from '../util.js';

export const SPOT = {
  home: [0, 0], pot: [-7.5, -7.5], grove: [-26, -5], wind: [18, -21], onsen: [-6, -29],
  pond: [21, 9], woods: [-19, 20], beach: [4, 34], isle: [42, 37], look: [29.5, -6],
};
export const POND = { x: 21, z: 9, r: 6.6, y: 0.86 }, SPA = { x: -6, z: -29, r: 3.1, y: 1.24 }, SEA = 0;
const d2 = (x, z, p) => Math.hypot(x - p[0], z - p[1]);

const coast = (x, z) => { const a = Math.atan2(z, x), c = Math.cos(a), s = Math.sin(a); return 40.5 + noise2(c * 1.7 + 4, s * 1.7) * 4.2 + noise2(c * 5 - 8, s * 5) * 1.3; };
// 岸までの距離。内側が正
export const inland = (x, z) => Math.max(coast(x, z) - Math.hypot(x, z), 6.6 + noise2(x * 0.3, z * 0.3) * 0.7 - d2(x, z, SPOT.isle));

export function height(x, z) {
  const d = inland(x, z);
  let h = lerp(-1.9, 0, smooth(-8, 0, d)) + smooth(0, 7.5, d) * 1.25;
  const land = smooth(2, 9, d);
  h += fbm2(x * 0.075 + 3, z * 0.075) * 0.75 * land;
  h += 4.4 * smooth(15, 1.5, d2(x, z, SPOT.wind)) + 1.5 * smooth(14, 2, d2(x, z, SPOT.woods)) + 0.9 * smooth(5.5, 1, d2(x, z, SPOT.isle));
  h += 5.9 * smooth(14, 3, d2(x, z, SPOT.look)) * land; // みはらしの丘。島でいちばん高い
  h = lerp(h, 1.3, smooth(9.5, 5.5, d2(x, z, SPOT.home))); h = lerp(h, 1.45, smooth(6.5, 3.6, d2(x, z, SPOT.pot)));
  const pd = Math.hypot(x - POND.x, z - POND.z) + noise2(x * 0.45, z * 0.45) * 0.55;
  h = lerp(h, POND.y + 0.16, smooth(POND.r + 4, POND.r + 0.7, pd)); h = lerp(h, POND.y - 1, smooth(POND.r + 0.5, POND.r - 2.2, pd));
  const sd = Math.hypot(x - SPA.x, z - SPA.z);
  h = lerp(h, SPA.y + 0.12, smooth(SPA.r + 4, SPA.r + 0.8, sd)); h = lerp(h, SPA.y - 0.75, smooth(SPA.r + 0.35, SPA.r - 0.8, sd));
  return h;
}

// 橋と桟橋。a から b へ、幅 w。arch はまんなかの盛り上がり
export const DECKS = [
  { id: 'bridge', a: [30.5, 25.8], b: [38.2, 33.2], w: 1.15, y: 0.78, arch: 0.75 },
  { id: 'jetty', a: [13.4, 11.2], b: [18.4, 9.9], w: 0.85, y: 1.12, arch: 0 },
];
for (const k of DECKS) { const dx = k.b[0] - k.a[0], dz = k.b[1] - k.a[1]; k.len = Math.hypot(dx, dz); k.ux = dx / k.len; k.uz = dz / k.len; k.ang = Math.atan2(-dz, dx); }
export function deckAt(x, z, pad = 0) {
  for (const k of DECKS) {
    const px = x - k.a[0], pz = z - k.a[1], t = px * k.ux + pz * k.uz, s = Math.abs(-px * k.uz + pz * k.ux);
    if (t > -0.5 - pad && t < k.len + 0.5 + pad && s < k.w + pad) return { k, y: k.y + k.arch * Math.sin(clamp(t / k.len) * Math.PI) };
  }
  return null;
}
export const footY = (x, z) => { const h = height(x, z), k = deckAt(x, z); return k ? Math.max(h, k.y) : h; };
export function wet(x, z) {
  if (deckAt(x, z, -0.12)) return false;
  const h = height(x, z);
  if (h < SEA + 0.07) return true;
  return h < POND.y - 0.02 && Math.hypot(x - POND.x, z - POND.z) < POND.r + 2;
}

export const PATHS = [
  [[0, 5.2], [-1, 12], [1, 20], [3, 27], [4, 33]],
  [[-5, 1.5], [-12, 0], [-19, -4], [-25, -5]],
  [[4.5, -3.5], [9, -9], [12, -15], [17, -19]],
  [[-3, -8], [-1.5, -15], [-2.5, -22], [-5, -24.6]],
  [[5.5, 2.2], [9, 7], [13.4, 11.2]],
  [[-1, 12], [-8, 15], [-15, 18], [-18, 20]],
  [[13.4, 11.2], [19, 19.5], [26, 23], [32.2, 27.4]], [[38.2, 33.2], [40.4, 35.6]],
  [[-3.6, -1.6], [-5.6, -4.2]],
];
// みはらしの丘への道。あとから足したので分けておく(PATHS に入れると、木の並びが島じゅうで変わる)
export const PATHS2 = [[[9, -9], [15, -10.6], [21, -10.2], [25.8, -8.2]]];
const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const nearest = (list, x, z) => { let d = 99; for (const p of list) for (let i = 1; i < p.length; i++) d = Math.min(d, seg(x, z, p[i - 1], p[i])); return d; };
export const pathDist = (x, z) => nearest(PATHS, x, z);
const trail = (x, z) => Math.min(nearest(PATHS, x, z), nearest(PATHS2, x, z));
// 丘のてっぺんと道をあける。tall は、ながめをさえぎる高い物(木)
export const cleared = (x, z, tall) => { const d = d2(x, z, SPOT.look); return nearest(PATHS2, x, z) < (tall ? 2.4 : 1.5) || d < (tall ? 11 : 5.6) || (tall && x > SPOT.look[0] && d < 17); };

// 足もとの影と、草を生やさない所。置いた物があとから足す
export const feet = [];
export const footprint = (x, z) => { let s = 0; for (const f of feet) { const d = Math.hypot(x - f[0], z - f[1]); if (d < f[2] * 1.7) s = Math.max(s, f[3] * (1 - smooth(f[2] * 0.55, f[2] * 1.7, d))); } return s; };

const C = Object.fromEntries(Object.entries({ mint: '#a9dcb4', leaf: '#c4dd93', butter: '#ece5a0', teal: '#93d3cc', pale: '#d8efbd', sand: '#f7e4c4', wet: '#dcc3a0', path: '#f0dcbf', soil: '#b98a78', bed: '#8fc4c4' }).map(([k, v]) => [k, hex(v)]));
export function grassy(x, z) {
  const d = inland(x, z);
  let g = smooth(3.2, 5.2, d + noise2(x * 0.5, z * 0.5) * 1.2) * smooth(0.55, 1.25, trail(x, z) + noise2(x * 1.7, z * 1.7) * 0.22);
  g *= smooth(POND.r + 0.4, POND.r + 1.5, Math.hypot(x - POND.x, z - POND.z)) * smooth(SPA.r + 0.9, SPA.r + 1.9, Math.hypot(x - SPA.x, z - SPA.z)) * smooth(4.4, 5.1, Math.hypot(x, z));
  return g;
}
export function groundColor(x, z) {
  const a = fbm2(x * 0.09, z * 0.09), b = fbm2(x * 0.07 + 40, z * 0.07 - 9), c = noise2(x * 0.16 - 20, z * 0.16 + 5);
  let k = mix3(C.leaf, C.mint, smooth(-0.25, 0.3, a)); k = mix3(k, C.butter, smooth(0.08, 0.42, b) * 0.85); k = mix3(k, C.teal, smooth(0.12, 0.45, -b) * 0.8); k = mix3(k, C.pale, smooth(0.4, 0.75, c) * 0.6);
  const d = inland(x, z), pd = Math.hypot(x - POND.x, z - POND.z), sd = Math.hypot(x - SPA.x, z - SPA.z), hd = Math.hypot(x, z);
  k = mix3(C.sand, k, smooth(3, 4.6, d + noise2(x * 0.5, z * 0.5) * 1.2)); k = mix3(k, C.wet, smooth(0.9, -0.3, d) * 0.6);
  k = mix3(k, C.path, smooth(1.15, 0.6, trail(x, z) + noise2(x * 1.7, z * 1.7) * 0.22) * smooth(1, 3, d));
  k = mix3(k, C.path, smooth(5, 4.3, hd)); k = mix3(k, C.soil, smooth(3.75, 3.45, hd + noise2(x * 1.3, z * 1.3) * 0.12) * smooth(1.05, 1.25, hd));
  k = mix3(k, C.bed, smooth(POND.r + 0.6, POND.r - 0.8, pd)); k = mix3(k, C.path, smooth(SPA.r + 1.6, SPA.r + 0.7, sd));
  return k;
}

// 歩けない所(水、海、花だんの中)
export const blocked = (x, z) => wet(x, z) || Math.hypot(x, z) < 3.95 || (inland(x, z) < 0.5 && !deckAt(x, z));

// 落ちている種と、住民の立つ所 [x, z, 向き]
export const SEEDS = { barrel: [-11.9, -11.0], shroom: [-27.4, -10.0], mill: [16.2, -23.2], jetty: [18.3, 9.95] };
export const HOMES = { mole: [4.9, 1.2, 0.9], owl: [-27.2, -5.0, 1.0], sheep: [13.0, -18.4, 0.7], frog: [20.6, 9.2, -1.1], capy: [-6.6, -30.0, 0.35], hog: [-19.2, 21.2, 0.5] };
