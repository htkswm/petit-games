import * as THREE from 'three';
import { UI } from './ui.js';
import { Audio } from './audio.js';
import { Post } from './post.js';
import { Sky } from './world/sky.js';
import { Garden } from './garden.js';
import { Nav } from './world/nav.js';
import { U } from './clay/material.js';
import { stats } from './clay/sdf.js';
import { Cat, Folk, Flutter } from './actors/folk.js';
import { SkyLife } from './actors/skylife.js';
import { Tune } from './tune.js';
import { Ending, seat, letter } from './ending.js';
import { buildIsland, solids } from './world/scene.js';
import { footY, blocked, height, inland, deckAt, SPA, POND, SPOT, SEEDS, HOMES } from './world/land.js';
import { FLOWERS, FOLK, SAY, SKY, END } from './words.js';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle, rng } from './util.js';

const Q = new URLSearchParams(location.search), manual = Q.get('manual') === '1', debug = Q.get('debug') === '1';
const KEY = 'hanashi-no-tane:save';
const fresh = () => ({ seeds: {}, met: {}, turn: {}, acorn: 0, pats: 0, soak: 0, light: 0, done: 0, vol: { bgm: 0.5, se: 0.7 }, muted: false, time: 'auto', tod: 0.12, quality: 1, pos: null, seen: {}, end: 0 });
let save = fresh(); try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* 保存できない環境でも遊べる */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 同上 */ } };
const idx = Object.fromEntries(FLOWERS.map((f, i) => [f.id, i]));
const quality = Q.has('q') ? +Q.get('q') : save.quality;

const canvas = document.getElementById('c'), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1.5, 230), audio = new Audio(); Object.assign(audio.vol, save.vol); audio.muted = save.muted;
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch { const e = document.createElement('div'); e.id = 'err'; e.textContent = 'このブラウザでは 3D の画面を出せませんでした。新しい Chrome、Edge、Safari などで開いてみてください。'; document.body.append(e); throw new Error('WebGL2 が使えません'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.debug.checkShaderErrors = debug || manual; renderer.info.autoReset = false;
const post = new Post(renderer, [0, 2, 4][quality]), sky = new Sky(scene, [1024, 2048, 2048][quality]); sky.t = save.time === 'auto' ? save.tod : +save.time;

const ui = new UI(document.getElementById('ui'), onUI), cam = { yaw: 0.25, pitch: 0.5, dist: 17, want: 17, look: new THREE.Vector3(0, 1.6, 0), focus: null, mode: 'title', t: 0, view: null, k: 0, vx: 0, vy: 0, zoom: 1 };
const g = { mode: 'load', time: 0, still: 0, tickT: 0, dir: 0, speed: 0, goal: null, act: null, seq: null, pos: new THREE.Vector3(-3.4, 0, 4.7), y: 0, stepD: 0, plantQ: [], fx: [], gaze: null, calm: 0, dip: 0 }, tune = new Tune();
let island, cat, folk, life, end, garden, flutter, puffs, sparks, flies, nav, things = [], ground = null;
const found = () => FLOWERS.filter((f) => save.seeds[f.id]).length, planted = () => FLOWERS.filter((f) => save.seeds[f.id] === 2).length;

// ---- 粒(湯気・きらきら・ほたる)
class Bits {
  constructor(n, add) { this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.d = new Float32Array(n * 4); this.v = [...Array(n)].map(() => ({ life: 0, v: [0, 0, 0] })); const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); b.setAttribute('d', new THREE.BufferAttribute(this.d, 4));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 }, a: { value: add ? 1 : 0.55 }, l: { value: 1 } }, vertexShader: 'attribute vec4 d; varying vec4 k; uniform float h; void main(){ k = d; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; float s = d.w * h * projectionMatrix[1][1] * 0.5 / -p.z; gl_PointSize = max(s, 1.0); k.w = clamp(s * 0.6 - 0.2, 0.0, 1.0); }', fragmentShader: `varying vec4 k; uniform float a, l; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float s = ${add ? 'pow(max(0.0, 1.0 - r), 1.6)' : 'smoothstep(1.0, 0.1, r)'}; s *= k.w; if (s <= 0.0) discard; gl_FragColor = vec4(k.rgb * l, s * a); }`, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.o = new THREE.Points(b, this.m); this.o.frustumCulled = false; this.o.renderOrder = 5; scene.add(this.o); }
  add(x, y, z, c, size, life, v = [0, 0, 0], grav = 0, grow = 0) { const i = (this.i = (this.i + 1) % this.n); this.p.set([x, y, z], i * 3); this.d.set([...c, 0], i * 4); Object.assign(this.v[i], { life, max: life, v: [...v], size, grav, grow }); }
  update(dt) { for (let i = 0; i < this.n; i++) { const q = this.v[i]; if (q.life <= 0) { this.d[i * 4 + 3] = 0; continue; } q.life -= dt; q.v[1] -= q.grav * dt; for (let k = 0; k < 3; k++) this.p[i * 3 + k] += q.v[k] * dt; const t = 1 - q.life / q.max; this.d[i * 4 + 3] = Math.max(0, q.size * (1 + q.grow * t) * smooth(0, 0.15, t) * smooth(1, 0.55, t)); } this.o.geometry.attributes.position.needsUpdate = this.o.geometry.attributes.d.needsUpdate = true; }
}
const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k).toArray(), GLIT = ['#ffe9a8', '#ffd0d8', '#d9f0ff', '#dcffe8'].map((h) => C(h, 1.6));
const twinkle = (x, y, z, n = 16, sp = 2) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, b = Math.random(); sparks.add(x, y, z, GLIT[i % 4], 0.16 + Math.random() * 0.16, 0.7 + Math.random() * 0.7, [Math.cos(a) * sp * b, 1 + Math.random() * sp, Math.sin(a) * sp * b], 3.2); } };

