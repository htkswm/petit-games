// 粘土の生きもの。部品ごとに分けて、1 秒 12 コマで姿勢を変える(コマ撮りの粘土アニメのつもり)。
import * as THREE from 'three';
import { clay, ball, egg, cap, rope, box, cyl, ring, tilt, move, U, cut, both, puff } from '../clay/sdf.js';
import { clayMat } from '../clay/material.js';
import { K } from '../world/models.js';
import { hex, lerp, damp, rng, TAU, smooth } from '../util.js';

let skinMat;
const mesh = (geo) => { skinMat ||= clayMat({ scale: 0.75, bump: 0.42, boil: true }); const m = new THREE.Mesh(geo, skinMat); m.castShadow = m.receiveShadow = true; return m; };
const G = (parent, x = 0, y = 0, z = 0, geo) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); if (geo) g.add(mesh(geo)); return g; };
const fine = { ground: false, h: 0.035, lump: 0.009, lf: 5, ao: 0.22 };
// 目。まばたきのために別の部品にする
const eyes = (dx, r, z, c = K.ink, turn = 0.2) => clay([-1, 1].flatMap((s) => [{ f: tilt(egg(s * dx, 0, z, r, r * 1.22, r * 0.62), 0, s * turn, 0, s * dx, 0, z), c, h: r * 0.36 }, { f: ball(s * dx + r * 0.3, r * 0.5, z + r * 0.55, r * 0.3), c: K.milk, h: r * 0.2 }]), { ...fine, lump: 0, ao: 0.05 });
const lids = (dx, r, z) => clay([-1, 1].map((s) => ({ f: rope([[s * dx - r, 0.012, z], [s * dx, -r * 0.45, z + r * 0.35], [s * dx + r, 0.012, z]], r * 0.24), c: K.cocoa, h: r * 0.26 })), { ...fine, lump: 0, ao: 0.05 });
const blush = (dx, y, z, r = 0.07) => ({ f: U(0.005, ...[-1, 1].map((s) => tilt(egg(s * dx, y, z, r, r * 0.7, r * 0.3), 0, s * 0.45, 0, s * dx, y, z))), c: K.rose, h: 0.024 });

class Actor {
  constructor(scene) { this.root = new THREE.Group(); this.in = G(this.root); scene.add(this.root); this.t = Math.random() * 9; this.blink = 1 + Math.random() * 3; this.shut = false; this.r = rng(1 + Math.random() * 1e6); }
  look(eye, lid) { this.eye = eye; this.lid = lid; lid.visible = false; }
  winks(dt) { this.blink -= dt; if (this.blink < -0.14) this.blink = 1.6 + this.r() * 3.5; const c = this.shut || this.blink < 0; this.eye.visible = !c; this.lid.visible = c; }
}

