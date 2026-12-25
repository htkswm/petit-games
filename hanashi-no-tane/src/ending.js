// エンディング。花がぜんぶ咲いたあと、みはらしの丘で寝ころんでいるときに、えらんだときだけ始まる。
// 花びらが舞い、植えた 15 の花が空を渡って、さいごに輪になって文字をかこむ。
import * as THREE from 'three';
import { clay, egg, U, tilt } from './clay/sdf.js';
import { clayMat } from './clay/material.js';
import { K, head } from './world/models.js';
import { damp, lerp, smooth, rng, TAU } from './util.js';

const N = 180, D = 5.8, FLY = 8.5, GATHER = 35.8, OUT = 54.4;
export const LAST = 57.2; // 秒。曲(16 小節、50.5 秒)が終わって、ひと息おいたころ
// 文字の出番 [出る, 消える, ことば]。4 小節ごとの曲の区切りに合わせてある
export const CUES = [[1.8, 10.6, 'bloom'], [13.2, 23.6, 'folk'], [26, 35, 'cat'], [38.2, OUT, 'thanks']];
const SHOW = [[3, 'whale', 0.16], [9, 'fish', 0.14], [21.5, 'birds', 0.56]]; // [いつ, だれ, 見上げる角度]。文字の上か下を通り、さいごの文字が出るころには、ほぼ通りすぎている

// 住民の席。寝ころぶ敷物から見た [右へ, 前へ, 向き, 縦長の画面での右へ, 前へ]
const SEATS = { mole: [-1.75, 2.1, 0.06, -0.95, 2.6], sheep: [-2.7, 1.0, 0.2, -1.9, 3.4], hog: [0.78, 1.9, -0.05, 0.5, 1.5], owl: [1.5, 1.7, -0.1, 1.15, 2.5], capy: [3.45, 1.15, -0.3, 2.0, 3.6], frog: [2.5, 1.75, -0.15, 0.35, 3.6] };
const tall = (aspect) => smooth(1.1, 0.55, aspect);
export function seat(k, at, az, aspect) { const [a, b, r, c, d] = SEATS[k], s = aspect < 0.9 ? c : a, f = aspect < 0.9 ? d : b; return [at[0] - Math.cos(az) * s + Math.sin(az) * f, at[1] + Math.sin(az) * s + Math.cos(az) * f, az + r]; }

// 文字の大きさ(画面の高さに対する割合)。花の輪も、これに合わせて広がる
export const letter = (aspect) => Math.min(0.1, 0.084 * aspect);
export const RING = { x: 5.1, y: 2.9, top: 0.35 };
// だ円の上に、同じ間かくで並べる
const ARC = (() => { const n = 240, L = [0]; for (let i = 1; i <= n; i++) { const a = ((i - 0.5) / n) * TAU; L.push(L[i - 1] + Math.hypot(RING.x * Math.sin(a), RING.y * Math.cos(a))); } return (u) => { const w = (((u % 1) + 1) % 1) * L[n]; let i = 1; while (L[i] < w) i++; return ((i - 1 + (w - L[i - 1]) / (L[i] - L[i - 1])) / n) * TAU; }; })();

const V = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