// ---- 種とできごと
function give(id, from) {
  if (save.seeds[id]) return; save.seeds[id] = 1; store(); const i = idx[id], m = garden.seedMesh(i); scene.add(m); m.scale.setScalar(1.7); audio.play('seed'); cat.cheer = 1.9; g.goal = null; ui.count(found(), planted());
  const a = from || new THREE.Vector3(g.pos.x, g.y + 0.6, g.pos.z); g.fx.push({ t: 0, max: 2.1, run: (t) => { const k = smooth(0, 0.3, t); m.position.set(lerp(a.x, g.pos.x, k), lerp(a.y, g.y + 1.95 + Math.sin(t * 3) * 0.05, k) + Math.sin(k * Math.PI) * 0.7, lerp(a.z, g.pos.z, k)); m.rotation.y = t * 4; m.scale.setScalar(1.7 * smooth(2.1, 1.85, t)); if (Math.random() < 0.25) twinkle(m.position.x, m.position.y, m.position.z, 1, 0.6); }, end: () => scene.remove(m) });
  twinkle(a.x, a.y, a.z, 14); ui.toast(SAY.got(FLOWERS[i].name)); hint();
}
function hint() { const f = found(), p = planted(); ui.hint(!save.met.mole ? SAY.start : f > p && f - p >= 1 && p === 0 ? SAY.go : ''); }
const say = (k, lines, done) => { g.goal = null; ui.say(k ? { ...FOLK[k], k } : { name: '', pitch: 1.2 }, lines, done); };
function talkTo(k) {
  const f = FOLK[k], a = folk[k], first = !save.met[k], all = planted() === 15; cam.focus = { obj: a.root, h: 0.75, dist: 9.5 }; g.dir = Math.atan2(a.root.position.x - g.pos.x, a.root.position.z - g.pos.z);
  const end = () => { cam.focus = null; store(); }, gift = (pre = []) => say(k, [...pre, ...f.give], () => { a.joy = 1.5; end(); give(k === 'capy' ? 'spa' : k, a.root.position.clone().add(new THREE.Vector3(0, 1.1, 0))); }), chat = () => { const n = save.turn[k] || 0; save.turn[k] = n + 1; say(k, all && n % 3 === 0 ? f.all : f.lines[n % f.lines.length], end); };
  save.met[k] = 1; const have = save.seeds[k === 'capy' ? 'spa' : k];
  if (have) return chat();
  if (k === 'capy') return save.soak ? gift(first ? f.hello.slice(0, 1) : []) : say(k, first ? f.hello : f.wait, end);
  if (k === 'hog') return save.acorn ? gift(first ? f.hello.slice(0, 2) : []) : say(k, first ? f.hello : f.wait, end);
  if (k === 'sheep') { if (first) return say(k, f.hello, end); save.pats++; audio.play('soft'); a.joy = 0.8; return save.pats >= 3 ? gift() : say(k, [f.soft[save.pats - 1] || f.soft[0]], end); }
  gift(first ? f.hello : []);
}
function plantAll() {
  g.plantQ = FLOWERS.filter((f) => save.seeds[f.id] === 1).map((f) => f.id); if (g.plantQ.length) plantNext();
}
function plantNext() {
  const id = g.plantQ.shift(); if (!id) { cam.focus = null; g.seq = null; hint(); if (planted() === 15 && !save.done) finale(); return; }
  const i = idx[id], s = garden.slots[i], m = garden.seedMesh(i); g.seq = 'plant'; g.goal = null; g.dir = Math.atan2(s.x - g.pos.x, s.z - g.pos.z); scene.add(m); m.scale.setScalar(1.5); const at = new THREE.Vector3(lerp(s.x, g.pos.x, 0.22), s.y + 0.12, lerp(s.z, g.pos.z, 0.22));
  // 花と主役が横にならぶ向きから見る。住民が手前に立つ向きは避ける
  const hides = (y) => Object.values(folk).some((f) => { const dx = f.root.position.x - at.x, dz = f.root.position.z - at.z, t = clamp(dx * Math.sin(y) + dz * Math.cos(y), 0, 8); return Math.hypot(dx - Math.sin(y) * t, dz - Math.cos(y) * t) < 1.7; });
  const yaw = [1.75, -1.75, 1.2, -1.2, 2.3, -2.3].map((v) => g.dir + v).map((y) => [y, Math.abs(wrapAngle(y - cam.y)) + (hides(y) ? 10 : 0)]).sort((p, q) => p[1] - q[1])[0][0]; cam.focus = { pos: at, h: 0, dist: 7.6, pitch: 0.4, slow: 1, yaw }; cat.cheer = 0.5;
  const a = new THREE.Vector3(g.pos.x, g.y + 1, g.pos.z);
  g.fx.push({ t: 0, max: 0.75, run: (t) => { const k = t / 0.75; m.position.set(lerp(a.x, s.x, k), lerp(a.y, s.y, k) + Math.sin(k * Math.PI) * 1.5, lerp(a.z, s.z, k)); m.rotation.x = t * 9; }, end: () => { scene.remove(m); audio.play('plant'); save.seeds[id] = 2; store(); ui.count(found(), planted()); garden.put(i); for (let q = 0; q < 8; q++) puffs.add(s.x, s.y, s.z, C('#d9b49c'), 0.3, 0.6, [Math.random() * 1.6 - 0.8, 0.8, Math.random() * 1.6 - 0.8], 1.5);
    after(0.55, () => { audio.play('bloom'); twinkle(s.x, s.y + 0.8, s.z, 26, 2.4); }); after(1.75, () => { g.seq = null; ui.topic(FLOWERS[i].name, FLOWERS[i].ask, [[g.plantQ.length ? `つぎを植える(あと ${g.plantQ.length})` : 'とじる', () => ui.shut(), true]], plantNext); }); } });
}
function finale() {
  save.done = 1; store(); g.seq = 'finale'; audio.play('party'); cam.focus = { pos: new THREE.Vector3(0, 2.2, 0.6), h: 0, dist: 19, pitch: 0.3, slow: 1, open: 1 }; ui.toast(SAY.done, 6500); cat.cheer = 6; for (const k in folk) folk[k].joy = 6;
  for (let i = 0; i < 26; i++) after(i * 0.23, () => { const a = Math.random() * 6.28, q = 1 + Math.random() * 3; twinkle(Math.cos(a) * q, 1.5 + Math.random() * 3.5, Math.sin(a) * q, 12, 1.8); }); after(6.6, () => { cam.focus = null; g.seq = null; ui.toast(SAY.after, 6500); });
}
const after = (d, f) => g.fx.push({ t: -d, max: 0, run() {}, end: f });
const isNew = (id) => !save.seeds[id];

