// 形を作る道具。頂点には 位置・向き・絵の座標・色(r: 影の濃さ、g: 苔の多さか光りかた、b: 濡れか揺れ)を持たせる。
import * as THREE from '../../lib/three.min.js';
import { clamp, lerp, smooth, noise, fbm, rng } from '../util.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const at = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? V3(...s) : V3(s, s, s));

export class Mesh3 {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, u = 0, v = 0, r = 1, g = 0, b = 0, nx = 0, ny = 1, nz = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(r, g, b); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); } quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // 同じ場所の頂点をまとめて、なめらかな向きを出す
  smooth(from = 0, weld = 1e4, ti = 0) {
    const m = new Map(), id = [], acc = [], P = this.p, N = this.n; for (let k = from; k < this.count; k++) { const key = `${Math.round(P[k * 3] * weld)},${Math.round(P[k * 3 + 1] * weld)},${Math.round(P[k * 3 + 2] * weld)}`; if (!m.has(key)) { m.set(key, acc.length); acc.push([0, 0, 0]); } id[k] = m.get(key); }
    for (let t = ti; t < this.i.length; t += 3) { const [a, b, c] = [this.i[t], this.i[t + 1], this.i[t + 2]]; if (a < from) continue; const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { const s = acc[id[q]]; s[0] += x; s[1] += y; s[2] += z; } }
    for (let k = from; k < this.count; k++) { const s = acc[id[k]], l = Math.hypot(...s) || 1; N[k * 3] = s[0] / l; N[k * 3 + 1] = s[1] / l; N[k * 3 + 2] = s[2] / l; } return this;
  }
  add(o, m) { const k = this.count, e = V3(), nm = new THREE.Matrix3().getNormalMatrix(m), flip = m.determinant() < 0; for (let i = 0; i < o.count; i++) { e.fromArray(o.p, i * 3).applyMatrix4(m); this.p.push(e.x, e.y, e.z); e.fromArray(o.n, i * 3).applyMatrix3(nm).normalize(); this.n.push(e.x, e.y, e.z); } for (const x of o.u) this.u.push(x); for (const x of o.c) this.c.push(x); for (let i = 0; i < o.i.length; i += 3) flip ? this.i.push(o.i[i] + k, o.i[i + 2] + k, o.i[i + 1] + k) : this.i.push(o.i[i] + k, o.i[i + 1] + k, o.i[i + 2] + k); return this; }
  tint(r, g, b) { for (let i = 0; i < this.c.length; i += 3) { if (r != null) this.c[i] *= r; if (g != null) this.c[i + 1] = g; if (b != null) this.c[i + 2] = b; } return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }

  // 道すじに沿った筒。r は (t, 角度) から太さを返す
  tube(path, r, sides = 8, o = {}) {
    const f = this.count, ti = this.i.length, n = path.length, T = V3(), N = V3(), B = V3(), q = new THREE.Quaternion(), pt = V3(); let len = 0; const { uv = [2, 1], ao = () => 1, moss = 0, wet = 0, cap = false, seed = 0 } = o; const Tn = (i) => pt.copy(path[Math.min(n - 1, i + 1)]).sub(path[Math.max(0, i - 1)]).normalize();
    T.copy(Tn(0)); N.set(Math.abs(T.y) > 0.8 ? 1 : 0, Math.abs(T.y) > 0.8 ? 0 : 1, 0).cross(T).normalize(); B.crossVectors(T, N);
    for (let i = 0; i < n; i++) { const t2 = Tn(i).clone(); q.setFromUnitVectors(T, t2); N.applyQuaternion(q); B.crossVectors(t2, N); T.copy(t2); if (i) len += path[i].distanceTo(path[i - 1]); const t = i / (n - 1), a = ao(t, path[i]); for (let k = 0; k <= sides; k++) { const g = (k / sides) * Math.PI * 2, R = typeof r === 'function' ? r(t, g, path[i]) : r, c = Math.cos(g) * R, s = Math.sin(g) * R; this.vert(path[i].x + N.x * c + B.x * s, path[i].y + N.y * c + B.y * s, path[i].z + N.z * c + B.z * s, (k / sides) * uv[0] + seed, len * uv[1], a, typeof moss === 'function' ? moss(t, g, path[i]) : moss, wet); } }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) { const a = f + i * (sides + 1) + k; this.quad(a, a + 1, a + sides + 2, a + sides + 1); }
    this.smooth(f, 1e4, ti); if (cap) for (const [i, s] of [[0, 1], [n - 1, -1]]) { const d = Tn(i).clone().multiplyScalar(-s), m = this.vert(path[i].x, path[i].y, path[i].z, 0.5, 0.5, ao(i / (n - 1), path[i]), 0, 0, d.x, d.y, d.z); for (let k = 0; k < sides; k++) { const a = f + i * (sides + 1) + k; s > 0 ? this.tri(m, a + 1, a) : this.tri(m, a, a + 1); } }
    return this;
  }
  // 横顔 [半径, 高さ] を回して作る形
  turn(prof, sides = 16, o = {}) { if (prof.reduce((s, [r, y], i) => { const [q, z] = prof[(i + 1) % prof.length]; return s + r * z - q * y; }, 0) < 0) prof = [...prof].reverse(); const f = this.count, ti = this.i.length, { ao = 1, moss = 0, wet = 0, wob = 0, uv = [2, 1] } = o; let L = 0; prof.forEach(([r, y], i) => { if (i) L += Math.hypot(r - prof[i - 1][0], y - prof[i - 1][1]); for (let k = 0; k <= sides; k++) { const g = (k % sides) / sides * Math.PI * 2, R = r * (1 + (wob ? wob * noise(Math.cos(g) * 1.7 + y * 2.3, Math.sin(g) * 1.7, y * 1.1) : 0)); this.vert(Math.cos(g) * R, y, Math.sin(g) * R, (k / sides) * uv[0], L * uv[1], typeof ao === 'function' ? ao(r, y) : ao, typeof moss === 'function' ? moss(r, y) : moss, wet); } }); for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < sides; k++) { const a = f + i * (sides + 1) + k; this.quad(a, a + sides + 1, a + sides + 2, a + 1); } return this.smooth(f, 1e4, ti); }
  // 角のとれた箱。大きさ w,h,d。e は角の丸み、a は表面のでこぼこ
  box(w, h, d, o = {}) {
    const { e = 0.02, a = 0, n = 1, seed = 0, ao = 1, moss = 0, wet = 0, uv = 1 } = o, f = this.count, ti = this.i.length, S = [w / 2, h / 2, d / 2], K = n + 2, line = (s) => { const l = [-s]; for (let i = 0; i <= n; i++) l.push(lerp(-s + e, s - e, i / n)); l.push(s); return l; };
    for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const u = (ax + 1) % 3, w2 = (ax + 2) % 3, lu = line(S[u]), lv = line(S[w2]), b = this.count; for (let j = 0; j <= K; j++) for (let i = 0; i <= K; i++) { const p = [0, 0, 0]; p[ax] = sg * S[ax]; p[u] = lu[i]; p[w2] = lv[j]; const c = p.map((x, q) => clamp(x, -S[q] + e, S[q] - e)), dx = p.map((x, q) => x - c[q]), l = Math.hypot(...dx) || 1; let q = c.map((x, z) => x + dx[z] / l * e); if (a) { const nn = fbm(q[0] * 2.1 + seed, q[1] * 2.1 + seed * 0.7, q[2] * 2.1, 3) * a * 2; q = q.map((x, z) => x + dx[z] / l * nn + (z === 0 ? 1 : 0.6) * a * 0.5 * noise(q[1] * 3 + seed, q[2] * 3, q[0] * 3 + z * 9)); } this.vert(q[0], q[1], q[2], p[u] * uv, p[w2] * uv, ao, moss, wet); }
      for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const k = b + j * (K + 1) + i; sg > 0 ? this.quad(k, k + 1, k + K + 2, k + K + 1) : this.quad(k, k + K + 1, k + K + 2, k + 1); } }
    return this.smooth(f, 1e4, ti);
  }
  // 岩。球を平らな面で何度か削り、細かい起伏をのせる
  rock(seed, o = {}) {
    const { n = 12, cuts = 9, flat = 1, rough = 0.1, ao = true } = o, f = this.count, r = rng(seed), C = Array.from({ length: cuts }, () => { const z = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), z, s * Math.sin(a), 0.6 + r() * 0.3]; });
    for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const b = this.count; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const p = [0, 0, 0]; p[ax] = sg; p[(ax + 1) % 3] = Math.tan((i / n - 0.5) * 1.5708); p[(ax + 2) % 3] = Math.tan((j / n - 0.5) * 1.5708); const l = Math.hypot(...p); let x = p[0] / l, y = p[1] / l, z = p[2] / l; for (const c of C) { const t = x * c[0] + y * c[1] + z * c[2] - c[3]; if (t > 0) { x -= c[0] * t * 0.92; y -= c[1] * t * 0.92; z -= c[2] * t * 0.92; } } const k = 1 + rough * fbm(x * 2.4 + seed, y * 2.4, z * 2.4, 4) * 1.6; x *= k; y *= k * flat; z *= k; this.vert(x, y, z, 0, 0, ao ? smooth(-0.75 * flat, 0.1 * flat, y) * 0.65 + 0.35 : 1, y > 0 ? 0.06 : -0.1, 0); }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = b + j * (n + 1) + i; sg > 0 ? this.quad(k, k + 1, k + n + 2, k + n + 1) : this.quad(k, k + n + 1, k + n + 2, k + 1); } }
    return this.smooth(f, 2e3);
  }
  // 草木の板。cell は絵の番号、p0→p1 が根もとから先、side が横方向。bend で反らせる
  card(cell, p0, p1, side, o = {}) { const { seg = 1, u0 = 0.02, u1 = 0.98, v0 = 0.985, v1 = 0.015, bend = V3(), ao0 = 0.6, ao1 = 1, sway = 1, up = 0.5 } = o, f = this.count, cx = cell % 4, cy = Math.floor(cell / 4), d = p1.clone().sub(p0), nn = V3().crossVectors(side, d).normalize(), c = V3(); for (let i = 0; i <= seg; i++) { const t = i / seg; c.copy(p0).addScaledVector(d, t).addScaledVector(bend, t * t); const N = nn.clone(); if (N.y < 0) N.negate(); N.y += up; N.normalize(); for (const s of [-1, 1]) this.vert(c.x + side.x * s, c.y + side.y * s, c.z + side.z * s, (cx + (s < 0 ? u0 : u1)) / 4, (cy + lerp(v0, v1, t)) / 2, lerp(ao0, ao1, t), 0, t * sway, N.x, N.y, N.z); } for (let i = 0; i < seg; i++) { const a = f + i * 2; this.quad(a, a + 1, a + 3, a + 2); } return this; }
}