export class Cat extends Actor {
  constructor(scene) {
    super(scene);
    const body = U(0.12, egg(0, 0.17, 0, 0.29, 0.31, 0.26), egg(0, 0.36, 0, 0.2, 0.2, 0.18));
    this.hip = G(this.in, 0, 0.3, 0, clay([
      { f: body, c: K.milk }, { f: both(puff(body, 0.012), U(0.05, ball(0.24, 0.2, -0.16, 0.22), ball(-0.1, 0.42, -0.2, 0.13)), 0.02), c: K.peach, h: 0.03 },
      { f: both(puff(body, 0.03), tilt(box(0, 0.26, 0, 0.6, 0.032, 0.6, 0.02), 0, 0, -0.72, 0, 0.26, 0), 0.015), c: K.teal, h: 0.024 },
      { f: U(0.03, box(0.33, 0.06, 0.05, 0.07, 0.115, 0.14, 0.05), box(0.36, 0.115, 0.05, 0.065, 0.065, 0.15, 0.04)), c: K.mint, h: 0.028 }, { f: ball(0.43, 0.07, 0.05, 0.028), c: K.lemon, h: 0.016 },
    ], fine));
    const skull = U(0.1, egg(0, 0.27, 0, 0.42, 0.345, 0.36), egg(0, 0.2, 0.06, 0.4, 0.26, 0.33)), ear = (s) => U(0.08, cap(s * 0.25, 0.46, 0, s * 0.315, 0.69, -0.01, 0.13, 0.045), cap(s * 0.33, 0.42, 0, s * 0.33, 0.6, 0, 0.1, 0.05));
    const solid = U(0.07, skull, ear(1), ear(-1));
    this.head = G(this.hip, 0, 0.47, 0, clay([
      { f: solid, c: K.milk }, { f: both(puff(solid, 0.012), U(0.06, ball(0.33, 0.55, 0.02, 0.27), ball(0.13, 0.62, -0.2, 0.24)), 0.02), c: K.peach, h: 0.03 }, { f: both(puff(solid, 0.012), ball(-0.36, 0.62, -0.05, 0.18), 0.02), c: K.cocoa, h: 0.03 },
      { f: U(0.01, cap(0.262, 0.5, 0.085, 0.3, 0.6, 0.05, 0.05, 0.022), cap(-0.262, 0.5, 0.085, -0.3, 0.6, 0.05, 0.05, 0.022)), c: K.rose, h: 0.024 }, blush(0.27, 0.13, 0.315),
      { f: egg(0, 0.185, 0.385, 0.034, 0.024, 0.022), c: K.berry, h: 0.014 }, { f: U(0.004, rope([[-0.075, 0.128, 0.373], [-0.04, 0.11, 0.387], [0, 0.145, 0.392]], 0.0105), rope([[0.075, 0.128, 0.373], [0.04, 0.11, 0.387], [0, 0.145, 0.392]], 0.0105)), c: K.cocoa, h: 0.0105 },
      { f: U(0.002, ...[-1, 1].flatMap((s) => [cap(s * 0.36, 0.2, 0.2, s * 0.56, 0.235, 0.18, 0.011, 0.007), cap(s * 0.36, 0.15, 0.2, s * 0.55, 0.12, 0.18, 0.011, 0.007)])), c: K.cocoa, h: 0.0125 },
    ], fine));
    this.look(G(this.head, 0, 0.235, 0, eyes(0.155, 0.045, 0.352)), G(this.head, 0, 0.235, 0, lids(0.155, 0.05, 0.362)));
    const arm = clay([{ f: cap(0, 0, 0, 0, -0.2, 0.02, 0.078, 0.088), c: K.milk }], fine), leg = clay([{ f: U(0.05, cap(0, 0, 0, 0, -0.16, 0, 0.1, 0.095), egg(0, -0.2, 0.045, 0.105, 0.085, 0.145)), c: K.milk }], fine);
    this.arms = [-1, 1].map((s) => G(this.hip, s * 0.215, 0.36, 0.03, arm)); this.legs = [-1, 1].map((s) => G(this.in, s * 0.135, 0.29, 0, leg));
    this.tail = G(this.hip, 0, 0.06, -0.22, clay([{ f: rope([[0, 0, 0], [0, 0.03, -0.2], [0, 0.2, -0.33], [0, 0.4, -0.34], [0, 0.52, -0.26]], 0.07, 0.06), c: K.milk, paint: (x, y, z, c) => (y > 0.33 ? hex(K.peach) : c) }], fine));
    this.walk = 0; this.phase = 0; this.sit = 0; this.lie = 0; this.cheer = 0; this.air = 0; this.vy = 0; this.sniff = 0; this.mode = 'stand'; this.soak = 0;
  }
  hop() { if (this.air <= 0 && this.mode === 'stand') { this.vy = 4.1; this.air = 0.001; return true; } return false; }
  // 位置はなめらかに、姿勢はコマ送りに
  update(dt, speed, tick) {
    this.t += dt; this.winks(dt);
    this.walk = damp(this.walk, Math.min(1.35, speed / 3.6), 12, dt); this.phase += dt * (5.4 + speed * 1.55) * (speed > 0.15 ? 1 : 0.001);
    if (this.air > 0) { this.vy -= 13.5 * dt; this.air += this.vy * dt; if (this.air <= 0) { this.air = 0; this.land = 1; } }
    this.land = damp(this.land || 0, 0, 9, dt); this.sit = damp(this.sit, this.mode === 'sit' || this.mode === 'soak' ? 1 : 0, 7, dt); this.lie = damp(this.lie, this.mode === 'lie' ? 1 : 0, 6, dt); this.cheer = Math.max(0, this.cheer - dt); this.sniff = Math.max(0, this.sniff - dt);
    const Z = this.lie; this.in.position.y = this.air + Z * 0.27; // あおむけに寝ころぶときは、足もとを軸にうしろへ倒す
    if (!tick) return;
    this.in.rotation.x = -1.5 * Z;
    const w = this.walk, p = this.phase, s = Math.sin(p), t = this.t, S = this.sit, up = smooth(0, 0.25, this.cheer), br = Math.sin(t * 1.9) * 0.012, fly = this.air > 0.05 ? 1 : 0;
    const sq = 1 - this.land * 0.2 + br - Math.abs(Math.cos(p)) * 0.045 * w + fly * 0.07;
    this.hip.position.set(0, lerp(0.3 + Math.abs(s) * 0.055 * w, 0.2, S), 0); this.hip.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    this.hip.rotation.set(0.1 * w - 0.05 * S, 0, Math.cos(p) * 0.075 * w);
    this.head.rotation.set(-0.06 * w + Math.sin(t * 0.9) * 0.025 + (this.shut ? 0.2 : 0) + (this.sniff > 0 ? 0.12 + Math.sin(t * 26) * 0.05 : 0) - up * 0.18, Math.sin(t * 0.47) * (0.1 + 0.12 * Z) * (1 - w) - 0.5 * Z, Math.cos(p) * -0.06 * w + Math.sin(t * 0.61) * 0.03);
    this.arms.forEach((a, i) => { const d = i ? 1 : -1; a.rotation.set(lerp(-s * d * 0.75 * w, -0.35, S) * (1 - up) - Z * (i ? 0.75 : 0.15), 0, d * (0.28 + fly * 1.0 + up * (2.35 + Math.sin(t * 13) * 0.18) + (i ? 0 : 0.75) * Z)); });
    this.legs.forEach((l, i) => { const d = i ? 1 : -1; l.position.y = lerp(0.29 + Math.max(0, s * d) * 0.07 * w, 0.17, S); l.position.z = lerp(0, 0.17, S); l.rotation.x = lerp(s * d * 0.8 * w - fly * 0.4, -1.45, S); l.rotation.z = d * 0.18 * S + d * 0.16 * Z; if (Z > 0.01) l.rotation.x -= Z * (0.12 + (i ? 0 : Math.max(0, Math.sin(t * 1.15)) * 0.3)); });
    this.tail.rotation.set(-0.15 + Math.sin(t * 1.3) * 0.08, Math.sin(t * 1.7 + p * 0.4) * (0.28 + w * 0.2) + 1.35 * Z, 0);
  }
}

