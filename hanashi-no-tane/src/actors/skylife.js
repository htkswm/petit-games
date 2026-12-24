// みはらしの丘から見える、空と沖の生きもの。眺めているあいだだけ、ときどき 1 種類ずつ通りすぎる。
// 向きは、ほかの生きものと同じく +z が前。
import * as THREE from 'three';
import { clay, ball, egg, cap, rope, box, gable, tilt, move, U, cut, both, puff, cyl } from '../clay/sdf.js';
import { clayMat } from '../clay/material.js';
import { K } from '../world/models.js';
import { hex, rng, TAU, smooth, clamp } from '../util.js';

const O = { ground: false, h: 0.05, lump: 0.012, lf: 3, ao: 0.25 };
const both2 = (f) => U(0.01, f(1), f(-1)); // 左右におなじ物
const eyePair = (x, y, z, r, turn = 0) => [{ f: both2((s) => tilt(egg(s * x, y, z, r * 0.55, r * 1.15, r), 0, s * turn, 0, s * x, y, z)), c: K.ink, h: r * 0.42 }, { f: both2((s) => ball(s * (x + r * 0.42), y + r * 0.45, z + r * 0.4, r * 0.32)), c: K.milk, h: r * 0.24 }];

// ---- 形
const sardine = (b) => clay([
  { f: U(0.06, egg(0, 0, 0.05, 0.15, 0.21, 0.5), cap(0, 0, -0.3, b * 0.12, 0, -0.55, 0.1, 0.04), cap(b * 0.12, 0, -0.55, b * 0.24, 0.2, -0.78, 0.05, 0.03), cap(b * 0.12, 0, -0.55, b * 0.24, -0.2, -0.78, 0.05, 0.03), cap(0, 0.16, 0.05, 0, 0.31, -0.14, 0.05, 0.03)), c: K.sky, h: 0.05, paint: (x, y, z, c) => (y < -0.05 ? hex(K.milk) : c) },
  { f: both2((s) => ball(s * 0.125, 0.05, 0.36, 0.05)), c: K.ink, h: 0.03 }], O);
const goldBody = () => clay([
  { f: U(0.1, egg(0, 0, 0, 0.4, 0.42, 0.52), cap(0, 0.3, 0.05, 0, 0.58, -0.22, 0.1, 0.06)), c: K.coral, h: 0.055, paint: (x, y, z, c) => (Math.sin(x * 5 + 1) + Math.sin(y * 6 - z * 4) > 0.75 || y < -0.27 ? hex(K.milk) : c) },
  { f: both2((s) => tilt(egg(s * 0.48, -0.12, 0.02, 0.2, 0.05, 0.13), 0, 0, s * -0.5, s * 0.36, -0.12, 0)), c: K.peach, h: 0.036 }, ...eyePair(0.33, 0.1, 0.3, 0.1, 0.5), { f: both2((s) => egg(s * 0.31, -0.06, 0.34, 0.05, 0.05, 0.06)), c: K.rose, h: 0.028 }, { f: egg(0, -0.03, 0.52, 0.06, 0.045, 0.05), c: K.berry, h: 0.026 }], O);
const goldTail = () => clay([{ f: U(0.08, cap(0, 0, 0.05, 0, 0, -0.15, 0.13, 0.1), egg(0, 0.32, -0.5, 0.05, 0.22, 0.42), egg(0, -0.28, -0.46, 0.05, 0.2, 0.4), tilt(egg(0, 0, -0.62, 0.05, 0.16, 0.48), 0, 0, 0)), c: K.peach, h: 0.045 }], O);
const rayBody = () => clay([
  { f: U(0.12, egg(0, 0, 0, 0.75, 0.22, 1.0), rope([[0, 0, -0.85], [0, 0.03, -1.6], [0.08, 0.1, -2.3]], 0.07, 0.03)), c: K.lilac, h: 0.07, paint: (x, y, z, c) => (y < -0.03 ? hex((Math.floor(x * 2.4 + 20) + Math.floor(z * 2.4 + 20)) % 2 ? K.milk : '#f7cfd8') : (Math.floor(x * 2.4 + 20) + Math.floor(z * 2.4 + 20)) % 2 ? hex(K.cream) : c) },
  { f: both2((s) => egg(s * 0.24, -0.185, 0.56, 0.055, 0.03, 0.055)), c: K.ink, h: 0.026 }, { f: rope([[-0.15, -0.2, 0.36], [0, -0.225, 0.28], [0.15, -0.2, 0.36]], 0.022), c: K.cocoa, h: 0.02 }, { f: both2((s) => egg(s * 0.37, -0.165, 0.42, 0.075, 0.03, 0.055)), c: K.rose, h: 0.028 },
  { f: move(tilt(egg(0, 0, 0, 0.36, 0.11, 0.2), -0.12, 0, 0), 0, 0.27, 0.42), c: K.sky, h: 0.05 }], O);