export class Ending {
  // on(合図, 中身): say 文字 / send 空の生きもの / spark きらめき / over おわり
  constructor(scene, on) {
    this.scene = scene; this.cue = on; this.on = false; this.t = 0; this.flowers = null; const r = (this.r = rng(1224));
    const geo = clay([{ f: U(0.04, ...[1, -1].map((s) => tilt(egg(s * 0.034, 0.012, 0.055, 0.058, 0.02, 0.095), -0.2, s * 0.24, 0)), egg(0, 0, -0.06, 0.036, 0.018, 0.075)), c: '#ffffff', h: 0.02 }], { ground: false, lump: 0.003, ao: 0.05 });
    this.petals = new THREE.InstancedMesh(geo, (this.soft = clayMat({ scale: 0.9, bump: 0.25 })), N); this.petals.frustumCulled = false; this.petals.visible = false; scene.add(this.petals);
    const C = [K.rose, K.rose, K.milk, K.peach, K.coral, K.lilac, K.lemon, K.sky].map((c) => new THREE.Color(c));
    this.p = [...Array(N)].map((_, i) => { this.petals.setColorAt(i, C[i % C.length]); this.petals.setMatrixAt(i, HIDE); return { u: r() * 2.6 - 1.3, v: r() * 2.5 - 1.2, z: i % 14 ? 6.4 + r() ** 1.2 * 14 : 3.4 + r(), a: r() * TAU, w: 0.75 + r() * 0.7, s: (i % 14 ? 0.95 : 0.6) + r() * 0.7, k: 0 }; }); // ときどき、すぐ手前も通る
  }
  start(view) {
    this.flowers ||= [...Array(15)].map((_, i) => { const m = new THREE.Mesh(head(i), (this.mat ||= clayMat({ scale: 0.8, bump: 0.35 }))); m.visible = false; m.frustumCulled = false; this.scene.add(m); return m; });
    this.view = view; this.on = true; this.t = 0; this.cues = CUES.flatMap(([a, b, k]) => [[a, 'say', k], [b, 'say', null]]).concat(SHOW.map(([a, k, up]) => [a, 'send', [k, up]]), [[LAST, 'over']]).sort((a, b) => a[0] - b[0]); this.lit = 0; this.petals.visible = true; for (const p of this.p) p.k = 0;
  }
  stop() { this.on = false; this.petals.visible = false; for (const f of this.flowers || []) f.visible = false; }
  // lamp: 夜の深さ(0 昼 〜 1 夜)。見えるのは影の側なので、花も花びらも少し光らせておく。clayMat は夜ほど強く光るので、割りもどして一定にする
  update(dt, time, camera, lamp) {
    if (!this.on) return; const day = 0.12 + 0.88 * lamp; this.soft.userData.glow.value = 0.4 / day; if (this.mat) this.mat.userData.glow.value = 0.3 / day; const t = (this.t += dt); while (this.cues.length && this.cues[0][0] <= t) { const [, k, v] = this.cues.shift(); this.cue(k, v); }
    const th = Math.tan((camera.fov * Math.PI) / 360), beat = Math.floor(time * 12) / 12, storm = smooth(22, 32, t) * (1 - 0.72 * smooth(36, 42, t)); // 姿勢は 1 秒 12 こま
    this.drift(dt, t, time, beat, storm, Math.tan((this.view.fov * Math.PI) / 360), camera.aspect); this.dance(t, time, beat, th, camera);
  }
  // 花びら。眺める向きを基準に、左から右へ風で流れる
  drift(dt, t, time, beat, storm, th, aspect) {
    const { eye, az, el } = this.view, c = Math.cos(az), s = Math.sin(az), many = N * (0.16 * smooth(0, 4, t) + 0.34 * smooth(7, 26, t) + 0.5 * storm), tw = th * aspect;
    this.p.forEach((p, i) => {
      p.k = damp(p.k, i < many ? 1 : 0, 1.6, dt); p.u += ((p.w * (0.95 + storm * 1.5)) / (p.z * tw)) * dt; p.v += (0.035 + Math.sin(time * 0.45 + p.a) * 0.05) * dt; if (p.u > 1.3) { p.u = -1.3; p.v = this.r() * 2.4 - 1.25; } if (p.v > 1.35) p.v = -1.25;
      if (p.k < 0.01) { this.petals.setMatrixAt(i, HIDE); return; }
      const x = p.u * p.z * tw + Math.cos(time * 0.8 * p.w + p.a) * 0.4, y = p.z * (Math.tan(el) + p.v * th) + Math.sin(time * 1.15 * p.w + p.a * 2) * 0.35, q = beat * p.w * (1 + storm * 0.5) + p.a;
      M.compose(V.set(eye.x - c * x + s * p.z, eye.y + y, eye.z + s * x + c * p.z), Q.setFromEuler(E.set(q * 1.7, q * 0.9 + p.a, Math.sin(q * 1.3) * 1.2)), S.setScalar(p.s * p.k)); this.petals.setMatrixAt(i, M);
    }); this.petals.instanceMatrix.needsUpdate = true;
  }
  // 植えた花。1 つずつ空を渡り、そのあと輪になる
  dance(t, time, beat, th, camera) {
    const { eye, az, el, fov } = this.view, c = Math.cos(az), s = Math.sin(az), tv = Math.tan((fov * Math.PI) / 360), fs = letter(camera.aspect), px = 2 * th * D, out = smooth(OUT, LAST, t);
    this.flowers.forEach((m, i) => {
      const f = (t - FLY - i * 0.95) / 13, k = smooth(0, 1, (t - GATHER - i * 0.08) / 2.7), side = i === 9 || i === 12; m.visible = (f > 0 && f < 1) || k > 0; if (!m.visible) return; // つり鐘と手紙の花は、横から見る形
      if (k > 0) {
        const a = ARC(i / 15 + (t - GATHER) * 0.006 + (1 - k) * 0.22), w = lerp(2.7, 1, k) + out * 0.5, x = Math.cos(a) * RING.x * w, y = Math.sin(a) * RING.y * w + Math.sin(time * 1.3 + i * 1.9) * 0.07 + out * 1.6;
        m.position.copy(V.set(x * fs * px, (y * fs + 0.5 - RING.top) * px, -D).applyQuaternion(camera.quaternion)).add(camera.position); m.scale.setScalar(((1.15 * fs * px) / 0.8) * smooth(0, 0.35, k) * (1 - out * 0.6)); Q.copy(camera.quaternion);
        if (k > 0.97 && this.lit <= i) { this.lit = i + 1; this.cue('spark', m.position); }
      } else {
        const z = 8 + (i % 3) * 1.3, x = lerp(-1.3, 1.3, f) * tv * camera.aspect * z, v = lerp(-0.25, 0.55, smooth(0, 1, f)) + Math.sin(i * 2.4 + f * 4) * 0.22;
        m.position.set(eye.x - c * x + s * z, eye.y + z * (Math.tan(el) + v * tv), eye.z + s * x + c * z); m.scale.setScalar(lerp(1, 0.8, tall(camera.aspect)) * 1.3); Q.setFromEuler(E.set(0, az + Math.PI, 0));
      }
      const spin = side ? Math.sin(beat * 1.4 + i) * 0.22 : beat * 0.4 * (i % 2 ? 1 : -1) + i; m.quaternion.copy(Q).multiply(R.setFromEuler(E.set(0, 0, spin))).multiply(R.setFromEuler(E.set((side ? 0.35 : 1.25) + Math.sin(beat * 1.1 + i * 2) * 0.16, 0, 0)));
    });
  }
}