const SPEC = {
  mole(a) {
    const body = U(0.16, egg(0, 0.42, 0, 0.4, 0.44, 0.36), egg(0, 0.82, 0.02, 0.34, 0.31, 0.32));
    a.body = G(a.in, 0, 0, 0, clay([{ f: U(0.06, body, egg(0.18, 0.04, 0.12, 0.15, 0.08, 0.19), egg(-0.18, 0.04, 0.12, 0.15, 0.08, 0.19)), c: K.plum }, { f: both(puff(body, 0.014), egg(0, 0.36, 0.34, 0.27, 0.3, 0.2), 0.02), c: K.cream, h: 0.032 }, { f: both(puff(body, 0.045), box(0, 0.6, 0, 0.6, 0.055, 0.6, 0.03), 0.02), c: K.coral, h: 0.03 }], fine));
    a.head = G(a.in, 0, 0.72, 0, clay([{ f: U(0.03, cap(0, 0.1, 0.27, 0, 0.09, 0.38, 0.13, 0.09)), c: K.cream, h: 0.03 }, { f: ball(0, 0.13, 0.475, 0.075), c: K.berry, h: 0.024 }, blush(0.22, 0.05, 0.265, 0.06),
      { f: U(0.05, egg(0, 0.35, -0.02, 0.58, 0.05, 0.55), cut(egg(0, 0.38, -0.02, 0.3, 0.25, 0.3), box(0, 0.2, 0, 0.5, 0.12, 0.5, 0.03), 0.03)), c: K.honey, h: 0.035, lump: 0.015 }, { f: ring(0, 0.41, -0.02, 0.295, 0.032), c: K.coral, h: 0.026 }], fine));
    a.look(G(a.head, 0, 0.19, 0, eyes(0.13, 0.03, 0.3)), G(a.head, 0, 0.19, 0, lids(0.13, 0.036, 0.305)));
    const arm = clay([{ f: U(0.04, cap(0, 0, 0, 0, -0.24, 0.05, 0.08, 0.09), egg(0, -0.28, 0.08, 0.1, 0.07, 0.11)), c: K.plum, paint: (x, y, z, c) => (y < -0.24 ? hex(K.rose) : c) }], fine); a.arms = [-1, 1].map((s) => G(a.in, s * 0.35, 0.6, 0.03, arm));
  },
  owl(a) {
    const body = U(0.14, egg(0, 0.5, 0, 0.45, 0.5, 0.4), egg(0, 0.95, 0, 0.43, 0.34, 0.38));
    a.body = G(a.in, 0, 0, 0, clay([{ f: body, c: K.lilac }, { f: both(puff(body, 0.014), egg(0, 0.45, 0.34, 0.31, 0.37, 0.22), 0.02), c: K.cream, h: 0.032 }, { f: U(0.01, ...[[-0.12, 0.6], [0.02, 0.62], [0.15, 0.58], [-0.05, 0.46], [0.09, 0.45], [-0.15, 0.4], [0.02, 0.32]].map(([x, y]) => egg(x, y, 0.405 - Math.abs(y - 0.5) * 0.1 - x * x * 0.7, 0.04, 0.028, 0.022))), c: K.honey, h: 0.018 }, { f: U(0.02, ...[-1, 1].flatMap((s) => [0, 1, 2].map((k) => egg(s * 0.17 + (k - 1) * 0.065, 0.03, 0.24, 0.04, 0.035, 0.09)))), c: K.honey, h: 0.022 }], fine));
    a.head = G(a.in, 0, 0.88, 0, clay([{ f: U(0.05, cap(0.27, 0.3, 0, 0.42, 0.5, -0.02, 0.11, 0.03), cap(-0.27, 0.3, 0, -0.42, 0.5, -0.02, 0.11, 0.03)), c: K.plum, h: 0.032 }, { f: U(0.03, ...[-1, 1].map((s) => tilt(egg(s * 0.175, 0.13, 0.33, 0.185, 0.185, 0.065), 0, s * 0.32, 0, s * 0.175, 0.13, 0.33))), c: K.milk, h: 0.03 }, { f: cap(0, 0.09, 0.385, 0, 0.0, 0.42, 0.055, 0.02), c: K.honey, h: 0.022 }, blush(0.3, -0.05, 0.27, 0.06)], fine));
    a.look(G(a.head, 0, 0.13, 0, eyes(0.165, 0.062, 0.39, K.ink, 0.3)), G(a.head, 0, 0.13, 0, lids(0.165, 0.07, 0.39)));
    const wing = clay([{ f: U(0.03, egg(0, -0.22, 0, 0.09, 0.3, 0.2), egg(0, -0.4, -0.08, 0.07, 0.16, 0.12)), c: K.plum }], fine); a.arms = [-1, 1].map((s) => G(a.in, s * 0.44, 0.74, 0, wing));
  },
  sheep(a) {
    const r = rng(8), puffs = [[0, 0.72, -0.1, 0.44]]; for (let i = 0; i < 22; i++) { const y = 1 - (2 * (i + 0.5)) / 22, q = Math.sqrt(1 - y * y), t = i * 2.4; puffs.push([Math.cos(t) * q * 0.36, 0.72 + y * 0.31, -0.1 + Math.sin(t) * q * 0.48, 0.17 + r() * 0.04]); }
    a.body = G(a.in, 0, 0, 0, clay([{ f: U(0.05, ...puffs.map((p) => ball(...p))), c: K.milk, h: 0.05, lump: 0.015 }, { f: U(0.02, ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => cap(x * 0.2, 0.45, z * 0.27 - 0.1, x * 0.21, 0.07, z * 0.28 - 0.1, 0.085, 0.09))), c: K.cocoa }], fine));
    a.head = G(a.in, 0, 0.92, 0.36, clay([{ f: U(0.08, egg(0, 0, 0.1, 0.21, 0.23, 0.2), egg(0, -0.08, 0.2, 0.15, 0.12, 0.13)), c: '#d9ad98' }, { f: U(0.03, ...[-1, 1].map((s) => cap(s * 0.2, 0.06, 0.02, s * 0.4, -0.02, 0, 0.07, 0.06))), c: '#d9ad98' }, { f: U(0.04, ball(0, 0.22, 0.05, 0.15), ball(0.12, 0.19, 0.03, 0.11), ball(-0.12, 0.19, 0.03, 0.11)), c: K.milk, h: 0.036 }, blush(0.15, -0.05, 0.235, 0.05), { f: egg(0, -0.04, 0.325, 0.035, 0.024, 0.02), c: K.berry, h: 0.014 }, { f: ring(0, -0.24, 0.04, 0.17, 0.03), c: K.sky, h: 0.026 }, { f: ball(0, -0.3, 0.2, 0.06), c: K.lemon, h: 0.024 }], fine));
    a.look(G(a.head, 0, 0.045, 0, eyes(0.115, 0.032, 0.265)), G(a.head, 0, 0.045, 0, lids(0.115, 0.038, 0.27))); a.arms = [];
  },
  frog(a) {
    const body = U(0.14, egg(0, 0.32, 0, 0.42, 0.34, 0.37), egg(0, 0.62, 0.06, 0.4, 0.27, 0.35));
    a.body = G(a.in, 0, 0, 0, clay([{ f: U(0.07, body, egg(0.36, 0.14, 0.06, 0.17, 0.17, 0.25), egg(-0.36, 0.14, 0.06, 0.17, 0.17, 0.25)), c: K.leaf }, { f: both(puff(body, 0.014), egg(0, 0.32, 0.34, 0.29, 0.3, 0.2), 0.02), c: K.cream, h: 0.032 }, { f: U(0.02, ...[-1, 1].flatMap((s) => [0, 1, 2].map((k) => ball(s * 0.36 + (k - 1) * 0.08, 0.04, 0.3, 0.05)))), c: K.moss, h: 0.026 }], fine));
    a.head = G(a.in, 0, 0.62, 0.06, clay([{ f: U(0.05, ball(0.2, 0.27, 0.06, 0.14), ball(-0.2, 0.27, 0.06, 0.14)), c: K.leaf, h: 0.03 }, { f: rope([[-0.2, 0.03, 0.31], [-0.1, -0.025, 0.355], [0, -0.04, 0.37], [0.1, -0.025, 0.355], [0.2, 0.03, 0.31]], 0.014), c: K.cocoa, h: 0.0135 }, blush(0.29, -0.01, 0.255, 0.06)], fine));
    a.look(G(a.head, 0, 0.29, 0, eyes(0.2, 0.066, 0.17, K.ink, 0.12)), G(a.head, 0, 0.29, 0, lids(0.2, 0.075, 0.185)));
    const arm = clay([{ f: cap(0, 0, 0, 0, -0.26, 0.1, 0.075, 0.08), c: K.leaf }], fine); a.arms = [-1, 1].map((s) => G(a.in, s * 0.32, 0.48, 0.18, arm));
    a.prop = G(a.arms[1], 0, -0.26, 0.1, clay([{ f: cap(0, -0.2, 0, 0.06, 1.35, -0.12, 0.03), c: K.moss, h: 0.03 }, { f: cut(egg(0.06, 1.3, -0.12, 0.66, 0.26, 0.66), egg(0.06, 1.2, -0.12, 0.66, 0.26, 0.66), 0.02), c: K.moss, h: 0.045 }], fine)); a.prop.rotation.z = -0.25;
  },
  capy(a) {
    a.body = G(a.in, 0, 0, 0, clay([{ f: U(0.16, egg(0, 0.35, -0.2, 0.44, 0.42, 0.62), egg(0, 0.62, 0.22, 0.33, 0.33, 0.36)), c: '#cf9f7f', lump: 0.012 }], { ...fine, h: 0.05 }));
    a.head = G(a.in, 0, 0.86, 0.36, clay([{ f: U(0.1, egg(0, 0.06, 0, 0.29, 0.27, 0.31), box(0, -0.01, 0.27, 0.19, 0.17, 0.19, 0.13)), c: '#cf9f7f' }, { f: U(0.02, ball(0.21, 0.31, -0.1, 0.075), ball(-0.21, 0.31, -0.1, 0.075)), c: K.bark, h: 0.028 }, { f: egg(0, 0.09, 0.445, 0.1, 0.055, 0.03), c: K.cocoa, h: 0.02 }, { f: rope([[-0.06, -0.06, 0.458], [0, -0.04, 0.468], [0.06, -0.06, 0.458]], 0.0115), c: K.cocoa, h: 0.0115 }, blush(0.22, -0.02, 0.2, 0.06), { f: egg(0, 0.4, -0.02, 0.15, 0.125, 0.15), c: K.lemon, h: 0.028, lump: 0.012 }, { f: U(0.01, cap(0, 0.5, -0.02, 0.01, 0.56, -0.02, 0.016), egg(0.07, 0.55, -0.02, 0.07, 0.016, 0.035)), c: K.moss, h: 0.017 }], fine));
    a.look(G(a.head, 0, 0.13, 0, eyes(0.18, 0.034, 0.235, K.ink, 0.5)), G(a.head, 0, 0.13, 0, lids(0.18, 0.045, 0.25))); a.arms = []; a.doze = true;
  },
  hog(a) {
    const r = rng(3), sp = []; for (let i = 0; i < 64; i++) { const y = 1 - (2 * (i + 0.5)) / 64, q = Math.sqrt(1 - y * y), t = i * 2.4, x = Math.cos(t) * q, z = Math.sin(t) * q; if (z > 0.38 || y < -0.72) continue; const k = 1.33 + r() * 0.1; sp.push(cap(x * 0.33, 0.45 + y * 0.36, z * 0.33 - 0.04, x * 0.33 * k + 0.01, 0.45 + y * 0.36 * k + 0.05, z * 0.33 * k - 0.07, 0.085, 0.02)); }
    a.body = G(a.in, 0, 0, 0, clay([{ f: U(0.05, egg(0, 0.45, -0.03, 0.36, 0.39, 0.34), ...sp), c: K.bark, h: 0.034, lump: 0 }, { f: U(0.05, egg(0, 0.36, 0.12, 0.29, 0.33, 0.25), egg(0.15, 0.04, 0.14, 0.11, 0.06, 0.15), egg(-0.15, 0.04, 0.14, 0.11, 0.06, 0.15)), c: K.cream }], fine));
    a.head = G(a.in, 0, 0.5, 0.12, clay([{ f: U(0.07, egg(0, 0.03, 0.05, 0.27, 0.235, 0.22), cap(0, -0.02, 0.2, 0, -0.01, 0.33, 0.1, 0.05)), c: K.cream }, { f: ball(0, 0.0, 0.39, 0.042), c: K.ink, h: 0.018 }, blush(0.19, -0.05, 0.205, 0.055), { f: U(0.02, ball(0.21, 0.19, 0.02, 0.075), ball(-0.21, 0.19, 0.02, 0.075)), c: K.peach, h: 0.026 }], fine));
    a.look(G(a.head, 0, 0.06, 0, eyes(0.115, 0.034, 0.245)), G(a.head, 0, 0.06, 0, lids(0.115, 0.04, 0.25)));
    const arm = clay([{ f: cap(0, 0, 0, 0, -0.13, 0.08, 0.05, 0.052), c: K.cream }], fine); a.arms = [-1, 1].map((s) => G(a.in, s * 0.24, 0.36, 0.14, arm));
  },
};