function makeThings() {
  const S = (id, x, z, dy = 0.45) => { const m = garden.seedMesh(idx[id]); m.scale.setScalar(1.55); const y = footY(x, z) + dy; m.position.set(x, y, z); scene.add(m); const t = { x, z, y, r: 1.5, h: 0.9, label: 'ひろう', auto: 1.05, mesh: m, on: () => isNew(id), act: () => give(id, m.position.clone()) }; things.push(t); return t; };
  for (const id in SEEDS) S(id, ...SEEDS[id], id === 'jetty' ? 0.5 : 0.45);
  for (const [k, r] of [['mole', 2.2], ['owl', 2.4], ['sheep', 2.4], ['frog', 3.3], ['hog', 2.2]]) { const p = folk[k].root.position; things.push({ x: p.x, z: p.z, y: p.y, r, h: 1.75, who: k, get label() { return k === 'sheep' && save.met.sheep && isNew('sheep') ? 'もふる' : 'はなす'; }, on: () => true, act: () => talkTo(k) }); }
  { const p = folk.capy.root.position; things.push({ x: -5.0, z: -25.9, y: SPA.y, r: 1.9, h: 1.7, who: 'capy', get label() { return cat.mode === 'soak' ? 'はなす' : 'お湯につかる'; }, on: () => cat.mode !== 'soak', act: soak }, { x: p.x, z: p.z, y: p.y, r: 3.4, h: 1.7, who: 'capy', label: 'はなす', on: () => cat.mode === 'soak', act: () => talkTo('capy') }); }
  const [tx, tz] = island.shakeTree; things.push({ x: tx, z: tz, y: height(tx, tz), r: 2, h: 2.1, label: 'ゆする', on: () => isNew('tree'), act: () => { audio.play('shake'); cat.cheer = 0.6; for (let i = 0; i < 16; i++) puffs.add(tx + Math.random() * 2 - 1, height(tx, tz) + 3 + Math.random(), tz + Math.random() * 2 - 1, C(i % 2 ? '#c6e09c' : '#a9dcb4'), 0.2, 1.3, [Math.random() - 0.5, -0.3, Math.random() - 0.5], 2.4); g.seq = 'wait'; after(0.75, () => { g.seq = null; ui.toast(SAY.tree); give('tree', new THREE.Vector3(tx, height(tx, tz) + 3, tz)); }); } });
  const poke = (o, id, line, tilt) => things.push({ x: o.position.x, z: o.position.z, y: o.position.y, r: 1.6, h: 1.0, label: id === 'shell' ? 'つんつん' : 'あける', on: () => isNew(id), act: () => { audio.play('poke'); const a = o.rotation.x; g.seq = 'wait'; g.fx.push({ t: 0, max: 0.7, run: (t) => { o.rotation.x = a + Math.sin(t * 26) * tilt * (1 - t / 0.7); }, end: () => { o.rotation.x = a; g.seq = null; ui.toast(line); give(id, o.position.clone()); } }); } });
  poke(island.shell, 'shell', SAY.shell, 0.3); poke(island.bottle, 'bottle', SAY.bottle, 0.2);
  { const [x, z] = SPOT.isle; things.push({ x, z, y: height(x, z), r: 2.5, h: 2.0, label: 'あかりをともす', on: () => isNew('light'), act: () => { save.light = 1; store(); audio.play('lamp'); ui.toast(SAY.light); g.seq = 'wait'; cam.focus = { pos: new THREE.Vector3(x, height(x, z) + 3.2, z), h: 0, dist: 17, slow: 1 }; after(1.8, () => { g.seq = null; cam.focus = null; give('light', new THREE.Vector3(x, height(x, z) + 4, z)); }); } }); }
  { const [x, z] = island.bench; things.push({ x, z, y: height(x, z), r: 1.9, h: 1.7, label: 'すわる', on: () => cat.mode === 'stand', act: sitBench }); }
  for (const k of ['sky', 'far']) { const [x, z] = island.lookout[k].at; things.push({ x, z, y: height(x, z), r: 1.9, h: k === 'sky' ? 0.9 : 1.7, view: true, label: k === 'sky' ? '空をながめる' : '遠くをながめる', on: () => cat.mode === 'stand', act: () => gaze(k) }); }
  { const o = island.acorn; o.visible = !save.acorn; things.push({ x: o.position.x, z: o.position.z, y: o.position.y, r: 1.4, h: 0.95, label: 'ひろう', on: () => !save.acorn, act: () => { save.acorn = 1; store(); o.visible = false; audio.play('seed'); cat.cheer = 1.4; twinkle(o.position.x, o.position.y + 0.4, o.position.z); ui.toast(SAY.acorn); } }); }
  things.push({ x: 0, z: 0, y: height(0, 0), r: 5.3, h: 0, bed: true, get label() { return `たねを植える(${found() - planted()})`; }, on: () => found() > planted(), act: plantAll });
}
function soak() { g.goal = null; audio.play('splash'); g.back = g.pos.clone(); g.pos.set(-5.0, 0, -27.5); cat.mode = 'soak'; g.dir = 0.2; for (let i = 0; i < 18; i++) puffs.add(-5 + Math.random() - 0.5, SPA.y + 0.1, -27.5 + Math.random() - 0.5, C('#eafcf6'), 0.26, 0.7, [Math.random() * 2.4 - 1.2, 2 + Math.random(), Math.random() * 2.4 - 1.2], 7); if (!save.soak) { save.soak = 1; store(); } ui.toast(SAY.soak); }
function sitBench() { g.goal = null; const [x, z] = island.bench; g.back = new THREE.Vector3(x + 0.55, 0, z + 1.0); g.pos.set(x + 0.02, 0, z + 0.04); g.dir = 0.5; cat.mode = 'sit'; g.seat = 0.52; ui.toast(SAY.bench); cam.focus = { obj: cat.root, h: 1.9, dist: 13, pitch: 0.12, yaw: 0.5 + Math.PI + 0.5, slow: 1 };
  if (isNew('star')) after(4.2, () => { if (cat.mode !== 'sit' || !g.seat) return; audio.play('star'); const b = new THREE.Vector3(x + 1.5, height(x + 1.5, z + 1.8) + 0.3, z + 1.8), a = b.clone().add(new THREE.Vector3(-13, 17, 15)), m = garden.seedMesh(idx.star); scene.add(m); g.fx.push({ t: 0, max: 1.15, run: (t) => { m.position.lerpVectors(a, b, (t / 1.15) ** 1.4); m.rotation.z = t * 12; twinkle(m.position.x, m.position.y, m.position.z, 2, 0.5); }, end: () => { scene.remove(m); ui.toast(SAY.star); stand(); give('star', b); } }); }); }
// みはらしの丘で、空か沖をながめる。動くか「おきあがる」まで、ずっと続く
function gaze(k) {
  const P = island.lookout[k], first = !g.gaze; g.goal = null; g.gaze = k; g.calm = 0; g.back = new THREE.Vector3(P.back[0], 0, P.back[1]); g.pos.set(P.x, 0, P.z); g.dir = P.dir; g.seat = P.seat; cat.mode = k === 'sky' ? 'lie' : 'sit';
  cam.focus = null; cam.view = P.view; cam.vx = cam.vy = 0; cam.zoom = 1; life.look(k, P.view, innerWidth / innerHeight); ui.gaze(k, k === 'sky' && planted() === 15); if (first) audio.play('soft'); ui.toast(SAY[k]);
}
// いちど白くして、そのあいだに場面をかえる
function veil(change) { g.dip = 1; g.fx.push({ t: 0, max: 0.45, run: (t) => { g.dip = 1 - smooth(0, 0.45, t) || 1e-3; }, end: () => { change(); g.fx.push({ t: 0, max: 0.8, run: (t) => { g.dip = smooth(0, 0.8, t) || 1e-3; }, end: () => { g.dip = 0; } }); } }); }
// もう片方へ
function swap() { if (!g.gaze || g.seq || g.dip) return; const k = g.gaze === 'sky' ? 'far' : 'sky'; audio.play('soft'); veil(() => { if (g.gaze) { gaze(k); cam.k = 1; cat.sit = k === 'sky' ? 0 : 1; cat.lie = 1 - cat.sit; g.y = footY(g.pos.x, g.pos.z) + g.seat; cat.root.rotation.y = g.dir; } }); }
// 花がぜんぶ咲いたあと、空をながめているときだけ、えらんで見られるエンディング。何度でも見られる
const canEnd = () => g.mode === 'play' && g.gaze === 'sky' && !g.seq && !g.dip && !ui.busy && planted() === 15;
function ending() { if (!canEnd()) return; const P = island.lookout.sky; g.seq = 'ending'; g.calm = 9; ui.gaze('end'); audio.play('soft'); veil(() => {
  for (const k in folk) { const f = folk[k], p = f.root.position, [x, z, ry] = seat(k, P.at, P.view.az, camera.aspect); f.was = [p.x, p.y, p.z, f.home]; p.set(x, footY(x, z), z); f.home = ry; f.root.rotation.y = ry; f.near = 0; f.watch = true; }
  cam.k = 1; cam.vx = cam.vy = 0; cam.zoom = 1; g.calm = 9; life.wait = 1e9; end.start(P.view); audio.ending(); }); }