const rayWing = (s) => clay([{ f: U(0.1, tilt(egg(s * 0.62, 0, 0.02, 0.8, 0.1, 0.62), 0, s * 0.28, 0), cap(s * 0.9, 0, -0.1, s * 1.55, 0, -0.42, 0.1, 0.05)), c: K.lilac, h: 0.07, paint: (x, y, z, c) => (y < -0.015 ? hex((Math.floor((x + s * 0.55) * 2.4 + 20) + Math.floor(z * 2.4 + 20)) % 2 ? K.milk : '#f7cfd8') : (Math.floor((x + s * 0.55) * 2.4 + 20) + Math.floor(z * 2.4 + 20)) % 2 ? hex(K.cream) : c) }], O);
const whaleBody = () => {
  const f = U(0.5, egg(0, 0, 0.4, 1.55, 1.3, 2.7), egg(0, -0.1, 1.5, 1.35, 1.05, 1.6), cap(0, 0.05, -1.6, 0, 0.35, -4.2, 1.0, 0.3));
  return clay([{ f, c: '#8fbfe0', h: 0.17, lump: 0.03 }, { f: both(puff(f, 0.03), egg(0, -1.35, 1.0, 1.6, 1.05, 3.4), 0.04), c: K.milk, h: 0.13, paint: (x, y, z, c) => (z > 0.2 && Math.abs(Math.sin(x * 6.2)) < 0.24 ? hex('#cfdfea') : c) },
    { f: both2((s) => rope([[s * 1.42, -0.32, 1.7], [s * 1.18, -0.42, 2.4], [s * 0.55, -0.4, 3.02], [0, -0.38, 3.14]], 0.045)), c: K.cocoa, h: 0.05 }, ...eyePair(1.44, 0.0, 1.62, 0.14, 0.2), { f: both2((s) => egg(s * 1.4, -0.26, 1.42, 0.1, 0.13, 0.2)), c: K.rose, h: 0.06 },
    { f: egg(0, 1.22, 0.1, 0.95, 0.26, 1.35), c: K.leaf, h: 0.1, lump: 0.05 }, { f: cap(0.3, 1.35, -0.6, 0.32, 2.0, -0.62, 0.1, 0.08), c: K.wood, h: 0.07 }, { f: U(0.15, ball(0.32, 2.35, -0.62, 0.45), ball(0.1, 2.15, -0.4, 0.28), ball(0.55, 2.15, -0.75, 0.28)), c: K.rose, h: 0.1, lump: 0.05 },
    { f: box(-0.12, 1.66, 0.5, 0.32, 0.26, 0.32, 0.05), c: K.milk, h: 0.07 }, { f: gable(-0.12, 1.86, 0.5, 0.48, 2.32, 0.42, 0.05), c: K.coral, h: 0.07 }], { ...O, h: 0.14, ao: 0.6 });
};
const whaleFin = (s) => clay([{ f: U(0.12, cap(0, 0, 0, s * 0.7, -0.22, -0.35, 0.24, 0.2), cap(s * 0.7, -0.22, -0.35, s * 1.35, -0.35, -0.95, 0.2, 0.1)), c: '#8fbfe0', h: 0.11 }], O);
const whaleTail = () => clay([{ f: U(0.16, cap(0, 0, 0.2, 0, 0.06, -0.4, 0.28, 0.2), ...[1, -1].flatMap((s) => [cap(0, 0.06, -0.35, s * 0.75, 0.16, -0.75, 0.2, 0.17), cap(s * 0.75, 0.16, -0.75, s * 1.3, 0.2, -1.2, 0.17, 0.08)])), c: '#8fbfe0', h: 0.11 }], O);
const cloudBird = () => clay([{ f: U(0.1, ball(0, 0, 0, 0.3), ball(0, 0.1, 0.24, 0.24), ball(0.14, 0.02, -0.18, 0.22), ball(-0.14, 0.02, -0.18, 0.22), ball(0, 0.06, -0.38, 0.19), ball(0, 0.03, -0.56, 0.12), ball(0, -0.13, 0, 0.24)), c: K.milk, h: 0.06, lump: 0.02 }, { f: cap(0, 0.08, 0.45, 0, 0.05, 0.6, 0.05, 0.02), c: K.honey, h: 0.026 }, { f: both2((s) => ball(s * 0.17, 0.15, 0.4, 0.04)), c: K.ink, h: 0.022 }, { f: both2((s) => egg(s * 0.2, 0.06, 0.38, 0.03, 0.03, 0.04)), c: K.rose, h: 0.02 }], O);
const cloudWing = (s) => clay([{ f: U(0.08, ball(s * 0.15, 0, 0, 0.16), ball(s * 0.38, 0, -0.04, 0.17), ball(s * 0.6, 0, -0.1, 0.14), ball(s * 0.78, 0, -0.18, 0.1)), c: K.milk, h: 0.055, lump: 0.02 }], O);
const balloonBird = () => clay([
  { f: U(0.12, egg(0, 0.1, 0, 0.62, 0.68, 0.62), cap(0, -0.5, 0, 0, -0.68, 0, 0.13, 0.05)), c: K.lemon, h: 0.075, lump: 0.01, paint: (x, y, z, c) => (y < -0.16 && z > 0.1 ? hex(K.cream) : c) }, { f: egg(0, -0.72, 0, 0.12, 0.05, 0.12), c: K.honey, h: 0.035 }, { f: tilt(egg(0, 0.05, -0.68, 0.16, 0.05, 0.2), 0.5, 0, 0, 0, 0.05, -0.6), c: K.honey, h: 0.036 },
  { f: cap(0, 0.12, 0.6, 0, 0.09, 0.78, 0.09, 0.03), c: K.coral, h: 0.036 }, { f: both2((s) => ball(s * 0.25, 0.25, 0.545, 0.055)), c: K.ink, h: 0.028 }, { f: both2((s) => egg(s * 0.36, 0.1, 0.5, 0.065, 0.045, 0.04)), c: K.rose, h: 0.026 },
  { f: U(0.005, rope([[0, -0.72, 0], [0.03, -1.1, 0], [0, -1.45, 0]], 0.02), cap(0, -1.3, 0, 0.2, -1.62, 0, 0.018), cap(0, -1.3, 0, -0.2, -1.62, 0, 0.018)), c: K.cocoa, h: 0.022 }, { f: cut(egg(0, -1.68, 0, 0.27, 0.22, 0.27), box(0, -1.42, 0, 0.5, 0.18, 0.5, 0.02), 0.02), c: K.peach, h: 0.045 }, { f: egg(0, -1.55, 0, 0.13, 0.17, 0.13), c: K.wood, h: 0.035 }], O);