export class Folk extends Actor {
  constructor(scene, kind, x, y, z, ry, scale = 1) { super(scene); this.kind = kind; SPEC[kind](this); this.root.position.set(x, y, z); this.home = ry; this.root.rotation.y = ry; this.root.scale.setScalar(scale); this.talk = 0; this.joy = 0; this.near = 0; this.y0 = y; }
  update(dt, tick, cat) {
    this.t += dt; this.talk = Math.max(0, this.talk - dt); this.joy = Math.max(0, this.joy - dt);
    const dx = cat.x - this.root.position.x, dz = cat.z - this.root.position.z, d = Math.hypot(dx, dz); this.near = damp(this.near, d < 4.2 && !this.watch ? 1 : 0, 4, dt); // watch: コネではなく、空を見あげている
    this.shut = !!this.doze && this.near < 0.5; this.winks(dt); if (!tick) return;
    const want = Math.atan2(dx, dz), off = Math.atan2(Math.sin(want - this.home), Math.cos(want - this.home)), t = this.t, T = this.talk > 0 ? 1 : 0, J = this.joy > 0 ? 1 : 0;
    const turn = this.kind === 'capy' ? 0 : off * this.near * 0.75; this.root.rotation.y = this.home + turn;
    const sq = 1 + Math.sin(t * 1.7) * 0.014 + (T ? Math.sin(t * 15) * 0.022 : 0) + (J ? Math.sin(t * 13) * 0.05 : 0); this.in.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); this.in.position.y = J ? Math.abs(Math.sin(t * 6.5)) * 0.22 : 0; if (this.kind === 'capy') this.in.position.y = Math.sin(t * 0.9) * 0.025;
    this.head.rotation.set((T ? Math.sin(t * 15) * 0.06 : Math.sin(t * 0.8) * 0.03) + (this.shut ? 0.1 : this.watch ? -0.24 : 0), (off - turn) * this.near * 0.5 + Math.sin(t * 0.5) * 0.12 * (1 - this.near), Math.sin(t * 0.67) * 0.045 + (this.kind === 'owl' ? this.near * 0.16 : 0));
    this.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(T ? -0.5 - Math.sin(t * 7 + i * 2) * 0.35 : Math.sin(t * 1.1 + i) * 0.06, 0, s * (0.16 + J * (1.9 + Math.sin(t * 13) * 0.2))); if (this.prop && i === 1) a.rotation.set(0.06, 0, 0.1 + J * 0.3); });
  }
}