export const curve = (pts, n, wob = 0, seed = 0) => { const c = new THREE.CatmullRomCurve3(pts), o = c.getPoints(n); if (wob) o.forEach((p, i) => { const k = i / n, s = wob * Math.sin(k * Math.PI) ** 0.5; p.x += s * noise(k * 5 + seed, 1.3); p.y += s * noise(k * 5 + seed, 7.1); p.z += s * noise(k * 5 + seed, 4.7); }); return o; };

// 影を作る層。2: ふつうの物、3: 草木の板
export function put(scene, geo, mat, o = {}) { const m = new THREE.Mesh(geo, mat); m.layers.enable(0); if (o.cast !== false) m.layers.enable(o.card ? 3 : 2); if (o.past) m.layers.set(1); if (o.name) m.name = o.name; scene.add(m); return m; }
// 同じ形をたくさん並べる。list は { m(行列), c(色) }
export function many(scene, geo, mat, list, o = {}) { if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length), w = new THREE.Color(); list.forEach((x, i) => { m.setMatrixAt(i, x.m); if (o.color) m.setColorAt(i, w.setRGB(...(x.c || [1, 1, 1]))); }); m.computeBoundingSphere(); if (o.cast !== false) m.layers.enable(o.card ? 3 : 2); if (o.past) m.layers.set(1); scene.add(m); return m; }
// 場所ごと(24m のます)に分けて並べる。見えない所をまとめて省けるように
export function spread(scene, geo, mat, list, o = {}) { const g = new Map(); for (const x of list) { const e = x.m.elements, k = `${Math.floor(e[12] / (o.cell || 24))},${Math.floor(e[14] / (o.cell || 24))}`; if (!g.has(k)) g.set(k, []); g.get(k).push(x); } return [...g.values()].map((l) => many(scene, geo, mat, l, o)); }