function quit() { if (g.seq !== 'ending' || g.dip) return; ui.credit(null); audio.scene = 'play'; audio.play('soft'); veil(() => { end.stop(); for (const k in folk) { const f = folk[k], [x, y, z, h] = f.was; f.root.position.set(x, y, z); f.home = f.root.rotation.y = h; f.watch = false; f.joy = 0; } life.wait = 3; g.seq = null; g.calm = 0; ui.gaze('sky', true); }); }
function onEnd(k, v) {
  if (k === 'say') { ui.credit(v && END[v], v === 'thanks'); if (v === 'thanks') { save.end = 1; store(); for (const f in folk) folk[f].joy = 3.4; } } else if (k === 'send') { if (!life.o[v[0]].on) life.send(v[0], 1).up = v[1]; } else if (k === 'spark') { twinkle(v.x, v.y, v.z, 7, 0.9); } else if (k === 'over') quit();
}
// 夜だけ、ときどき流れ星
function meteor() { const { eye, az } = cam.view, a = az + (Math.random() - 0.5) * 1.1, e = (g.gaze === 'sky' ? 0.5 : 0.26) + Math.random() * 0.14, s = Math.random() < 0.5 ? -1 : 1; g.fx.push({ t: 0, max: 0.9, run: (t) => { for (let i = 0; i < 4; i++) { const k = t - i * 0.0042, A = a + k * 0.34 * s, E = e - k * 0.2; sparks.add(eye.x + Math.sin(A) * Math.cos(E) * 80, eye.y + Math.sin(E) * 80, eye.z + Math.cos(A) * Math.cos(E) * 80, GLIT[2], 0.85 * smooth(0, 0.3, t), 0.6, [0, 0, 0]); } } }); }
function stand() { if (cat.mode === 'stand') return; if (g.gaze) { g.gaze = null; cam.view = null; life.leave(); ui.gaze(null); cam.yaw = cam.y = island.lookout.far.view.az + Math.PI; cam.look.set(g.pos.x, g.y + 1, g.pos.z); } if (cat.mode === 'soak') audio.play('splash'); cat.mode = 'stand'; g.seat = 0; if (g.back) { g.pos.copy(g.back); g.back = null; } cam.focus = null; }
// いちばん近い、まだの種のほうへ、においの道を出す
function smell() {
  if (ui.busy || g.seq) return; stand(); const left = things.filter((t) => t.on() && !t.bed && !t.view && (t.mesh || (t.who ? isNew(t.who === 'capy' ? 'spa' : t.who) : true))), has = found() > planted(); audio.play('sniff'); cat.sniff = 0.9; const all = found() === 15 && !has; if (all && save.end) return ui.toast(SAY.smell[2]);
  const list = left.filter((t) => !(t.who === 'hog' && !save.acorn && save.met.hog) && !(t.label === 'すわる' && !isNew('star'))), T = all ? things.find((t) => t.view) : has && found() - planted() >= 3 ? things.find((t) => t.bed) : list.sort((a, b) => Math.hypot(a.x - g.pos.x, a.z - g.pos.z) - Math.hypot(b.x - g.pos.x, b.z - g.pos.z))[0] || things.find((t) => t.bed);
  ui.toast(all ? SAY.petal : SAY.smell[T.bed ? 1 : 0]); const dx = T.x - g.pos.x, dz = T.z - g.pos.z, L = Math.hypot(dx, dz), n = Math.min(26, Math.ceil(L / 0.7)), x0 = g.pos.x, z0 = g.pos.z;
  for (let i = 1; i <= n; i++) after(0.25 + i * 0.07, () => { const d = Math.min(L, i * 0.7), x = x0 + (dx / L) * d - (dz / L) * Math.sin(i * 0.6) * 0.35, z = z0 + (dz / L) * d + (dx / L) * Math.sin(i * 0.6) * 0.35, y = Math.max(0.1, footY(x, z)) + 0.75; for (let q = 0; q < 2; q++) sparks.add(x, y + Math.random() * 0.2, z, GLIT[(i + q) % 4], 0.34, 2.2, [0, 0.12, 0]); });
}

// ---- 画面の文字からの合図
function onUI(k, a, b) {
  if (k === 'start') { if (g.mode !== 'title') return; audio.start(); audio.scene = 'play'; audio.play('open'); g.mode = 'play'; cam.mode = 'play'; ui.mode('play'); hint(); } else if (k === 'act') act(); else if (k === 'smell') smell(); else if (k === 'note' || k === 'menu') { if (!g.seq && !ui.busy) { g.goal = null; ui.open(k, save.seeds); } } else if (k === 'rest') rest(); else if (k === 'swap') act(); else if (k === 'up') { if (g.gaze && !g.seq) stand(); } else if (k === 'ending') ending(); else if (k === 'quit') quit(); else if (k === 'vol') { save.vol[a] = audio.vol[a] = b; audio.muted = save.muted = false; audio.set(); store(); }
  else if (k === 'time') { save.time = a; if (a !== 'auto') g.todGoal = +a; store(); ui.sync(save); } else if (k === 'quality') { if (+a !== save.quality) { save.quality = +a; keepPos(); location.reload(); } } else if (k === 'wipe') { save = { ...fresh(), vol: save.vol, quality: save.quality, muted: save.muted, time: save.time }; store(); location.reload(); } else if (k === 'blip') audio.play('talk', a.pitch); else if (k === 'line') { if (a.k) folk[a.k].talk = 1.1; } else if (k === 'open') audio.play('open'); else if (k === 'close') audio.play('close');
}
const keepPos = () => { if (cat.mode === 'stand') save.pos = [g.pos.x, g.pos.z]; else if (g.gaze) save.pos = [g.back.x, g.back.z]; save.tod = sky.t % 1; store(); };
function rest(on = g.mode !== 'rest') { if (g.gaze) return; if (on ? g.mode !== 'play' || ui.busy || g.seq : g.mode !== 'rest') return; g.goal = null; g.mode = on ? 'rest' : 'play'; ui.mode(g.mode); g.still = 0; if (on && cat.mode === 'stand') { cat.mode = 'sit'; g.seat = 0; g.back = null; cam.focus = null; } else if (!on && cat.mode === 'sit' && !g.seat) cat.mode = 'stand'; cat.shut = false; cam.t = 0; }
function act() {
  if (g.mode === 'rest') return rest(false); if (g.mode === 'title') return onUI('start'); if (g.mode !== 'play') return;
  if (ui.card.classList.contains('on')) return ui.card.querySelector('.main').click(); if (ui.talk.classList.contains('on')) return ui.next(); if (ui.panel || g.seq) return; if (g.gaze) return swap(); if (g.act) { const t = g.act; g.goal = null; t.act(); }
}

