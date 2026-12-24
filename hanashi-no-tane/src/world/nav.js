// クリックした所までの道さがし。島を細かい升に分けて、木や水をよける。
const S = 0.4, N = 250, HALF = (N * S) / 2;
const cell = (v) => Math.max(1, Math.min(N - 2, Math.round((v + HALF) / S))), pos = (i) => i * S - HALF;

export class Nav {
  constructor(blocked, solids, pad = 0.34) {
    this.ok = new Uint8Array(N * N); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) this.ok[j * N + i] = blocked(pos(i), pos(j)) ? 0 : 1;
    for (const [x, z, r] of solids) { const R = r + pad, a = cell(x - R), b = cell(x + R), c = cell(z - R), d = cell(z + R); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (Math.hypot(pos(i) - x, pos(j) - z) < R) this.ok[j * N + i] = 0; }
    this.g = new Float32Array(N * N); this.from = new Int32Array(N * N);
  }
  free(x, z) { return this.ok[cell(z) * N + cell(x)] === 1; }
  clear(x0, z0, x1, z1) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.2); for (let i = 1; i <= n; i++) if (!this.free(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)) return false; return true; }
  near(x, z, max = 9) { const a = cell(x), b = cell(z); let best = -1, bd = 1e9; for (let r = 0; r <= max && best < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const k = (b + j) * N + a + i, d = i * i + j * j; if (this.ok[k] && d < bd) { bd = d; best = k; } } return best; }
  // 着けない場所なら、いちばん近い所まで
  path(x0, z0, x1, z1) {
    if (this.clear(x0, z0, x1, z1)) return [[x1, z1]];
    const s = this.near(x0, z0); if (s < 0) return [[x1, z1]];
    const tx = cell(x1), tz = cell(z1), h = (k) => Math.hypot((k % N) - tx, Math.floor(k / N) - tz), { g, from, ok } = this; g.fill(1e9); g[s] = 0; from[s] = -1; const heap = [[h(s), s]]; let best = s, bh = h(s);
    const push = (e) => { let i = heap.push(e) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pull = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    while (heap.length) {
      const [f, k] = pull(), hk = h(k); if (f > g[k] + hk + 1e-3) continue; if (hk < bh) { bh = hk; best = k; if (hk < 0.5) break; }
      for (let q = 0; q < 8; q++) { const dx = [1, -1, 0, 0, 1, 1, -1, -1][q], dz = [0, 0, 1, -1, 1, -1, 1, -1][q], n = k + dx + dz * N; if (!ok[n] || (q > 3 && (!ok[k + dx] || !ok[k + dz * N]))) continue; const c = g[k] + (q > 3 ? 1.4142 : 1); if (c < g[n] - 1e-4) { g[n] = c; from[n] = k; push([c + h(n), n]); } }
    }
    const raw = []; for (let k = best; k >= 0; k = from[k]) raw.push([pos(k % N), pos(Math.floor(k / N))]); raw.reverse(); if (bh < 0.75 && this.free(x1, z1)) raw.push([x1, z1]);
    const out = []; let a = [x0, z0], i = 0; while (i < raw.length) { let j = raw.length - 1; while (j > i && !this.clear(a[0], a[1], raw[j][0], raw[j][1])) j--; out.push((a = raw[j])); i = j + 1; } return out.length ? out : [[x0, z0]];
  }
}
