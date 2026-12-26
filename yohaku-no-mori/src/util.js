// 小さな数学の道具。画面に関わるものは置かない(テストが Node からそのまま読むため)。
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const rng = (s) => { let t = s >>> 0; return () => { t = (t + 0x6d2b79f5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };

const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1640531527); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const q = (t) => t * t * t * (t * (t * 6 - 15) + 10);
// なめらかなノイズ。-1〜1
export function noise(x, y, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = q(x - X), v = q(y - Y), w = q(z - Z);
  const c = (i, j, k) => hash(X + i, Y + j, Z + k);
  const f = (k) => lerp(lerp(c(0, 0, k), c(1, 0, k), u), lerp(c(0, 1, k), c(1, 1, k), u), v);
  return lerp(f(0), f(1), w) * 2 - 1;
}
export const fbm = (x, y, z = 0, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, y, z); x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; z = z * 2.03 + 3.1; a *= 0.5; } return s; };
// 点から線分までの距離と、線分のどこか(0〜1)
export const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)); return [Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t]; };