// ---- 操作
const keys = new Set(), ptr = new Map(); let hold = null, pinch = null;
const DIR = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const awake = () => { g.still = 0; g.calm = 0; if (g.mode === 'rest') { rest(false); return true; } return false; };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || g.mode === 'load') return; if (DIR[e.code] || ['Space', 'Enter'].includes(e.code)) { if (e.target.tagName !== 'BUTTON' && e.target.tagName !== 'INPUT') e.preventDefault(); }
  if (e.target.tagName === 'INPUT' && e.code !== 'Escape') return; if (e.repeat) return; if (e.code === 'KeyH') { document.body.classList.toggle('nohud'); return; } if (e.code === 'KeyM') { save.muted = audio.muted = !audio.muted; audio.set(); store(); return; }
  if (awake()) return; keys.add(e.code); const c = e.code; if (g.seq === 'ending' && c !== 'KeyT') { if (c === 'Space' || c === 'Escape') quit(); return; }
  if (c === 'KeyE' || (c === 'Enter' && e.target.tagName !== 'BUTTON')) act(); else if (c === 'Space' && e.target.tagName !== 'BUTTON') { if (g.mode === 'title' || ui.busy) act(); else if (!g.seq) { stand(); if (cat.hop()) audio.play('hop'); } } else if (c === 'Escape') { if (ui.panel) ui.close(); else if (ui.card.classList.contains('on')) ui.shut(); else onUI('menu'); } else if (g.mode === 'play') { if (c === 'KeyC') smell(); else if (c === 'KeyG') ending(); else if (c === 'KeyF') rest(); else if (c === 'KeyN') { if (ui.panel) ui.close(); else onUI('note'); } else if (c === 'KeyT') { const L = [0.12, 0.3, 0.5, 0.78], n = L.find((x) => x > (sky.t % 1) + 0.02) ?? L[0]; onUI('time', String(n)); } }
});
// 音は、人が画面にふれるまでブラウザに止められていることがある。最初にふれたときに鳴らす(スマートフォンは、指を離したときに許される)
for (const k of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, () => { if (g.ready) audio.start(); }, true);
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); ptr.clear(); hold = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => { audio.ctx?.resume(); if (awake() || g.mode === 'load') return; try { canvas.setPointerCapture(e.pointerId); } catch { /* 合成した操作では取れない */ } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); if (ptr.size === 2) { hold = null; g.goal = null; const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; } if (e.button === 0 && g.mode === 'play') { if (ui.busy) return act(); if (g.seq || g.gaze) return; hold = { id: e.pointerId, x: e.clientX, y: e.clientY, t: g.time }; aim(e.clientX, e.clientY, true); } });
const turn = (dx, dy) => { cam.vx = clamp(cam.vx + dx, -0.75, 0.75); cam.vy = clamp(cam.vy + dy, -0.3, 0.55); }, zoom = (m) => { cam.zoom = clamp(cam.zoom * m, 0.45, 1.25); };
canvas.addEventListener('pointermove', (e) => { g.calm = 0; const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (ptr.size === 2 && pinch) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; if (g.gaze) { zoom(pinch.d / d); turn((x - pinch.x) * 0.0016, (y - pinch.y) * 0.0016); } else { cam.want = clamp((cam.want * pinch.d) / d, 8, 32); cam.yaw -= (x - pinch.x) * 0.006; cam.pitch = clamp(cam.pitch + (y - pinch.y) * 0.004, 0.16, 1.15); } pinch = { d, x, y }; } else if (g.gaze) turn(dx * 0.0016, dy * 0.0016); else if (p.b === 2 || p.b === 1) { cam.yaw -= dx * 0.005; cam.pitch = clamp(cam.pitch + dy * 0.004, 0.16, 1.15); g.still = 0; } else if (hold?.id === e.pointerId) { hold.x = e.clientX; hold.y = e.clientY; } });
const upP = (e) => { ptr.delete(e.pointerId); if (hold?.id === e.pointerId) { if (g.time - hold.t > 0.35) g.goal = null; hold = null; } if (ptr.size < 2) pinch = null; }; canvas.addEventListener('pointerup', upP); canvas.addEventListener('pointercancel', upP);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (awake()) return; if (g.gaze) return zoom(1 + Math.sign(e.deltaY) * 0.06); cam.want = clamp(cam.want * (1 + Math.sign(e.deltaY) * 0.09), 8, 32); }, { passive: false });
addEventListener('pagehide', () => { if (cat) keepPos(); });
const QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), ray = new THREE.Raycaster(), V2 = new THREE.Vector2(), V = new THREE.Vector3(), W = new THREE.Vector3();
// 画面の点 → 島の上の点
function pick(px, py) { ray.setFromCamera(V2.set((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2), camera); const { origin: o, direction: d } = ray.ray; let last = 0; for (let t = 3; t < 90; t += 0.4) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < Math.max(0, footY(x, z))) { let a = last, b = t; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (o.y + d.y * m < Math.max(0, footY(o.x + d.x * m, o.z + d.z * m))) b = m; else a = m; } return V.copy(d).multiplyScalar(b).add(o); } last = t; } return null; }
function aim(px, py, first) { const p = pick(px, py); if (!p) return; stand(); g.stuck = 0; let T = null; if (first) { let best = 1.5; for (const t of things) if (t.on() && !t.bed) { W.set(t.x, t.y + Math.min(t.h, 1) * 0.6, t.z).project(camera); const d = Math.min(Math.hypot(t.x - p.x, t.z - p.z), Math.hypot((W.x * 0.5 + 0.5) * innerWidth - px, (0.5 - W.y * 0.5) * innerHeight - py) / 46); if (d < best) { best = d; T = t; } } } const gx = T ? T.x : p.x, gz = T ? T.z : p.z; g.goal = { x: gx, z: gz, t: T, path: nav.path(g.pos.x, g.pos.z, gx, gz) }; if (first) { ground = { x: g.goal.x, z: g.goal.z, t: 0 }; audio.play('tick'); } }