const smallWing = (s) => clay([{ f: U(0.05, egg(s * 0.2, 0, 0, 0.22, 0.05, 0.15), egg(s * 0.32, 0, -0.1, 0.16, 0.045, 0.1)), c: K.honey, h: 0.036 }], O);
const jellyBell = (c) => clay([{ f: cut(egg(0, 0, 0, 0.72, 0.66, 0.72), egg(0, -0.42, 0, 0.66, 0.5, 0.66), 0.06), c, h: 0.065, paint: (x, y, z, k) => (Math.hypot(x, z) < 0.5 && y > 0.3 && Math.sin(Math.atan2(z, x) * 6) > 0.35 ? hex(K.milk) : k) }, { f: U(0.03, ...[...Array(8)].map((_, i) => ball(Math.cos((i / 8) * TAU) * 0.62, -0.13, Math.sin((i / 8) * TAU) * 0.62, 0.1))), c: K.milk, h: 0.05 },
  { f: both2((s) => ball(s * 0.2, 0.1, 0.68, 0.045)), c: K.ink, h: 0.026 }, { f: both2((s) => egg(s * 0.32, 0.0, 0.64, 0.05, 0.035, 0.03)), c: K.rose, h: 0.024 }], O);
const jellyLegs = (c) => clay([{ f: U(0.02, ...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * TAU, x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3; return rope([[x, 0, z], [x * 1.2 + 0.08, -0.4, z * 1.1], [x * 0.9 - 0.07, -0.8, z], [x * 1.1 + 0.05, -1.2 - (i % 2) * 0.25, z * 1.2]], 0.06, 0.022); })), c, h: 0.045 }], O);
const turtleBody = () => clay([
  { f: egg(0, 0.1, 0, 2.3, 1.25, 2.8), c: K.moss, h: 0.2, lump: 0.06, lf: 1.2, paint: (x, y, z, c) => (y < 0.42 + Math.sin(x * 2 + z) * 0.06 ? hex('#f7e4c4') : c) }, { f: U(0.3, cap(0, 0, 2.3, 0, 0.75, 3.5, 0.5, 0.42), egg(0, 0.95, 3.75, 0.62, 0.55, 0.72)), c: K.teal, h: 0.13 }, ...eyePair(0.52, 1.1, 4.0, 0.11, 0.4), { f: both2((s) => egg(s * 0.5, 0.88, 4.08, 0.08, 0.09, 0.12)), c: K.rose, h: 0.05 },
  { f: rope([[0.5, 1.0, -0.9], [0.65, 1.9, -1.0], [0.95, 2.7, -1.0]], 0.17, 0.12), c: K.wood, h: 0.1 }, { f: U(0.08, ...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * TAU + 0.3; return tilt(egg(0.95 + Math.cos(a) * 0.6, 2.72, -1 + Math.sin(a) * 0.6, 0.62, 0.1, 0.24), 0, -a, 0, 0.95 + Math.cos(a) * 0.6, 2.72, -1 + Math.sin(a) * 0.6); })), c: K.leaf, h: 0.1 },
  { f: box(-0.55, 1.62, 0.5, 0.5, 0.45, 0.45, 0.07), c: K.milk, h: 0.1 }, { f: gable(-0.55, 1.98, 0.5, 0.75, 2.7, 0.62, 0.07), c: K.lilac, h: 0.1 }, { f: box(-0.55, 1.5, 0.96, 0.15, 0.28, 0.05, 0.04), c: K.wood, h: 0.05 }], { ...O, h: 0.14, ao: 0.6 });
