// 質感の画像を読みこみ、GPU で使う形にそろえる。凹凸(法線)は高さの絵からその場で計算する。
import * as THREE from '../../lib/three.min.js';

export const LAYER = { floor: 0, moss: 1, stone: 2, bark: 3, wood: 4, mud: 5, leather: 6, paper: 7 };
// 名前、凹凸の強さ、いちばん低い所のざらつき、高い所のざらつき
const SPEC = [['floor', 3.4, 0.62, 0.9], ['moss', 3.2, 0.95, 0.98], ['stone', 2.6, 0.5, 0.8], ['bark', 5.5, 0.8, 0.86], ['wood', 2.6, 0.7, 0.68], ['mud', 2.6, 0.34, 0.66], ['leather', 1.6, 0.62, 0.46], ['paper', 0.7, 0.86, 0.84]];

const image = (name) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`読みこめません: ${name}`)); i.src = new URL(`../../tex/${name}.webp`, import.meta.url).href; });
const breathe = () => new Promise((r) => setTimeout(r));

export async function loadTextures(renderer, size, tick) {
  const n = SPEC.length, S = size, px = S * S * 4, A = new Uint8Array(px * n), N = new Uint8Array(px * n), cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d', { willReadFrequently: true }), grab = (im) => { c.clearRect(0, 0, S, S); c.drawImage(im, 0, 0, S, S); return c.getImageData(0, 0, S, S).data; };
  let done = 0; const all = await Promise.all([...SPEC.flatMap(([k]) => [image(k), image(`${k}_h`)]), image('leaves')].map((p) => p.then((x) => { tick(++done / (n * 2 + 1) * 0.6); return x; })));
  const H = new Float32Array(S * S), m = S - 1;
  for (let l = 0; l < n; l++) {
    A.set(grab(all[l * 2]), l * px); const d = grab(all[l * 2 + 1]), [, amp, r0, r1] = SPEC[l], k = amp * (S / 1024) * 0.5, o = l * px;
    for (let i = 0; i < S * S; i++) H[i] = d[i * 4] / 255;
    for (let y = 0; y < S; y++) { const a = ((y - 1) & m) * S, b = y * S, e = ((y + 1) & m) * S;
      for (let x = 0; x < S; x++) { const w = (x - 1) & m, q = (x + 1) & m, gx = (H[a + q] + 2 * H[b + q] + H[e + q] - H[a + w] - 2 * H[b + w] - H[e + w]) * k, gy = (H[e + w] + 2 * H[e + x] + H[e + q] - H[a + w] - 2 * H[a + x] - H[a + q]) * k, z = 1 / Math.sqrt(1 + gx * gx + gy * gy), i = o + (b + x) * 4, h = H[b + x]; N[i] = (-gx * z * 0.5 + 0.5) * 255; N[i + 1] = (gy * z * 0.5 + 0.5) * 255; N[i + 2] = h * 255; N[i + 3] = (r0 + (r1 - r0) * h) * 255; } }
    tick(0.6 + 0.4 * (l + 1) / n); await breathe();
  }
  const arr = (data, srgb) => { const t = new THREE.DataArrayTexture(data, S, S, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(6, renderer.capabilities.getMaxAnisotropy()); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const leaf = new THREE.Texture(all.at(-1)); leaf.colorSpace = THREE.SRGBColorSpace; leaf.flipY = false; leaf.minFilter = THREE.LinearMipmapLinearFilter; leaf.anisotropy = 4; leaf.premultiplyAlpha = false; leaf.needsUpdate = true;
  // 霧のむらに使う、なめらかなノイズ
  const M = 128, q = new Uint8Array(M * M * 4), f = [4, 8, 16, 32].map((g) => Array.from({ length: g * g * 2 }, () => Math.random())), sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) for (let ch = 0; ch < 2; ch++) { let v = 0, a = 0.52; [4, 8, 16, 32].forEach((g, i) => { const u = x / M * g, w = y / M * g, X = Math.floor(u), Y = Math.floor(w), s = sm(u - X), t = sm(w - Y), p = (i2, j2) => f[i][(((Y + j2) % g) * g + ((X + i2) % g)) * 2 + ch]; v += a * ((p(0, 0) * (1 - s) + p(1, 0) * s) * (1 - t) + (p(0, 1) * (1 - s) + p(1, 1) * s) * t); a *= 0.5; }); q[(y * M + x) * 4 + ch] = v / 0.975 * 255; }
  const noise = new THREE.DataTexture(q, M, M); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true;
  return { A: arr(A, true), N: arr(N, false), leaf, noise };
}