// ---- 1 こま進める
let padHeld = {}; function pad() { const p = navigator.getGamepads?.()[0], o = { x: 0, z: 0, b: {} }; for (const q of navigator.getGamepads?.() || []) if (q?.connected) { const d = (v) => (Math.abs(v || 0) < 0.18 ? 0 : v); o.x = d(q.axes[0]); o.z = d(q.axes[1]); if (g.gaze && (d(q.axes[2]) || d(q.axes[3]))) turn(-d(q.axes[2]) * 0.014, -d(q.axes[3]) * 0.014); if (d(q.axes[2])) cam.yaw -= q.axes[2] * 0.035; if (d(q.axes[3])) cam.pitch = clamp(cam.pitch + q.axes[3] * 0.02, 0.16, 1.15); if (q.buttons[14]?.pressed) o.x = -1; if (q.buttons[15]?.pressed) o.x = 1; if (q.buttons[12]?.pressed) o.z = -1; if (q.buttons[13]?.pressed) o.z = 1; const hit = (i) => { const n = q.buttons[i]?.pressed, r = n && !padHeld[i]; padHeld[i] = n; return r; }; const [A, B, X, Y, st] = [hit(0), hit(1), hit(2), hit(3), hit(9)]; if ((A || B || X || Y || st || o.x || o.z) && awake()) break; if (g.seq === 'ending') { if (B || st) quit(); o.x = o.z = 0; break; } if (A) act(); if (B) { if (ui.panel) ui.close(); else if (!ui.busy && g.mode === 'play' && !g.seq) { stand(); if (cat.hop()) audio.play('hop'); } } if (X) { if (canEnd()) ending(); else smell(); } if (Y) onUI('note'); if (st) { if (ui.panel) ui.close(); else onUI('menu'); } break; } void p; return o; }
function walk(dt, P) {
  let mx = P.x, mz = P.z; for (const k of keys) if (DIR[k]) { mx += DIR[k][0]; mz += DIR[k][1]; } const free = g.mode === 'play' && !ui.busy && !g.seq; let want = 0;
  if (free && hold && g.time - hold.t > 0.22 && Math.floor(g.time * 12) !== Math.floor((g.time - dt) * 12)) aim(hold.x, hold.y, false);
  if (free && (mx || mz)) { stand(); g.goal = null; const l = Math.hypot(mx, mz), c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); mx /= l; mz /= l; g.dir = dampAngle(g.dir, Math.atan2(mx * c + mz * s, -mx * s + mz * c), 11, dt); want = Math.min(1, l) * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 6.4 : 4.5); }
  else if (free && g.goal) {
    const G = g.goal, t = G.t; while (G.path.length > 1 && (Math.hypot(G.path[0][0] - g.pos.x, G.path[0][1] - g.pos.z) < 0.3 || nav.clear(g.pos.x, g.pos.z, ...G.path[1]))) G.path.shift();
    const dx = G.path[0][0] - g.pos.x, dz = G.path[0][1] - g.pos.z, d = Math.hypot(dx, dz), left = G.path.length > 1 ? 9 : d, D = t ? Math.hypot(t.x - g.pos.x, t.z - g.pos.z) : 9;
    if ((t && t.on() && D < Math.max(0.95, t.r * 0.72)) || left < 0.14) { g.goal = null; if (t && t.on() && D < t.r) { g.dir = Math.atan2(t.x - g.pos.x, t.z - g.pos.z); t.act(); } } else { g.dir = dampAngle(g.dir, Math.atan2(dx, dz), 13, dt); want = Math.min(left > 6 ? 5.8 : 4.6, left * 5 + 0.8); }
  }
  g.speed = damp(g.speed, want, want > g.speed ? 9 : 13, dt); if (cat.mode !== 'stand') { g.speed = 0; return; }
  const x0 = g.pos.x, z0 = g.pos.z; let x = x0 + Math.sin(g.dir) * g.speed * dt, z = z0 + Math.cos(g.dir) * g.speed * dt;
  for (let k = 0; k < 2; k++) for (const s of solids) { const dx = x - s[0], dz = z - s[1], m = s[2] + 0.3, d2 = dx * dx + dz * dz; if (d2 < m * m && d2 > 1e-6) { const d = Math.sqrt(d2); x = s[0] + (dx / d) * m; z = s[1] + (dz / d) * m; } }
  if (Math.hypot(x, z) < 4 && Math.hypot(x, z) > 0.01) { const d = Math.hypot(x, z); x *= 4 / d; z *= 4 / d; }
  if (blocked(x, z)) { if (!blocked(x, z0)) z = z0; else if (!blocked(x0, z)) x = x0; else { x = x0; z = z0; } }
  const went = Math.hypot(x - x0, z - z0); g.pos.x = x; g.pos.z = z;
  // 道がふさがって進めないときは、あきらめて止まる
  if (g.goal && want > 1 && went < g.speed * dt * 0.3) { if ((g.stuck = (g.stuck || 0) + dt) > 0.8) { g.goal = null; g.stuck = 0; } } else g.stuck = 0;
  if (cat.air <= 0 && went > 1e-5) { g.stepD += went; if (g.stepD > 0.88) { g.stepD = 0; audio.play(deckAt(x, z) ? 'wood' : 'step'); if (!deckAt(x, z)) puffs.add(x, g.y + 0.08, z, C('#fff3e0', 0.9), 0.24, 0.5, [0, 0.35, 0], 0, 0.8); } }
}
function advance(dt) {
  g.time += dt; U.time.value = g.time; const P = g.mode === 'load' ? { x: 0, z: 0 } : pad(); if (P.x || P.z || keys.size || hold || g.goal) g.still = 0; else if (g.mode === 'play' && !ui.busy && !g.seq) g.still += dt; if (g.still > 60 && g.mode === 'play' && cat.mode === 'stand') rest(true);
  const was = cat.air; walk(dt, P); if (was > 0 && cat.air <= 0) audio.play('land');
  for (let i = g.fx.length - 1; i >= 0; i--) { const f = g.fx[i]; f.t += dt; if (f.t >= f.max) { g.fx.splice(i, 1); if (f.max > 0) f.run(f.max); f.end?.(); } else if (f.t > 0) f.run(f.t); }
  g.tickT += dt; const tick = g.tickT >= 1 / 12; if (tick) { g.tickT %= 1 / 12; g.tickN = (g.tickN || 0) + 1; if (g.tickN % 3 === 0) U.boil.value.set((g.tickN % 4) * 0.021, ((g.tickN * 7) % 5) * 0.017); }
  const soakY = SPA.y - 0.42 + Math.sin(g.time * 0.9) * 0.02, fy = footY(g.pos.x, g.pos.z), ty = cat.mode === 'soak' ? soakY : fy + (g.seat || 0); g.y = damp(g.y, ty, 16, dt); cat.root.position.set(g.pos.x, g.y, g.pos.z); cat.root.rotation.y = dampAngle(cat.root.rotation.y, g.dir, 14, dt); cat.shut = (g.mode === 'rest' && cam.t > 14) || (cat.mode === 'soak' && Math.sin(g.time * 0.35) > 0.2); const before = cat.air; cat.update(dt, g.speed, tick); if (before > 0 && cat.air === 0) audio.play('land');
  const L0 = sky.lamp; for (const k in folk) folk[k].update(dt, tick, g.pos); garden.update(dt, g.time); flutter.update(dt, footY, sky.star || 0); for (const s of island.spin) s.rotation.z -= dt * 0.55; for (const c of island.clouds) c.rotation.y += dt * 0.0022;
  if (tick) island.flags.forEach((f, i) => { const t = g.time + i * 0.7; f.rotation.set(-0.16 + Math.sin(t * 1.3) * 0.1, 1.35 + Math.sin(t * 0.55) * 0.3 + Math.sin(t * 2.1) * 0.12, Math.sin(t * 1.7) * 0.12); });
  life.update(dt, tick, g.time, L0, (k) => { audio.play({ whale: 'whale', birds: 'chirp' }[k] || 'float'); if (!save.seen[k] && g.seq !== 'ending') { save.seen[k] = 1; store(); ui.toast(SKY[k], 4600); } }, (p) => puffs.add(p.x, p.y, p.z, C('#ffffff', 0.95), 0.9, 3.4, [0.1, 0.55, 0.1], 0, 1.6)); end.update(dt, g.time, camera, L0); g.calm += dt; if (g.gaze && sky.star > 0.7 && Math.random() < dt / 13) meteor();
  // 時間
  if (g.todGoal != null) { let d = ((g.todGoal - sky.t) % 1 + 1) % 1; if (d < 0.004) { sky.t = g.todGoal; g.todGoal = null; } else sky.t += Math.min(d, dt * 0.11); } else if (save.time === 'auto' && g.mode !== 'title') sky.t += dt / 780;
  const L = sky.lamp; island.beaconMat.userData.glow.value = damp(island.beaconMat.userData.glow.value, save.light ? 2.6 : 0.05, 3, dt);
  if (Math.random() < dt * 3.2) puffs.add(SPA.x + (Math.random() - 0.5) * 4.6, SPA.y + 0.15, SPA.z + (Math.random() - 0.5) * 4.6, C('#f4fbff', 0.86), 1.15, 3.2, [0.12, 0.42, 0.05], 0, 0.9); if (Math.random() < dt * 2.2) puffs.add(...island.spout, C('#ffffff', 0.95), 0.5, 2.6, [0.16, 0.62, 0.05], 0, 1.8); if (L > 0.5 && Math.random() < dt * 7 * L) { const a = Math.random() * 6.28, q = 2 + Math.random() * 11, x = g.pos.x + Math.cos(a) * q, z = g.pos.z + Math.sin(a) * q; if (inland(x, z) > 3) flies.add(x, footY(x, z) + 0.4 + Math.random() * 1.3, z, C('#fff0a0', 2.2), 0.24, 3.6, [Math.random() * 0.5 - 0.25, 0.12, Math.random() * 0.5 - 0.25]); }
  puffs.m.uniforms.l.value = lerp(1.05, 0.55, sky.star || 0); puffs.update(dt); sparks.update(dt); flies.update(dt);
  for (const t of things) if (t.mesh) { const on = t.on(); t.mesh.visible = on; if (on) { t.mesh.position.y = t.y + 0.1 + Math.sin(g.time * 2 + t.x) * 0.08; t.mesh.rotation.y = g.time * 1.2; if (Math.random() < dt * 1.6) twinkle(t.x, t.mesh.position.y + 0.1, t.z, 1, 0.5); if (g.mode === 'play' && !ui.busy && !g.seq && cat.mode === 'stand' && Math.hypot(t.x - g.pos.x, t.z - g.pos.z) < t.auto) t.act(); } }
  // いま、できること
  g.act = null; if (g.mode === 'play' && !ui.busy && !g.seq && !g.gaze) { let best = 1e9; for (const t of things) { if (!t.on()) continue; const d = Math.hypot(t.x - g.pos.x, t.z - g.pos.z); if (d > t.r) continue; const s = d + (t.bed ? 6 : 0); if (s < best) { best = s; g.act = t; } } }
  if (g.mode === 'play' && save.time === 'auto') audio.night = L; ui.sound(g.mode === 'title' && !!audio.ctx && !audio.on && !audio.muted && audio.vol.bgm > 0); ui.update(dt); document.body.classList.toggle('busy', !!(ui.busy || g.seq === 'plant')); document.body.classList.toggle('calm', !!g.gaze && g.calm > 4 && !ui.busy); audio.update();
  // カメラ
  cam.k = damp(cam.k, cam.view ? 1 : 0, 1.5, dt); if (!cam.view && cam.k < 0.002) cam.k = 0; if (cam.view) cam.last = cam.view; if (g.gaze && (keys.has('KeyQ') || keys.has('KeyR'))) turn(dt * 0.5 * (keys.has('KeyQ') ? 1 : -1), 0);
  cam.t += dt; const F = cam.focus, title = g.mode === 'title' || g.mode === 'load', idle = g.mode === 'rest'; if (idle) cam.yaw += dt * 0.045; else if (title) cam.yaw = 0.42 + Math.sin(g.time * 0.07) * 0.22; if (!idle && !title && !F && g.speed > 1 && !P.x && !P.z && !g.goal) cam.yaw += wrapAngle(g.dir + Math.PI - cam.yaw) * 0.0; if (keys.has('KeyQ')) cam.yaw -= dt * 1.5; if (keys.has('KeyR')) cam.yaw += dt * 1.5;
  if (title) W.set(-1.6, 2.2, -0.6); else if (F) (F.obj ? W.copy(F.obj.position) : W.copy(F.pos)).add(V.set(0, F.h, 0)); else W.set(g.pos.x + Math.sin(g.dir) * g.speed * 0.22, g.y + 1.0, g.pos.z + Math.cos(g.dir) * g.speed * 0.22); if (F?.obj && F.obj !== cat.root) W.lerp(V.set(g.pos.x, g.y + 0.85, g.pos.z), 0.42);
  const k = F ? (F.slow ? 2.4 : 4) : 5.5, tall = innerHeight > innerWidth ? 1.3 : 1; cam.look.lerp(W, title && cam.t < 0.1 ? 1 : 1 - Math.exp(-k * dt)); cam.dist = damp(cam.dist, (title ? 23 : F ? F.dist : idle ? 14 + Math.sin(cam.t * 0.06) * 3 : cam.want) * tall, F || idle ? 2.2 : 5, dt); cam.p = damp(cam.p ?? 0.3, title ? 0.3 : F?.pitch ?? (idle ? 0.3 : F ? Math.min(cam.pitch, 0.42) : cam.pitch), F?.slow ? 2 : 6, dt); cam.y = F?.yaw != null ? dampAngle(cam.y ?? cam.yaw, F.yaw, 1.6, dt) : dampAngle(cam.y ?? cam.yaw, cam.yaw, 12, dt);
}
function place() { const c = Math.cos(cam.p), p = camera.position.set(cam.look.x + Math.sin(cam.y) * c * cam.dist, cam.look.y + Math.sin(cam.p) * cam.dist, cam.look.z + Math.cos(cam.y) * c * cam.dist); p.y = Math.max(p.y, height(p.x, p.z) + 0.9, 0.8); camera.lookAt(cam.look); let fov = 30; cam.sharp = p.distanceTo(cam.look); cam.power = 1.25;
  // ながめる場面。いつものカメラから、なめらかに乗りかえる
  if (cam.k > 0) { const v = cam.last, k = smooth(0, 0.97, cam.k), t = g.time, n = smooth(1.1, 0.55, camera.aspect), az = v.az + Math.sin(t * 0.05) * 0.06 + cam.vx, el = v.el - 0.08 * n + Math.sin(t * 0.037 + 1) * 0.018 + cam.vy; // n: 縦長の画面。ねこが切れないように、左へ寄って少し下がる
    QA.copy(camera.quaternion); camera.lookAt(V.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).add(p)); QB.copy(camera.quaternion); camera.quaternion.slerpQuaternions(QA, QB, k); p.lerp(V.set(v.eye.x + (Math.cos(v.az) * v.left - Math.sin(v.az)) * n, v.eye.y, v.eye.z - (Math.sin(v.az) * v.left + Math.cos(v.az)) * n), k); fov = lerp(30, v.fov * cam.zoom, k); cam.sharp = lerp(cam.sharp, v.focus, k); cam.power = lerp(1.25, v.power, k); }
  if (Math.abs(fov - camera.fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); }