const flipper = (s) => clay([{ f: U(0.1, cap(0, 0, 0, s * 0.9, -0.05, -0.25, 0.26, 0.24), cap(s * 0.9, -0.05, -0.25, s * 1.6, -0.1, -0.75, 0.24, 0.12)), c: K.teal, h: 0.12 }], O);
const boat = () => clay([
  { f: cut(U(0.2, egg(0, 0.35, 0, 0.85, 0.75, 1.9), cap(0, 0.6, 1.3, 0, 0.95, 2.05, 0.3, 0.16)), box(0, 1.25, -0.2, 1.4, 0.42, 1.7, 0.05), 0.08), c: K.coral, h: 0.12, paint: (x, y, z, c) => (y > 0.52 ? hex(K.milk) : c) }, { f: box(0, 1.15, -0.25, 0.48, 0.42, 0.62, 0.1), c: K.lemon, h: 0.09 }, { f: box(0, 1.6, -0.25, 0.6, 0.09, 0.74, 0.07), c: K.sky, h: 0.07 }, { f: both2((s) => ball(s * 0.47, 1.22, -0.1, 0.14)), c: K.water, h: 0.05 }, { f: cyl(0, 1.95, -0.45, 0.16, 0.32, 0.04, 0.19), c: K.berry, h: 0.055 },
  { f: cap(0, 0.8, 1.5, 0, 1.9, 1.5, 0.045), c: K.wood, h: 0.045 }, { f: move(tilt(box(0, 0, 0, 0.03, 0.17, 0.3, 0.03), 0, 0.1, 0), 0, 1.68, 1.15), c: K.mint, h: 0.04 }], { ...O, ao: 0.4 });

