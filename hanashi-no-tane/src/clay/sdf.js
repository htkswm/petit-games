// 粘土をこねる所。形は「表面までの距離」を返す関数で表し、くっつけたり削ったりしてから網の形に直す。
// 手でつないだような丸い継ぎ目と、くぼみの影が、この作り方だと自然に出る。
import * as THREE from 'three';
import { noise3, hex } from '../util.js';

const F = (f, bb) => { f.bb = bb; return f; };
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

export const ball = (cx, cy, cz, r) => F((x, y, z) => len3(x - cx, y - cy, z - cz) - r, [cx - r, cy - r, cz - r, cx + r, cy + r, cz + r]);

export const egg = (cx, cy, cz, a, b, c) => F((x, y, z) => {
  x = (x - cx) / a; y = (y - cy) / b; z = (z - cz) / c;
  const k0 = len3(x, y, z), k1 = len3(x / a, y / b, z / c);
  return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
}, [cx - a, cy - b, cz - c, cx + a, cy + b, cz + c]);

// 太さの変わる棒。ひも・腕・枝・幹
export const cap = (ax, ay, az, bx, by, bz, ra, rb = ra) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = dx * dx + dy * dy + dz * dz || 1e-9, m = Math.min, M = Math.max;
  return F((x, y, z) => {
    x -= ax; y -= ay; z -= az;
    let t = (x * dx + y * dy + z * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t;
    return len3(x - dx * t, y - dy * t, z - dz * t) - (ra + (rb - ra) * t);
  }, [m(ax - ra, bx - rb), m(ay - ra, by - rb), m(az - ra, bz - rb), M(ax + ra, bx + rb), M(ay + ra, by + rb), M(az + ra, bz + rb)]);
};
// 点をつないだひも
export const rope = (pts, r, r1 = r) => U(r * 0.5, ...pts.slice(1).map((p, i) => cap(...pts[i], ...p, r + ((r1 - r) * i) / (pts.length - 1), r + ((r1 - r) * (i + 1)) / (pts.length - 1))));

export const box = (cx, cy, cz, hx, hy, hz, r = 0.05) => F((x, y, z) => {
  const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r, c = Math.abs(z - cz) - hz + r;
  return len3(a > 0 ? a : 0, b > 0 ? b : 0, c > 0 ? c : 0) + Math.min(Math.max(a, b, c), 0) - r;
}, [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz]);

// 立てた円柱。top で上の太さを変えられる。cy は中心、h は高さの半分
export const cyl = (cx, cy, cz, r, h, rd = 0.05, top = r) => {
  const R = Math.max(r, top);
  return F((x, y, z) => {
    y -= cy; const t = Math.min(1, Math.max(0, (y + h) / (2 * h))), a = Math.hypot(x - cx, z - cz) - (r + (top - r) * t) + rd, b = Math.abs(y) - h + rd;
    return Math.min(Math.max(a, b), 0) + Math.hypot(a > 0 ? a : 0, b > 0 ? b : 0) - rd;
  }, [cx - R, cy - h, cz - R, cx + R, cy + h, cz + R]);
};

export const ring = (cx, cy, cz, R, r, ax = 'y') => {
  const e = [R + r, R + r, R + r]; e['xyz'.indexOf(ax)] = r;
  return F((x, y, z) => {
    x -= cx; y -= cy; z -= cz;
    const [a, b, c] = ax === 'y' ? [x, z, y] : ax === 'x' ? [y, z, x] : [x, y, z];
    return Math.hypot(Math.hypot(a, b) - R, c) - r;
  }, [cx - e[0], cy - e[1], cz - e[2], cx + e[0], cy + e[1], cz + e[2]]);
};

// 切妻の屋根や壁の三角。x が幅、z が奥行き。y0 が軒、top が棟
export const gable = (cx, y0, cz, hx, top, hz, r = 0.05) => {
  const H = top - y0, l = Math.hypot(H, hx), nx = H / l, ny = hx / l;
  return F((x, y, z) => {
    x = Math.abs(x - cx); y -= y0; z = Math.abs(z - cz);
    const a = (x * nx + (y - H) * ny) + r, b = -y + r, c = z - hz + r;
    return len3(a > 0 ? a : 0, b > 0 ? b : 0, c > 0 ? c : 0) + Math.min(Math.max(a, b, c), 0) - r;
  }, [cx - hx, y0, cz - hz, cx + hx, top, cz + hz]);
};

