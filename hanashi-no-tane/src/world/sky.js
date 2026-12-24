// 空・太陽・時間。0 朝 → 0.25 昼 → 0.5 夕方 → 0.75 夜 → 1 朝
import * as THREE from 'three';
import { U } from '../clay/material.js';
import { lerp, smooth, TAU } from '../util.js';

const KEY = [
  { el: 33, az: -62, sun: '#ffdcbc', si: 2.5, hs: '#cfe2f7', hg: '#f7dcc6', hi: 1.5, top: '#93cbf2', hor: '#ffd8cb', soft: '#ffd0b8', lamp: 0, star: 0, ex: 1.0 },
  { el: 50, az: -38, sun: '#fff1da', si: 2.7, hs: '#cbe6f6', hg: '#f3e2c8', hi: 1.55, top: '#86c8ee', hor: '#e9f5ee', soft: '#ffd9bd', lamp: 0, star: 0, ex: 1.0 },
  { el: 21, az: 58, sun: '#ffb587', si: 2.6, hs: '#e3d0f0', hg: '#f8cbb2', hi: 1.75, top: '#ab9fe0', hor: '#ffcbae', soft: '#ff9f86', lamp: 0.8, star: 0, ex: 1.0 },
  { el: 35, az: 24, sun: '#aebcf5', si: 1.15, hs: '#8790d8', hg: '#7d6fa6', hi: 1.4, top: '#38427f', hor: '#8f88c6', soft: '#8f8fe0', lamp: 1, star: 1, ex: 1.05 },
].map((k) => ({ ...k, ...Object.fromEntries(['sun', 'hs', 'hg', 'top', 'hor', 'soft'].map((n) => [n, new THREE.Color(k[n])])) }));

export class Sky {
  constructor(scene, shadow = 2048) {
    this.scene = scene; this.t = 0.12; this.cur = {}; this.lamp = 0; this.dir = new THREE.Vector3();
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sun.castShadow = shadow > 0; const s = this.sun.shadow; s.mapSize.set(shadow || 512, shadow || 512); s.radius = 3.5; s.bias = -0.0004; s.normalBias = 0.05;
    Object.assign(s.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 110 }); scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(this.hemi); scene.fog = new THREE.Fog(0xffffff, 42, 165);
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sd: { value: this.dir }, sc: { value: new THREE.Color() }, star: { value: 0 }, uTime: U.time },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, hor, sd, sc; uniform float star, uTime;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        void main(){ vec3 n = normalize(d); float y = max(n.y, 0.0); vec3 c = mix(hor, top, 1.0 - pow(1.0 - y, 2.6));
          float a = max(dot(n, sd), 0.0); c += sc * (0.16 * pow(a, 6.0) + 0.3 * pow(a, 60.0)) + sc * 1.6 * smoothstep(0.99885, 0.99915, a);
          if (star > 0.01) { vec3 g = n * 34.0, i = floor(g); float r = h(i); vec3 o = vec3(h(i + 1.3), h(i + 2.7), h(i + 4.1)) * 0.6 + 0.2; float s = step(0.91, r) * mix(0.35, 1.0, fract(r * 777.0)) * smoothstep(0.15, 0.06, length(g - i - o)); c += vec3(1.0, 0.95, 0.8) * s * star * (1.0 - smoothstep(0.9975, 0.9988, a)) * smoothstep(0.04, 0.3, n.y) * (0.75 + 0.25 * sin(uTime * 1.5 + r * 900.0)); }
          gl_FragColor = vec4(c, 1.0); }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(190, 32, 20), this.mat); this.dome.renderOrder = -1; this.dome.frustumCulled = false; scene.add(this.dome);
  }
  apply(center, camera, waters) {
    const f = ((this.t % 1) + 1) % 1 * 4, i = Math.floor(f) % 4, k = smooth(0.35, 1, f - Math.floor(f)), a = KEY[i], b = KEY[(i + 1) % 4], n = (p) => lerp(a[p], b[p], k), c = (p, o) => o.copy(a[p]).lerp(b[p], k);
    // 太陽と月が入れかわるときは、いったん光を弱めてから向きを変える
    const jump = Math.abs(a.az - b.az) > 90 || (i >= 2), fade = jump ? Math.abs(k * 2 - 1) : 1, d = jump ? (k < 0.5 ? a : b) : { el: n('el'), az: n('az') };
    const el = (d.el * TAU) / 360, az = (d.az * TAU) / 360; this.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    c('sun', this.sun.color); this.sun.intensity = n('si') * (0.15 + 0.85 * fade); c('hs', this.hemi.color); c('hg', this.hemi.groundColor); this.hemi.intensity = n('hi') + (1 - fade) * 0.35;
    const step = 42 / this.sun.shadow.mapSize.x, tx = Math.round(center.x / step) * step, tz = Math.round(center.z / step) * step; this.sun.target.position.set(tx, center.y, tz); this.sun.position.copy(this.dir).multiplyScalar(55).add(this.sun.target.position);
    const u = this.mat.uniforms; c('top', u.top.value); c('hor', u.hor.value); u.sc.value.copy(this.sun.color).multiplyScalar(fade * (1 - n('star') * 0.45)); u.star.value = n('star');
    this.scene.fog.color.copy(u.hor.value).lerp(u.top.value, 0.06); c('soft', U.soft.value); U.soft.value.multiplyScalar(0.55 + 0.45 * (n('si') / 2.6)); U.rim.value.copy(u.hor.value).multiplyScalar(0.9);
    U.sunDir.value.copy(this.dir).transformDirection(camera.matrixWorldInverse); this.lamp = U.lamp.value = n('lamp'); this.exposure = n('ex'); this.star = n('star');
    this.dome.position.set(camera.position.x, 0, camera.position.z);
    for (const w of waters) { const q = w.material.uniforms; q.uSky.value.copy(u.hor.value).lerp(u.top.value, 0.35); q.uSun.value.copy(this.dir); q.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.5); q.uLight.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity * 0.36).add(q.uSunCol.value.clone().multiplyScalar(0.36)); q.uFog.value.copy(this.scene.fog.color); }
  }
}