// ---- 通りかた。r 眺める所からの距離、up 見上げる角度、v 速さ、size 体の長さ、w 出やすさ[空, 沖]、night 1 は夜だけ、0.5 は夕方から
const KINDS = {
  fish: { r: [17, 26], up: [0.2, 0.52], v: 3.1, size: 5, w: [3, 2] }, gold: { r: [13, 19], up: [0.18, 0.5], v: 1.15, size: 3, w: [2, 1] }, ray: { r: [18, 26], up: [0.24, 0.5], v: 1.7, size: 4, w: [2, 1] }, whale: { r: [25, 32], up: [0.24, 0.4], v: 1.45, size: 13, w: [1, 1] },
  birds: { r: [22, 34], up: [0.2, 0.55], v: 2.7, size: 6, w: [2, 2] }, balloon: { r: [13, 18], up: [0.16, 0.42], v: 0.95, size: 2, w: [2, 1] }, jelly: { r: [17, 24], up: [0.1, 0.24], v: 0.75, size: 5, w: [2, 1], night: 0.5, rise: 0.5 },
  turtle: { r: [42, 50], sea: -0.35, v: 1.05, size: 12, w: [0, 2] }, boat: { r: [44, 58], sea: -0.25, v: 1.35, size: 6, w: [0, 2] },
};
export const SKY_KINDS = Object.keys(KINDS);