// 点 (px,py,pz) を軸にして回す。角度はラジアン、x→y→z の順
export const tilt = (f, rx, ry, rz, px = 0, py = 0, pz = 0) => {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)), e = m.elements, b = f.bb, v = new THREE.Vector3();
  const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = 0; i < 8; i++) {
    v.set(b[i & 1 ? 3 : 0] - px, b[i & 2 ? 4 : 1] - py, b[i & 4 ? 5 : 2] - pz).applyMatrix4(m);
    const p = [v.x + px, v.y + py, v.z + pz];
    for (let k = 0; k < 3; k++) { bb[k] = Math.min(bb[k], p[k]); bb[k + 3] = Math.max(bb[k + 3], p[k]); }
  }
  const [a0, a1, a2, , b0, b1, b2, , c0, c1, c2] = e;
  return F((x, y, z) => { x -= px; y -= py; z -= pz; return f(a0 * x + a1 * y + a2 * z + px, b0 * x + b1 * y + b2 * z + py, c0 * x + c1 * y + c2 * z + pz); }, bb);
};
export const move = (f, dx, dy, dz) => F((x, y, z) => f(x - dx, y - dy, z - dz), f.bb.map((v, i) => v + [dx, dy, dz][i % 3]));
export const puff = (f, r) => F((x, y, z) => f(x, y, z) - r, f.bb.map((v, i) => v + (i < 3 ? -r : r)));

const boxDist = (b, x, y, z) => {
  const a = x < b[0] ? b[0] - x : x > b[3] ? x - b[3] : 0, c = y < b[1] ? b[1] - y : y > b[4] ? y - b[4] : 0, d = z < b[2] ? b[2] - z : z > b[5] ? z - b[5] : 0;
  return a || c || d ? len3(a, c, d) : 0;
};

// なめらかにくっつける。k が継ぎ目の丸さ
export const U = (k, ...fs) => {
  const n = fs.length, bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const f of fs) for (let i = 0; i < 3; i++) { bb[i] = Math.min(bb[i], f.bb[i]); bb[i + 3] = Math.max(bb[i + 3], f.bb[i + 3]); }
  return F((x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < n; i++) {
      const f = fs[i];
      if (n > 3 && boxDist(f.bb, x, y, z) > d + k) continue;
      const e = f(x, y, z), h = k - Math.abs(d - e);
      d = h > 0 ? Math.min(d, e) - (h * h) / (4 * k) : Math.min(d, e);
    }
    return d;
  }, bb);
};
export const cut = (a, b, k = 0.03) => F((x, y, z) => { const d = a(x, y, z), e = -b(x, y, z), h = k - Math.abs(d - e); return Math.max(d, e) + (h > 0 ? (h * h) / (4 * k) : 0); }, a.bb);
export const both = (a, b, k = 0.02) => F((x, y, z) => { const d = a(x, y, z), e = b(x, y, z), h = k - Math.abs(d - e); return Math.max(d, e) + (h > 0 ? (h * h) / (4 * k) : 0); },
  a.bb.map((v, i) => (i < 3 ? Math.max(v, b.bb[i]) : Math.min(v, b.bb[i]))));