function draw() {
  place(); sky.apply(cam.look, camera, island.waters); if (g.mode === 'title' || cam.focus?.open || cam.k > 0.3) U.focus.value.copy(camera.position).y -= 1; /* 景色を見せる場面では、何も透かさない */ else if (cam.focus?.pos) U.focus.value.copy(cam.focus.pos); else U.focus.value.set(g.pos.x, g.y + 0.75, g.pos.z);
  if (sky.lamp > 0.02) { const n = island.lamps.map((l) => [l, l.distanceToSquared(cam.look)]).sort((a, b) => a[1] - b[1]), far = n[4][1]; U.lamps.value.forEach((v, i) => v.set(n[i][0].x, n[i][0].y, n[i][0].z, 2.6 * sky.lamp * smooth(1, 0.72, n[i][1] / far))); }
  const a = g.act; if (a && !ui.busy) { W.set(a.bed ? g.pos.x : a.x, (a.bed ? g.y + 1.75 : a.y + a.h) + 0.25, a.bed ? g.pos.z : a.z).project(camera); ui.ask(a.label, clamp((W.x * 0.5 + 0.5) * innerWidth, 90, innerWidth - 90), clamp((0.5 - W.y * 0.5) * innerHeight, 90, innerHeight - 60)); } else ui.ask(null);
  renderer.info.reset(); post.pre.uniforms.power.value = cam.power; if (g.ready) post.out.uniforms.fade.value = g.dip || 1; post.render(scene, camera, cam.sharp, sky.exposure);
}
const resize = () => { const pr = Math.min(devicePixelRatio || 1, [1, 1.25, 1.6][quality]) * tune.scale, w = Math.max(2, Math.round(innerWidth * pr)), h = Math.max(2, Math.round(innerHeight * pr)); renderer.setPixelRatio(1); renderer.setSize(w, h, false); post.size(w, h); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); document.body.style.setProperty('--fs', `${(letter(camera.aspect) * innerHeight).toFixed(1)}px`); for (const b of [puffs, sparks, flies]) if (b) b.m.uniforms.h.value = h; };
addEventListener('resize', resize);

