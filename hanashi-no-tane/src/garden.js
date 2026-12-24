// 花だん。植えた種が花になり、まんなかの芽が花の数だけ大きくなる。
import * as THREE from 'three';
import { clayMat } from './clay/material.js';
import * as M from './world/models.js';
import { height, SPOT } from './world/land.js';
import { clamp, damp, smooth, TAU } from './util.js';

const TINT = [M.K.milk, M.K.lilac, M.K.sky, M.K.plum, M.K.coral, M.K.honey, M.K.berry, M.K.milk, M.K.sky, M.K.plum, M.K.rose, M.K.water, M.K.peach, M.K.lemon, M.K.lemon];
const pop = (t) => { t = clamp(t); return t === 0 ? 0 : 1 + 2 ** (-9 * t) * Math.sin((t * 8 - 0.75) * (TAU / 3)) * -1 * (t < 1 ? 1 : 0); };

export class Garden {
  constructor(scene) {
    this.scene = scene; this.mat = clayMat({ scale: 0.8, bump: 0.4 }); this.soft = clayMat({ scale: 0.8, bump: 0.4, sway: 0.05 }); this.seedMat = clayMat({ scale: 0.9, bump: 0.35, glow: 0.5 }); this.slots = []; this.count = 0; this.grow = 0; this.seeds = {}; this.heads = {};
    const mound = M.mound();
    for (let i = 0; i < 15; i++) { const inner = i < 5, a = inner ? (i / 5) * TAU + 0.3 : ((i - 5) / 10) * TAU, q = inner ? 1.85 : 3.0, x = Math.cos(a) * q, z = Math.sin(a) * q, y = height(x, z); const m = new THREE.Mesh(mound, this.mat); m.position.set(x, y, z); m.receiveShadow = m.castShadow = true; scene.add(m); this.slots.push({ x, y: y + 0.12, z, f: null, t: 0 }); }
    this.tree = new THREE.Mesh(M.trees[2](), clayMat({ sway: 0.012, scale: 0.3, seeThrough: true })); this.tree.position.set(0, height(0, 0), 0); this.tree.castShadow = this.tree.receiveShadow = true; this.tree.scale.setScalar(0.1); scene.add(this.tree);
  }
  seedMesh(i) { const m = new THREE.Mesh((this.seeds[i] ||= M.seed(TINT[i])), this.seedMat); m.castShadow = true; return m; }
  flower(i) {
    const H = 0.62 + (i % 4) * 0.09, bend = ((i * 7) % 5) * 0.03 - 0.06, g = new THREE.Group(), stem = new THREE.Mesh(M.leaves(H, bend), this.soft), h = new THREE.Mesh((this.heads[i] ||= M.head(i)), this.mat), hg = new THREE.Group();
    hg.position.set(bend, H, 0); hg.rotation.x = i === 9 ? 0.1 : 0.42; if (i === 9) hg.position.y += 0.05; h.scale.setScalar(1.25); hg.add(h); g.add(stem, hg); for (const m of [stem, h]) m.castShadow = m.receiveShadow = true; g.userData = { hg, stem, i }; return g;
  }
  put(i, instant) { const s = this.slots[i]; if (s.f) return s; const f = this.flower(i); f.position.set(s.x, s.y, s.z); f.rotation.y = Math.atan2(s.x, s.z) * 0.35; f.scale.setScalar(0.001); this.scene.add(f); s.f = f; s.t = instant ? 9 : 0; this.count++; return s; }
  update(dt, time) {
    this.grow = damp(this.grow, this.count / 15, 0.9, dt); const full = smooth(0.985, 1, this.grow); this.tree.scale.setScalar(0.1 + this.grow * 0.62 + full * 0.25);
    for (const s of this.slots) { if (!s.f) continue; s.t += dt; const a = pop(s.t / 0.8), b = pop((s.t - 0.55) / 0.9), { hg, i } = s.f.userData; s.f.scale.set(a * 1.05, Math.max(0.001, a) * 1.05, a * 1.05); hg.scale.setScalar(Math.max(0.001, b)); hg.rotation.z = Math.sin(time * 1.2 + i) * 0.07; s.f.rotation.z = Math.sin(time * 0.8 + i * 1.7) * 0.025; }
  }
}
export { SPOT };