// ちょうちょ
export class Flutter {
  constructor(scene, colors) {
    const r = rng(99); this.list = colors.map((c, i) => {
      const g = new THREE.Group(), w = clay([{ f: U(0.03, egg(0.13, 0, 0.05, 0.13, 0.022, 0.12), egg(0.1, 0, -0.1, 0.09, 0.02, 0.08)), c, h: 0.022 }], { ...fine, ao: 0.05 }), b = mesh(clay([{ f: cap(0, 0, -0.12, 0, 0.01, 0.12, 0.026, 0.034), c: K.cocoa, h: 0.02 }], { ...fine, ao: 0.05 })), L = mesh(w), R = mesh(w); L.scale.x = -1; g.add(b, L, R); for (const m of [b, L, R]) m.castShadow = false; scene.add(g);
      return { g, L, R, p: i * 7 + r() * 9, cx: 0, cz: 0, a: 0 };
    });
  }
  set(spots) { this.list.forEach((b, i) => { const s = spots[i % spots.length]; b.cx = s[0]; b.cz = s[1]; }); }
  update(dt, groundY, night) {
    for (const b of this.list) {
      b.p += dt; const t = b.p, x = b.cx + Math.sin(t * 0.31) * 3.4 + Math.sin(t * 0.83) * 1.2, z = b.cz + Math.cos(t * 0.27) * 3.2 + Math.cos(t * 0.71) * 1.3, y = groundY(x, z) + 1.05 + Math.sin(t * 1.9) * 0.28 + Math.sin(t * 0.6) * 0.35;
      const dx = x - b.g.position.x, dz = z - b.g.position.z; if (dx * dx + dz * dz > 1e-7) b.a = Math.atan2(dx, dz); b.g.position.set(x, y, z); b.g.rotation.y = b.a; b.g.visible = night < 0.6;
      const f = Math.sin(t * 15) * 0.95; b.R.rotation.z = f; b.L.rotation.z = -f;
    }
  }
}
export { smooth, TAU, move, cyl };