export class SkyLife {
  constructor(scene) {
    this.scene = scene; this.r = rng(1 + Math.random() * 1e6); this.live = []; this.bag = []; this.wait = 2; this.where = null; this.o = {};
    const m = (this.mat = clayMat({ scale: 0.75, bump: 0.42, boil: true, glow: 0.12 })), lit = (glow) => clayMat({ scale: 0.75, bump: 0.42, boil: true, glow }), lamp = lit(0.38), shine = lit(0.75);
    const M = (geo, parent, mat = m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); parent.add(o); return o; }, G = (k, s = 1) => { const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.scale.setScalar(s); g.visible = false; scene.add(g); return (this.o[k] = { k, g, on: false }); }, sub = (p, x, y, z, s = 1) => { const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); p.add(g); return g; }, r = rng(17);
    { const o = G('fish', 1.05); o.sets = [-1, 1].map((b) => { const i = new THREE.InstancedMesh(sardine(b), m, 18); i.frustumCulled = false; o.g.add(i); return i; }); o.spots = [...Array(18)].map((_, i) => [Math.sin(i * 2.4) * (0.5 + r() * 1.1), Math.cos(i * 1.7) * (0.4 + r() * 1.1), 3 - i * 0.36 + r() * 0.5, r() * 6, 0.85 + r() * 0.35]); }
    { const o = G('gold', 1.25), a = goldBody(), b = goldTail(); o.all = [[0, 0, 0, 1], [1.2, -0.7, -1.7, 0.72], [-0.7, 0.75, -2.7, 0.55]].map(([x, y, z, s], i) => { const g = sub(o.g, x, y, z, s); M(a, g, lamp); return { g, tail: M(b, g, lamp, 0, 0, -0.42), y, i }; }); }
    { const o = G('ray', 1.5); M(rayBody(), o.g); o.wings = [1, -1].map((s) => M(rayWing(s), o.g, m, s * 0.45, 0, 0)); }
    { const o = G('whale', 1.55); M(whaleBody(), o.g); o.fins = [1, -1].map((s) => M(whaleFin(s), o.g, m, s * 1.25, -0.55, 0.9)); o.tail = M(whaleTail(), o.g, m, 0, 0.35, -4.15); }
    { const o = G('birds', 1.25), a = cloudBird(), w = [cloudWing(1), cloudWing(-1)]; o.all = [[0, 0], [1.7, -1.4], [-1.6, -1.6], [3.3, -2.9], [-3.4, -3.1]].map(([x, z], i) => { const g = sub(o.g, x, 0, z, 1 - i * 0.05); M(a, g); return { g, i, wings: w.map((q, k) => M(q, g, m, k ? -0.2 : 0.2, 0.08, 0)) }; }); }
    { const o = G('balloon', 1.2); M(balloonBird(), o.g); o.wings = [1, -1].map((s) => M(smallWing(s), o.g, m, s * 0.58, 0.12, 0)); }
    { const o = G('jelly', 1.1), B = [K.lilac, K.rose, K.sky].map((c) => [jellyBell(c), jellyLegs(c)]); o.all = [[0, 0, 0, 1], [2.1, -1.5, -0.6, 0.66], [-1.7, -2.3, 0.7, 0.78]].map(([x, y, z, s], i) => { const g = sub(o.g, x, y, z, s); return { g, i, x, y, bell: M(B[i][0], g, shine), legs: M(B[i][1], g, shine, 0, -0.08, 0) }; }); }
    { const o = G('turtle', 1.5); M(turtleBody(), o.g); o.fins = [[1, 1.7, 1.5], [-1, -1.7, 1.5], [1, 1.5, -1.7], [-1, -1.5, -1.7]].map(([s, x, z]) => M(flipper(s), o.g, m, x, 0.1, z)); }
    { const o = G('boat', 1.5); M(boat(), o.g); }
  }
  // 眺めはじめ。view は { eye, az, fov }
  look(where, view, aspect) { this.where = where; this.bag = []; this.wait = 1.6; const f = (view.fov * Math.PI) / 360; this.view = { eye: view.eye, az: view.az, half: Math.atan(Math.tan(f) * aspect) }; for (const o of this.live) this.hide(o); this.live = []; }
  leave() { this.where = null; }
  hide(o) { o.on = false; o.g.visible = false; }
  next(night) {
    const i = this.where === 'far' ? 1 : 0, ok = (k) => !this.o[k].on && night >= (KINDS[k].night || 0);
    if (!this.bag.some(ok)) { this.bag = SKY_KINDS.flatMap((k) => Array(KINDS[k].w[i]).fill(k)); for (let a = this.bag.length - 1; a > 0; a--) { const b = Math.floor(this.r() * (a + 1)); [this.bag[a], this.bag[b]] = [this.bag[b], this.bag[a]]; } }
    const at = this.bag.findIndex((k) => ok(k) && k !== this.last); if (at >= 0) return this.bag.splice(at, 1)[0]; const any = this.bag.findIndex(ok); return any < 0 ? null : this.bag.splice(any, 1)[0];
  }
  send(k, side = this.r() < 0.5 ? -1 : 1) {
    const o = this.o[k], q = KINDS[k], r = this.r, R = q.r[0] + r() * (q.r[1] - q.r[0]), S = q.sea != null, half = this.view.half, edge = half + Math.asin(clamp((q.size * 0.75) / R, 0, 0.9)) + 0.04, far = this.where === 'far' ? 0.55 : 1, rise = q.rise ? 1 : 0;
    Object.assign(o, { on: true, t: 0, said: false, R, S, sea: q.sea, side, rise, up: S ? 0 : (q.up[0] + r() * (q.up[1] - q.up[0])) * far, wob: r() * 6, from: rise ? side * half * (0.15 + r() * 0.5) : -side * edge, to: rise ? side * half * (0.05 + r() * 0.3) : side * edge, view: this.view });
    o.max = rise ? 34 : ((o.to - o.from) * side * R) / q.v; o.seen = rise ? 0.3 : (edge - half * 0.75) / (edge * 2); if (!this.live.includes(o)) this.live.push(o); this.last = k; this.put(o); this.pose(o, 0); o.g.visible = true; return o;
  }
  at(o, t, v) {
    const { eye, az } = o.view, a = az + o.from + (o.to - o.from) * t, up = o.up + (o.rise ? -0.35 + t * 1.15 : Math.sin(t * 7 + o.wob) * 0.018), R = o.R; if (o.S) return v.set(eye.x + Math.sin(a) * R, o.sea, eye.z + Math.cos(a) * R);
    return v.set(eye.x + Math.sin(a) * Math.cos(up) * R, eye.y + Math.sin(up) * R, eye.z + Math.cos(a) * Math.cos(up) * R);
  }
  put(o) { const p = this.at(o, o.t, o.g.position), q = this.at(o, o.t + 0.004, V).sub(p), flat = Math.hypot(q.x, q.z); if (o.rise) o.g.rotation.y = o.view.az + Math.PI + Math.sin(o.t * 9) * 0.5; else o.g.rotation.set((o.S ? 0 : -Math.atan2(q.y, flat) * 0.8) + (o.nod || 0), Math.atan2(q.x, q.z), 0); }
  // 姿勢は 1 秒 12 こま
  pose(o, T) {
    const s = Math.sin, t = T + o.wob;
    if (o.k === 'fish') { o.beat = (o.beat || 0) + 1; o.sets.forEach((m, b) => { m.visible = b === (o.beat >> 1) % 2; }); o.spots.forEach(([x, y, z, p, k], i) => { M4.compose(V.set(x + s(t * 0.7 + p) * 0.35, y + s(t * 0.9 + p * 2) * 0.28, z + s(t * 0.5 + p * 3) * 0.5), Q.setFromEuler(E.set(s(t * 0.9 + p) * 0.12, s(t * 5 + p) * 0.13, 0)), W.setScalar(k)); for (const m of o.sets) m.setMatrixAt(i, M4); }); for (const m of o.sets) m.instanceMatrix.needsUpdate = true; }
    else if (o.k === 'gold') for (const g of o.all) { g.g.position.y = g.y + s(t * 0.9 + g.i * 1.7) * 0.22; g.g.rotation.set(0, s(t * 2.6 + g.i) * 0.14, s(t * 0.8 + g.i) * 0.1); g.tail.rotation.set(0, s(t * 2.6 + g.i - 1) * 0.55, 0); }
    else if (o.k === 'ray') { const f = s(t * 1.6); o.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (0.05 + f * 0.42); }); o.g.children[0].position.y = -f * 0.08; o.g.rotation.z = o.side * 0.55 + s(t * 0.5) * 0.16; } // おなかの顔が見えるように傾ける
    else if (o.k === 'whale') { const f = s(t * 0.75); o.tail.rotation.x = f * 0.38; o.fins.forEach((w, i) => { w.rotation.set(0, 0, (i ? -1 : 1) * (0.05 + s(t * 0.75 - 1) * 0.26)); }); o.nod = f * 0.035; o.g.rotation.z = s(t * 0.32) * 0.07; }
    else if (o.k === 'birds') for (const b of o.all) { const glide = s(t * 0.6 + b.i) > 0.35, f = glide ? 0.18 : s(t * 6.5 + b.i * 0.9) * 0.62; b.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * f; }); b.g.position.y = s(t * 0.8 + b.i * 1.3) * 0.25 - (glide ? 0 : f * 0.09); }
    else if (o.k === 'balloon') { const flap = s(t * 0.9) > 0.55 ? s(t * 16) * 0.7 : -0.35; o.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * flap; }); o.g.rotation.z = s(t * 1.1) * 0.12; o.g.children[0].position.y = s(t * 0.9) * 0.2; for (const w of o.wings) w.position.y = 0.12 + s(t * 0.9) * 0.2; }
    else if (o.k === 'jelly') for (const j of o.all) { const f = s(t * 1.7 + j.i * 1.9), k = 1 + f * 0.13; j.bell.scale.set(k, 1 - f * 0.11, k); j.legs.scale.set(1 / k, 1 + f * 0.12, 1 / k); j.g.position.set(j.x + s(t * 0.5 + j.i) * 0.3, j.y + smooth(-1, 1, -f) * 0.3, j.g.position.z); j.g.rotation.z = s(t * 0.6 + j.i * 2) * 0.13; }
    else if (o.k === 'turtle') { const f = s(t * 1.1); o.fins.forEach((w, i) => { w.rotation.set(0, (i % 2 ? -1 : 1) * f * (i < 2 ? 0.5 : -0.3), (i % 2 ? 1 : -1) * 0.06); }); o.g.position.y = o.sea + s(t * 0.8) * 0.12; o.g.rotation.x = s(t * 0.8 + 1) * 0.02; }
    else if (o.k === 'boat') { o.g.position.y = o.sea + s(t * 1.4) * 0.14; o.g.rotation.x = s(t * 1.4 + 0.8) * 0.045; o.g.rotation.z = s(t * 0.9) * 0.05; }
  }
  // seen(種類) は、画面のなかに入ったとき。smoke(位置) は、船のけむり
  update(dt, tick, time, night, seen, smoke) {
    if (this.where && (this.wait -= dt) <= 0) { this.wait = 6 + this.r() * 9; if (this.live.length < 3) { const k = this.next(night); if (k) this.send(k); } }
    for (let i = this.live.length - 1; i >= 0; i--) { const o = this.live[i]; o.t += dt / o.max; if (o.t >= 1) { this.hide(o); this.live.splice(i, 1); continue; } const y = o.g.position.y, rx = o.g.rotation.x, rz = o.g.rotation.z; this.put(o); if (o.S && !tick) { o.g.position.y = y; o.g.rotation.x = rx; } if (!o.rise) o.g.rotation.z = rz; if (tick) this.pose(o, time); if (!o.said && o.t > o.seen) { o.said = true; seen(o.k); } if (o.k === 'boat' && tick && this.r() < 0.3) smoke(o.g.localToWorld(V.set(0, 2.4, -0.45))); }
  }
}
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), M4 = new THREE.Matrix4();