async function boot() {
  await new Promise((r) => setTimeout(r, 30)); island = await buildIsland(scene, quality, (p) => ui.progress(p * 0.86)); solids.push([SPA.x, SPA.z, SPA.r - 0.15]); garden = new Garden(scene); cat = new Cat(scene); await new Promise((r) => setTimeout(r, 0)); ui.progress(0.93);
  const F = (k, y, s = 1) => { const [x, z, ry] = HOMES[k]; y ??= height(x, z); const f = new Folk(scene, k, x, y, z, ry, s); if (k !== 'capy') solids.push([x, z, 0.45]); return f; };
  folk = { mole: F('mole'), owl: F('owl', null, 1.05), sheep: F('sheep', null, 1.15), frog: F('frog', POND.y + 0.08), capy: F('capy', SPA.y - 0.42, 1.1), hog: F('hog') };
  flutter = new Flutter(scene, ['#fbe08d', '#f5b3bf', '#a9d2ee', '#c9b8ea', '#fffaf0']); flutter.set([[0, 3], [-3, -2], [18, -15], [-14, 14], [7, 24]]); puffs = new Bits(220, false); sparks = new Bits(420, true); flies = new Bits(60, true); life = new SkyLife(scene); end = new Ending(scene, onEnd);
  nav = new Nav(blocked, solids); makeThings(); FLOWERS.forEach((f, i) => { if (save.seeds[f.id] === 2) garden.put(i, true); }); garden.grow = garden.count / 15; ui.count(found(), planted()); ui.sync(save); if (save.pos && !blocked(...save.pos)) g.pos.set(save.pos[0], 0, save.pos[1]); g.y = footY(g.pos.x, g.pos.z);
  resize(); cam.t = 0; cam.look.set(-1.6, 2.2, -0.6); cam.dist = 23; cam.yaw = cam.y = 0.42; cam.p = 0.3; g.dir = 0.4; cat.root.rotation.y = 0.4; ui.progress(1); g.mode = 'title'; for (let i = 0; i < 30; i++) advance(1 / 30);
  // 空の生きものを、読みこみ画面のうちに一度だけ描いておく(はじめて現れたときに引っかからないように)
  for (const k in life.o) { life.o[k].g.visible = true; life.o[k].g.position.copy(cam.look); } end.petals.visible = true; draw(); end.petals.visible = false; for (const k in life.o) life.hide(life.o[k]); renderer.info.reset(); ui.mode('title'); post.out.uniforms.fade.value = 1; g.ready = true; audio.start(); // タイトルの曲。止められたら、最初にふれたときに鳴りだす
}
let last = 0; function frame(t) {
  requestAnimationFrame(frame); if (!g.ready) return; const raw = (t - last) / 1000 || 0, dt = Math.min(0.05, raw); last = t; if (dt <= 0) return; advance(dt); draw();
  // 重いときは、絵の細かさを自動で下げる。裏に回っているときの遅さは数えない
  if (raw < 0.2) { if (tune.push(raw)) resize(); g.fps = tune.time ? 1 / tune.time : 0; }
  if (debug) { let e = document.getElementById('dbg'); if (!e) { e = document.createElement('pre'); e.id = 'dbg'; e.style.cssText = 'position:fixed;right:8px;top:8px;margin:0;padding:6px 10px;background:#0008;color:#fff;font:12px/1.5 monospace;z-index:9'; document.body.append(e); } e.textContent = `${(g.fps || 0).toFixed(0)} fps  x${tune.scale.toFixed(2)}\n${renderer.info.render.calls} draws ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris\n${g.pos.x.toFixed(1)}, ${g.pos.z.toFixed(1)}  t ${(sky.t % 1).toFixed(2)}`; }
}
// 検査用の口
window.__tane = { g, audio, post, scene, camera, cam, get nav() { return nav; }, ui, things, stats, sky, renderer, get cat() { return cat; }, get folk() { return folk; }, get save() { return save; }, get garden() { return garden; }, step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) advance(dt); }, draw, act, smell, rest, gaze, swap, stand, meteor, ending, quit, tune, get end() { return end; }, island: () => island, get life() { return life; }, resize, give, blocked, solids };
boot().catch((e) => { console.error(e); ui.load.querySelector('span').textContent = 'うまくこねられませんでした。読みこみ直してみてください。'; }); if (!manual) requestAnimationFrame(frame);