// 距離の関数 → 頂点・法線・面。格子のマスごとに 1 点を置いてつなぐ。
function skin(f, h, lump, lf, seed) {
  const pad = h * 1.6 + lump, b = f.bb, ox = b[0] - pad, oy = b[1] - pad, oz = b[2] - pad;
  const nx = Math.ceil((b[3] + pad - ox) / h) + 1, ny = Math.ceil((b[4] + pad - oy) / h) + 1, nz = Math.ceil((b[5] + pad - oz) / h) + 1;
  const g = lump ? (x, y, z) => f(x, y, z) + noise3(x * lf + seed, y * lf, z * lf) * lump : f;
  const V = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), B = 4, far = h * B * 0.87 * 1.5 + lump;
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const c = f(ox + (i0 + 1.5) * h, oy + (j0 + 1.5) * h, oz + (k0 + 1.5) * h), skip = Math.abs(c) > far;
    for (let k = k0; k < k0 + B && k < nz; k++) for (let j = j0; j < j0 + B && j < ny; j++) for (let i = i0; i < i0 + B && i < nx; i++)
      V[at(i, j, k)] = skip ? c : g(ox + i * h, oy + j * h, oz + k * h);
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [], v = new Float32Array(8);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0;
    for (let c = 0; c < 8; c++) { v[c] = V[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, c] of E) {
      if (v[a] < 0 === v[c] < 0) continue;
      const t = v[a] / (v[a] - v[c]);
      sx += (a & 1) + ((c & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((c >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((c >> 2) - (a >> 2)) * t; n++;
    }
    cell[at(i, j, k)] = P.length / 3;
    P.push(ox + (i + sx / n) * h, oy + (j + sy / n) * h, oz + (k + sz / n) * h);
  }
  const quad = (a, b2, c, d, flip) => { if (a < 0 || b2 < 0 || c < 0 || d < 0) return; if (flip) I.push(a, c, b2, a, d, c); else I.push(a, b2, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = V[at(i, j, k)] < 0;
    if (s !== V[at(i + 1, j, k)] < 0) quad(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j, k)], cell[at(i, j - 1, k)], !s);
    if (s !== V[at(i, j + 1, k)] < 0) quad(cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], cell[at(i, j, k - 1)], !s);
    if (s !== V[at(i, j, k + 1)] < 0) quad(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i, j, k)], cell[at(i - 1, j, k)], !s);
  }
  const N = new Float32Array(P.length), e = h * 0.6;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    const a = g(x + e, y, z) - g(x - e, y, z), c = g(x, y + e, z) - g(x, y - e, z), d = g(x, y, z + e) - g(x, y, z - e), l = len3(a, c, d) || 1;
    N[i] = a / l; N[i + 1] = c / l; N[i + 2] = d / l;
    const off = g(x, y, z) * 0.8; P[i] -= N[i] * off; P[i + 1] -= N[i + 1] * off; P[i + 2] -= N[i + 2] * off;
  }
  return { P, N, I };
}

let seedNo = 0;
export const stats = { ms: 0, verts: 0, models: 0 };

// parts: [{ f, c, h?, lump?, lf? }] か、できあがった形を貼る [{ geo, m, c }]
// 色は頂点に持たせ、4 つめの値にくぼみの暗さを入れる。
export function clay(parts, { h = 0.06, lump = 0.012, lf = 2.4, ground = true, ao = 0.4 } = {}) {
  const t0 = performance.now(), solids = parts.filter((p) => p.f), all = solids.map((p) => p.f), P = [], N = [], C = [], I = [], v = new THREE.Vector3();
  const D = (x, y, z) => { let d = 1e9; for (const f of all) if (boxDist(f.bb, x, y, z) < d) d = Math.min(d, f(x, y, z)); return d; };
  const shade = (x, y, z, nx, ny, nz) => {
    let o = 0;
    for (let i = 1; i <= 4; i++) { const t = (ao * i) / 4; let d = D(x + nx * t, y + ny * t, z + nz * t); if (ground) d = Math.min(d, y + ny * t + 0.02); o += (Math.max(0, t - d) / t) * (1.15 - i * 0.18); }
    return Math.max(0.12, 1 - o * 0.42);
  };
  for (const p of parts) {
    const base = P.length / 3, c = Array.isArray(p.c) ? p.c : hex(p.c || '#ffffff');
    if (p.geo) {
      const g = p.geo, m = p.m, nm = new THREE.Matrix3().getNormalMatrix(m), gp = g.attributes.position, gn = g.attributes.normal, gc = g.attributes.color, tint = p.tint ? hex(p.tint) : null;
      for (let i = 0; i < gp.count; i++) {
        v.fromBufferAttribute(gp, i).applyMatrix4(m); P.push(v.x, v.y, v.z);
        v.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
        if (tint) C.push(...tint, gc.getW(i)); else C.push(gc.getX(i), gc.getY(i), gc.getZ(i), gc.getW(i));
      }
      for (const i of g.index.array) I.push(base + i);
      continue;
    }
    const s = skin(p.f, p.h || h, p.lump ?? lump, p.lf || lf, (seedNo++ * 7.31) % 97);
    for (let i = 0; i < s.P.length; i += 3) {
      P.push(s.P[i], s.P[i + 1], s.P[i + 2]); N.push(s.N[i], s.N[i + 1], s.N[i + 2]);
      let k = c;
      if (p.paint) k = p.paint(s.P[i], s.P[i + 1], s.P[i + 2], c) || c;
      C.push(k[0], k[1], k[2], shade(s.P[i], s.P[i + 1], s.P[i + 2], s.N[i], s.N[i + 1], s.N[i + 2]));
    }
    for (const i of s.I) I.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
  g.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1));
  g.computeBoundingSphere();
  stats.ms += performance.now() - t0; stats.verts += P.length / 3; stats.models++;
  return g;
}
