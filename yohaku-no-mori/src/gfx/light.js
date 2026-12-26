// 灯り。どの灯りがどれだけ明るいかを持ち、近い 4 つは影つきでていねいに、残りは「光の溜まり」にまとめて描く。
import * as THREE from '../../lib/three.min.js';
import { U, VOL, SLOTS, depthMat } from './shade.js';
import { BOUND, ground, STAG } from '../land.js';
import { clamp, smooth, damp } from '../util.js';

const MAX = 72, POWER = 7.5;
export class Lights {
  constructor(renderer, size) {
    this.r = renderer; this.size = size; this.list = []; this.black = new THREE.WebGLCubeRenderTarget(4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat }); this.solid = depthMat(false); this.card = depthMat(true);
    // 光の溜まり。高さ 16 段ぶんを 4×4 に並べた 2 枚組の絵(1 枚目は近い 4 つを抜いたもの、2 枚目は全部入り。霧に使う)
    this.rt = new THREE.WebGLRenderTarget(VOL.nx * VOL.cols, VOL.nz * VOL.rows, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    U.tVol.value = this.rt.textures[0]; U.tVolF.value = this.rt.textures[1];
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.pa = new THREE.InstancedBufferAttribute(new Float32Array(MAX * VOL.ny * 4), 4); this.pc = new THREE.InstancedBufferAttribute(new Float32Array(MAX * VOL.ny * 4), 4); this.ps = new THREE.InstancedBufferAttribute(new Float32Array(MAX * VOL.ny), 1); for (const a of [this.pa, this.pc]) a.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX; i++) for (let k = 0; k < VOL.ny; k++) this.ps.setX(i * VOL.ny + k, k); g.setAttribute('a', this.pa); g.setAttribute('c', this.pc); g.setAttribute('s', this.ps); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); this.geo = g;
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
      vertexShader: `in vec4 a, c; in float s; out vec3 q; flat out vec4 A, C; void main(){ vec3 VO = vec3(${VOL.o.toArray().map((x) => x.toFixed(2))}), VS = vec3(${VOL.s.toArray().map((x) => x.toFixed(2))}); float y = VO.y + (s + 0.5) / 16.0 * VS.y; vec2 k = clamp((a.xz + (position.xy * 2.0 - 1.0) * a.w - VO.xz) / VS.xz, 0.0, 1.0); q = vec3(VO.x + k.x * VS.x, y, VO.z + k.y * VS.z); A = a; C = c; vec2 cell = vec2(mod(s, 4.0), floor(s / 4.0)); gl_Position = abs(y - a.y) > a.w || c.r + c.g + c.b <= 0.0 ? vec4(2.0, 2.0, 0.0, 1.0) : vec4((cell + k) * 0.5 - 1.0, 0.0, 1.0); }`,
      fragmentShader: `precision highp float; in vec3 q; flat in vec4 A, C; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; void main(){ vec3 d = q - A.xyz; float d2 = dot(d, d), w = max(1.0 - d2 * d2 / (A.w * A.w * A.w * A.w), 0.0), f = w * w / (d2 + 0.75); o0 = vec4(C.rgb * f * (1.0 - C.a) * 0.42, 1.0); o1 = vec4(C.rgb * f, 1.0); }` });
    this.scene = new THREE.Scene(); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.cam = new THREE.OrthographicCamera();
    this.slots = Array(SLOTS).fill(null); for (let i = 0; i < SLOTS; i++) U[`tC${i}`].value = this.black.texture;
    const nx = VOL.nx, nz = VOL.nz, h = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = ground(BOUND.x0 + (i + 0.5) / nx * VOL.s.x, BOUND.z0 + (j + 0.5) / nz * VOL.s.z); const hh = new Uint16Array(h.length); for (let i = 0; i < h.length; i++) hh[i] = THREE.DataUtils.toHalfFloat(h[i]); const t = new THREE.DataTexture(hh, nx, nz, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.tH.value = t;
  }
  // o: { id, x, y, z, r, i, c, on, cube(影を作るか) }
  add(o) { const l = { on: 0, want: 0, k: 1, seed: Math.random() * 100, fl: 1, cube: null, w: 0, ...o, p: new THREE.Vector3(o.x, o.y, o.z) }; this.list.push(l); return l; }
  // 灯りから見た、まわりの物までの距離を焼きつける
  bake(l, scene) {
    if (!l.cube) l.cube = new THREE.WebGLCubeRenderTarget(this.size, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); const c = new THREE.CubeCamera(0.06, l.r + 1, l.cube); c.position.copy(l.p); const r = this.r, col = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(), auto = r.autoClear;
    r.setClearColor(new THREE.Color(60, 60, 60), 1); r.autoClear = false; c.updateMatrixWorld(true); for (const m of [this.solid, this.card]) m.uniforms.uFrom.value.copy(l.p);
    for (let f = 0; f < 6; f++) { r.setRenderTarget(l.cube, f); r.clear(); } scene.overrideMaterial = this.solid; for (const x of c.children) x.layers.set(2); c.update(r, scene); scene.overrideMaterial = this.card; for (const x of c.children) x.layers.set(3); c.update(r, scene);
    scene.overrideMaterial = null; r.setRenderTarget(null); r.setClearColor(col, a); r.autoClear = auto; l.baked = true;
  }
  // 動いた物のまわりだけ、影を描きなおす。重くならないように、1 こまに 2 面ずつ
  again(list) { this.queue ??= []; for (const l of list) if (l?.cube && !this.queue.some((q) => q[0] === l)) for (let f = 0; f < 6; f++) this.queue.push([l, f]); }
  redraw(scene, n = 2) { const Q = this.queue; if (!Q?.length) return; const r = this.r, col = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(), auto = r.autoClear; r.setClearColor(new THREE.Color(60, 60, 60), 1); r.autoClear = false; while (n-- && Q.length) { const [l, f] = Q.shift(), c = (this.cc ??= new THREE.CubeCamera(0.06, 10, l.cube)); if (!c.done) { c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); c.done = true; } c.position.copy(l.p); c.updateMatrixWorld(true); const v = c.children[f]; v.far = l.r + 1; v.updateProjectionMatrix(); for (const m of [this.solid, this.card]) m.uniforms.uFrom.value.copy(l.p); r.setRenderTarget(l.cube, f); r.clear(); scene.overrideMaterial = this.solid; v.layers.set(2); r.render(scene, v); scene.overrideMaterial = this.card; v.layers.set(3); r.render(scene, v); } scene.overrideMaterial = null; r.setRenderTarget(null); r.setClearColor(col, a); r.autoClear = auto; }
  // 月と朝日の影。森ぜんたいを 1 回だけ焼く
  sun(scene, size) {
    const w = 82, d = U.uSunD.value, cam = new THREE.OrthographicCamera(-w, w, w, -w, 1, 260), rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType }); rt.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); cam.position.set(-2, 4, -15).addScaledVector(d, 130); cam.lookAt(-2, 4, -15); cam.updateMatrixWorld(true); const r = this.r, auto = r.autoClear; r.setRenderTarget(rt); r.autoClear = false; r.clear();
    for (const [m, k] of [[this.solid, 2], [this.card, 3]]) { scene.overrideMaterial = m; cam.layers.set(k); r.render(scene, cam); } scene.overrideMaterial = null; r.setRenderTarget(null); r.autoClear = auto; U.tSun.value = rt.depthTexture; U.uSunM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }
  update(dt, time, cam) {
    const L = this.list; for (const l of L) { l.on = l.on < l.want ? Math.min(l.want, l.on + dt / (l.rise || 2.6)) : Math.max(l.want, l.on - dt / 0.5); const s = l.seed; l.fl = 0.93 + 0.05 * Math.sin(time * 5.1 + s) * Math.sin(time * 3.3 + s * 2) + 0.05 * Math.sin(time * 1.7 + s * 3) + 0.02 * Math.sin(time * 11 + s); l.v = l.i * POWER * smooth(0, 1, l.on) * l.fl * l.k; l.d = l.p.distanceTo(cam); }
    // 近い順に 4 つ。5 番目との差で重みを決めるので、入れかわりは目立たない
    const near = L.filter((l) => l.v > 0.001 && l.baked && l.d < l.r + 16).sort((a, b) => a.d - b.d), lim = near[SLOTS]?.d ?? 1e9; for (const l of L) l.w = 0;
    for (let i = 0; i < SLOTS; i++) { const l = near[i]; if (l) l.w = clamp((lim - l.d) / 2.5) * smooth(l.r + 16, l.r + 10, l.d); }
    const keep = new Set(near.slice(0, SLOTS)), free = []; for (let i = 0; i < SLOTS; i++) { if (this.slots[i] && keep.has(this.slots[i])) keep.delete(this.slots[i]); else { this.slots[i] = null; free.push(i); } } for (const l of keep) this.slots[free.shift()] = l;
    for (let i = 0; i < SLOTS; i++) { const l = this.slots[i]; U[`tC${i}`].value = l ? l.cube.texture : this.black.texture; if (l) { U.uLP.value[i].set(l.p.x, l.p.y, l.p.z, l.r); U.uLC.value[i].set(l.c[0], l.c[1], l.c[2]).multiplyScalar(l.v * l.w); } else U.uLC.value[i].set(0, 0, 0); }
    let n = 0; for (const l of L) { if (l.v <= 0.001 || n >= MAX) continue; for (let k = 0; k < VOL.ny; k++) { const j = n * VOL.ny + k; this.pa.setXYZW(j, l.p.x, l.p.y, l.p.z, l.r); this.pc.setXYZW(j, l.c[0] * l.v, l.c[1] * l.v, l.c[2] * l.v, l.w); } n++; }
    this.geo.instanceCount = n * VOL.ny; this.pa.needsUpdate = this.pc.needsUpdate = true; const r = this.r, col = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); if (n) r.render(this.scene, this.cam); r.setRenderTarget(null); r.setClearColor(col, a);
  }
}
