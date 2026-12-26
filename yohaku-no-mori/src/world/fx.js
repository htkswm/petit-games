// 透けて光るもの。炎、ほこり、煙、星座、影の猫。
import * as THREE from '../../lib/three.min.js';
import { U, COMMON } from '../gfx/shade.js';
import { V3 } from './kit.js';
import { clamp, lerp, smooth } from '../util.js';

const v = (value) => ({ value }); export const FX = { manual: v(1), tDepth: v(null), uRes: v(new THREE.Vector2(1, 1)) };
// 奥ゆきの絵と見比べて、手前に物があれば描かない
const HIDE = 'uniform float manual; uniform sampler2D tDepth; uniform vec2 uRes; float behind(){ return manual > 0.5 ? step(gl_FragCoord.z - 0.00002, textureLod(tDepth, gl_FragCoord.xy / uRes, 0.0).r) : 1.0; } float haze(float d){ return exp(-uFogD * 0.45 * d); }';
const mat = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, ...o, uniforms: { ...U, ...FX, ...o.uniforms } });

export class Flames {
  constructor(scene, max = 900) {
    this.max = max; this.n = 0; this.items = []; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', this.a); g.setAttribute('b', this.b); g.instanceCount = 0; this.g = g;
    const m = mat({ blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec4 a; attribute vec2 b; varying vec2 q; varying vec2 k; varying float d; uniform vec3 uCam; void main(){ q = position.xy; k = b; vec3 f = vec3(a.x - cameraPosition.x, 0.0, a.z - cameraPosition.z), s = normalize(vec3(-f.z, 0.0, f.x)); float z = a.w * (0.25 + 0.75 * b.y); vec3 p = a.xyz + s * position.x * z * 0.62 + vec3(0.0, (position.y - 0.18) * z * 2.1, 0.0) - normalize(f) * 0.02; d = length(p - cameraPosition); gl_Position = b.y <= 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: `${COMMON} ${HIDE} varying vec2 q; varying vec2 k; varying float d; void main(){ float b = behind(); if (b < 0.5) discard; float t = uTime * 1.6 + k.x * 17.0, y = q.y; float sw = (texture2D(tNoise, vec2(t * 0.11, k.x)).r - 0.5) * 0.9 * y * y + (texture2D(tNoise, vec2(y * 0.12 - t * 0.33, k.x * 1.7)).g - 0.5) * 0.55 * y; float x = q.x + sw; float w = 0.40 * pow(max(sin(3.1416 * pow(clamp(y * 1.02, 0.0, 1.0), 0.52)), 0.0), 0.85) * (1.0 - y * 0.42); float s = abs(x) / max(w, 1e-3); float body = smoothstep(1.0, 0.55, s) * smoothstep(0.0, 0.05, y); float core = smoothstep(0.95, 0.0, s) * smoothstep(0.05, 0.30, y) * smoothstep(1.0, 0.35, y);
        vec3 c = mix(vec3(1.0, 0.34, 0.06), vec3(1.0, 0.74, 0.34), core) * (1.6 + 9.0 * core); c = mix(c, vec3(0.16, 0.30, 0.85) * 0.5, smoothstep(0.24, 0.03, y) * 0.85); float wick = smoothstep(0.09, 0.03, abs(q.x)) * smoothstep(0.27, 0.22, y); c *= 1.0 - wick * 0.8; float g = exp(-dot(vec2(q.x * 1.5, (y - 0.42) * 1.5), vec2(q.x * 1.5, (y - 0.42) * 1.5)) * 5.5) * 0.10 * smoothstep(1.0, 0.6, max(abs(q.x), abs(y * 2.0 - 1.0))); float a = body * 0.85; gl_FragColor = vec4((c * body + vec3(1.0, 0.55, 0.22) * g) * k.y * haze(d), a * k.y); }` });
    this.o = new THREE.Mesh(g, m); this.o.frustumCulled = false; this.o.layers.enable(1); scene.add(this.o);
  }
  // 炎をひとつ足す。lamp の明るさに合わせて大きくなる。delay は遅れ
  add(x, y, z, size, lamp, delay = 0) { const f = { x, y, z, size, lamp, delay, seed: Math.random() * 9, i: this.n++ }; this.items.push(f); this.g.instanceCount = this.n; return f; }
  update() { for (const f of this.items) { const on = f.lamp ? clamp((f.lamp.on - f.delay) * 5) * (f.lamp.gone ? 0 : 1) : f.on ?? 1; this.a.setXYZW(f.i, f.x, f.y, f.z, f.size); this.b.setXY(f.i, f.seed, on * (0.9 + 0.1 * (f.lamp?.fl ?? 1))); } this.a.needsUpdate = this.b.needsUpdate = true; }
}

// 空気の中のほこり。カメラのまわりだけに漂わせ、光の当たった粒だけが見える
export function dust(scene, n) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = mat({ uniforms: { uH: v(800) }, vertexShader: `${COMMON} uniform float uH; varying float k; varying vec3 c; varying float d; void main(){ vec3 B = vec3(13.0, 6.0, 13.0), s = position * B; vec3 dr = vec3(sin(uTime * 0.11 + position.z * 40.0) * 0.4 + uTime * 0.035, sin(uTime * 0.17 + position.x * 40.0) * 0.25 - uTime * 0.012, cos(uTime * 0.13 + position.y * 40.0) * 0.4); vec3 q = mod(s + dr - uCam + B * 0.5, B) - B * 0.5; vec3 w = q + uCam; d = length(q); vec3 L = volAt(tVolF, w); c = L * 0.55 + uFogC * 1.2; k = smoothstep(6.4, 3.5, d) * smoothstep(0.35, 0.9, d) * (0.35 + 0.65 * fract(position.x * 91.0)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); gl_PointSize = clamp((0.006 + 0.012 * fract(position.y * 57.0)) * uH / d, 1.2, 9.0); }`,
    fragmentShader: `${COMMON} ${HIDE} varying float k; varying vec3 c; varying float d; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.1, r) * k * behind(); if (a < 0.004) discard; gl_FragColor = vec4(c * a * 0.9, 0.0); }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); return m;
}

// ふわっと立ちのぼるもの。消した火の煙、湯気、水のしずく、光の粒
export class Puffs {
  constructor(scene, n = 220) { this.n = n; this.i = 0; this.s = Array.from({ length: n }, () => ({ t: 1, l: 1 })); const g = new THREE.BufferGeometry(); this.a = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.b = new THREE.BufferAttribute(new Float32Array(n * 4), 4); this.c = new THREE.BufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('position', this.a); g.setAttribute('b', this.b); g.setAttribute('c', this.c);
    this.m = mat({ uniforms: { uH: v(800) }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `${COMMON} attribute vec4 b, c; uniform float uH; varying vec4 k; varying vec3 col; varying float d; void main(){ k = vec4(b.y, b.z, b.w, c.a); vec4 q = viewMatrix * vec4(position, 1.0); d = -q.z; vec3 L = volAt(tVolF, position) * 0.22 + uFogC * 2.0 + uSunC * 0.03; col = c.a > 0.5 ? c.rgb : c.rgb * L; gl_Position = b.y <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * q; gl_PointSize = clamp(b.x * uH / max(d, 0.1), 1.0, 420.0); }`,
      fragmentShader: `${COMMON} ${HIDE} varying vec4 k; varying vec3 col; varying float d; void main(){ vec2 p = gl_PointCoord - 0.5; float r = length(p) * 2.0, a; if (k.w > 0.5) a = pow(max(1.0 - r, 0.0), 2.2); else { float n = texture2D(tNoise, p * 0.35 + k.y).r; a = smoothstep(1.0, 0.0, r + (n - 0.5) * 1.1) * smoothstep(1.0, 0.75, r); } a *= k.x * behind(); if (a < 0.003) discard; gl_FragColor = vec4(col * a * haze(d), k.w > 0.5 ? 0.0 : a); }` }); const o = new THREE.Points(g, this.m); o.frustumCulled = false; scene.add(o); }
  add(x, y, z, o = {}) { const i = (this.i = (this.i + 1) % this.n); this.s[i] = { x, y, z, vx: 0, vy: 0.2, vz: 0, size: 0.2, grow: 2, a: 0.3, c: [1, 1, 1], glow: 0, l: 3, wob: 0.1, g: 0, seed: Math.random(), ...o, t: 0 }; }
  update(dt, time) { for (let i = 0; i < this.n; i++) { const s = this.s[i]; if (s.t >= 1) { this.b.setY(i, 0); continue; } s.t += dt / s.l; s.vy -= s.g * dt; s.x += (s.vx + Math.sin(time * 1.7 + s.seed * 20) * s.wob) * dt; s.y += s.vy * dt; s.z += (s.vz + Math.cos(time * 1.3 + s.seed * 30) * s.wob) * dt; this.a.setXYZ(i, s.x, s.y, s.z); this.b.setXYZW(i, s.size * (1 + s.grow * s.t), s.a * smooth(0, 0.12, s.t) * smooth(1, 0.35, s.t), s.seed, 0); this.c.setXYZW(i, ...s.c, s.glow); } this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; }
}
