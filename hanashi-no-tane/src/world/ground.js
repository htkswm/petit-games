// 地面・草・水。色は 1 枚の絵に焼いて、地面と草で同じものを見る。
import * as THREE from 'three';
import { clayMat, U, LAMPS } from '../clay/material.js';
import { height, groundColor, grassy, footprint, feet, POND, SPA, SEA, inland } from './land.js';
import { rng, clamp, noise2 } from '../util.js';

const HALF = 62;
const toS = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255;

export function bakeGround(S = 640) {
  const px = new Uint8Array(S * S * 4), dark = [0.62, 0.45, 0.55];
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = ((i + 0.5) / S) * 2 * HALF - HALF, z = ((j + 0.5) / S) * 2 * HALF - HALF, o = (j * S + i) * 4;
    if (inland(x, z) < -3) { px[o] = 226; px[o + 1] = 208; px[o + 2] = 178; px[o + 3] = 255; continue; }
    const c = groundColor(x, z);
    for (let k = 0; k < 3; k++) px[o + k] = toS(clamp(c[k]));
    px[o + 3] = 255;
  }
  // 物の足もとを、ほんのり紫がかった影にする
  for (const [fx, fz, r, s] of feet) {
    const R = (r * 1.7 * S) / (2 * HALF), cx = ((fx + HALF) / (2 * HALF)) * S, cy = ((fz + HALF) / (2 * HALF)) * S;
    for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(S - 1, cy + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(S - 1, cx + R); i++) {
      const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / R; if (d >= 1) continue;
      const w = s * (1 - d * d) ** 1.5 * 0.55, o = (j * S + i) * 4;
      for (let k = 0; k < 3; k++) px[o + k] *= 1 - w * (1 - dark[k] * 0.75);
    }
  }
  const t = new THREE.DataTexture(px, S, S, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return { tex: t, at: (x, z) => { const o = (clamp(Math.floor(((z + HALF) / (2 * HALF)) * S), 0, S - 1) * S + clamp(Math.floor(((x + HALF) / (2 * HALF)) * S), 0, S - 1)) * 4; return [px[o] / 255, px[o + 1] / 255, px[o + 2] / 255]; } };
}

export function makeLand(map) {
  const n = 208, P = [], N = [], C = [], T = [], I = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = (i / n) * 2 * HALF - HALF, z = (j / n) * 2 * HALF - HALF, h = height(x, z), e = 0.25;
    const a = height(x - e, z) - height(x + e, z), b = height(x, z - e) - height(x, z + e), l = Math.hypot(a, 2 * e, b);
    P.push(x, h, z); N.push(a / l, (2 * e) / l, b / l); C.push(1, 1, 1, 1); T.push(i / n, j / n);
    if (i < n && j < n && inland(x, z) > -14) { const k = j * (n + 1) + i; I.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  const m = clayMat({ scale: 0.16, bump: 0.42, rough: 0.8 }); m.map = map;
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; return mesh;
}

// ずんぐりした短い草。毛足の長いフェルトのように見せる
export function makeGrass(ground, amount = 1) {
  const r = rng(77), blades = 6, P = [], Y = [], I = [], N = [];
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.28, d = 0.03 + r() * 0.15, ox = Math.cos(a) * d, oz = Math.sin(a) * d, t = r() * 3.14, w = 0.034 + r() * 0.016, H = 0.17 + r() * 0.15, lx = Math.cos(a) * 0.09 * r(), lz = Math.sin(a) * 0.09 * r(), k = P.length / 3;
    const cx = Math.cos(t) * w, cz = Math.sin(t) * w;
    P.push(ox - cx, -0.04, oz - cz, ox + cx, -0.04, oz + cz, ox - cx * 0.95 + lx * 0.5, H * 0.62, oz - cz * 0.95 + lz * 0.5, ox + cx * 0.95 + lx * 0.5, H * 0.62, oz + cz * 0.95 + lz * 0.5, ox + lx, H, oz + lz);
    for (let q = 0; q < 5; q++) N.push(0, 1, 0); Y.push(0, 0, 0.62, 0.62, 1);
    I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
  }
  const base = new THREE.BufferGeometry();
  base.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); base.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); base.setAttribute('tip', new THREE.Float32BufferAttribute(Y, 1)); base.setIndex(I);
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: U.time, uFocus: U.focus, uSunDir: U.sunDir, uSoft: U.soft, uLamp: U.lamp, uLamps: U.lamps });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tip; varying float vTip; varying vec3 vGl; uniform float uTime, uLamp; uniform vec3 uFocus;' + LAMPS)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `vec3 transformed = position; vTip = tip; vec3 ip = instanceMatrix[3].xyz;
        float wv = sin(uTime * 1.3 + ip.x * 0.35 + ip.z * 0.22) * 0.5 + sin(uTime * 2.1 + ip.x * 0.9) * 0.25;
        transformed.xz += vec2(0.07, 0.04) * wv * tip * tip;
        vec2 aw = ip.xz - uFocus.xz; float ad = length(aw); transformed.xz += (aw / max(ad, 0.05)) * tip * 0.26 * smoothstep(1.2, 0.3, ad); transformed.y *= 1.0 - 0.72 * smoothstep(1.05, 0.35, ad);
        vGl = uLamp > 0.02 ? lampGlow(ip, vec3(0.0, 1.0, 0.0)) : vec3(0.0);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTip; varying vec3 vGl; uniform vec3 uSunDir, uSoft;')
      .replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.72, 1.17, vTip);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += diffuseColor.rgb * uSoft * smoothstep(-0.55, 0.75, dot(normal, uSunDir)) * 0.32 + diffuseColor.rgb * vGl;');
  };
  const cells = new Map(), CELL = 14, want = Math.round(34000 * amount), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3();
  for (let i = 0, tries = 0; i < want && tries < want * 3; tries++) {
    const x = (r() * 2 - 1) * 50, z = (r() * 2 - 1) * 48;
    if (grassy(x, z) * (1 - footprint(x, z) * 1.6) < 0.25 + r() * 0.5) continue;
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; if (!cells.has(key)) cells.set(key, []);
    const s = 0.8 + r() * 0.55 + noise2(x * 0.3, z * 0.3) * 0.3; cells.get(key).push([x, z, s, r() * 6.28, 0.93 + r() * 0.14]); i++;
  }
  const group = new THREE.Group(), col = new THREE.Color();
  for (const list of cells.values()) {
    const im = new THREE.InstancedMesh(base, m, list.length);
    list.forEach(([x, z, s, a, l], i) => {
      M.compose(v.set(x, height(x, z), z), q.setFromAxisAngle(up, a), sc.set(s, s, s)); im.setMatrixAt(i, M);
      const c = ground.at(x, z); col.setRGB(c[0] * l, c[1] * l, c[2] * l, THREE.SRGBColorSpace); im.setColorAt(i, col);
    });
    im.receiveShadow = true; im.computeBoundingSphere(); group.add(im);
  }
  return group;
}

const WATER = /* glsl */`
  varying vec3 vW; uniform float uTime; uniform vec3 uA, uB, uSky, uFoam; uniform float uMilk; uniform vec4 uShape; uniform sampler2D uClay;
  float wv(vec2 p, float t) { return texture2D(uClay, p * 0.035 + vec2(t * 0.006, t * 0.004)).b + texture2D(uClay, p * 0.05 - vec2(t * 0.005, -t * 0.007)).b; }`;
export function makeWater(kind, coastMap) {
  const sea = kind === 'sea', c = kind === 'pond' ? POND : SPA;
  const g = sea ? new THREE.CircleGeometry(170, 64) : new THREE.CircleGeometry(c.r + 1.2, 48); g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: true, fog: false,
    uniforms: { uTime: U.time, uClay: U.clay, uA: { value: new THREE.Color(sea ? '#8fd6d8' : kind === 'pond' ? '#8fd4cf' : '#bfeee6') }, uB: { value: new THREE.Color(sea ? '#7db9e0' : kind === 'pond' ? '#6fb9c9' : '#a6e0dc') }, uSky: { value: new THREE.Color() }, uFoam: { value: new THREE.Color('#fffaf0') }, uLight: { value: new THREE.Color(1, 1, 1) }, uMilk: { value: kind === 'spa' ? 0.93 : 0.8 }, uShape: { value: new THREE.Vector4(sea ? 0 : c.x, sea ? 0 : c.z, sea ? 0 : c.r, sea ? 1 : 0) }, uCoast: { value: coastMap }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uFog: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${WATER} uniform sampler2D uCoast; uniform vec3 uSun, uSunCol, uLight, uFog;
      void main(){
        vec2 p = vW.xz; float e = 0.5, h = wv(p, uTime * 3.0), hx = wv(p + vec2(e, 0.0), uTime * 3.0) - h, hz = wv(p + vec2(0.0, e), uTime * 3.0) - h;
        vec3 n = normalize(vec3(-hx * 1.6, 1.0, -hz * 1.6)), v = normalize(cameraPosition - vW);
        float d = texture2D(uCoast, p / ${(2 * HALF).toFixed(1)} + 0.5).r; if (abs(p.x) > ${(HALF - 1).toFixed(1)} || abs(p.y) > ${(HALF - 1).toFixed(1)}) d = 0.0;
        float depth = uShape.w > 0.5 ? smoothstep(0.98, 0.35, d) : smoothstep(0.98, 0.45, d);
        vec3 c = mix(uA, uB, depth) * (0.93 + 0.1 * (h - 1.0)) * uLight;
        float f = pow(1.0 - max(dot(n, v), 0.0), 3.0); c = mix(c, uSky, 0.12 + 0.55 * f);
        float sp = pow(max(dot(reflect(-uSun, n), v), 0.0), 90.0); c += uSunCol * sp * 0.5;
        float edge = d + (h - 1.0) * 0.05 + sin(uTime * 0.7 + p.x * 0.15 + p.y * 0.12) * 0.018;
        float foam = smoothstep(0.90, 0.93, edge) * (1.0 - smoothstep(0.985, 0.998, edge)) + 0.55 * smoothstep(0.79, 0.81, edge) * (1.0 - smoothstep(0.835, 0.85, edge));
        c = mix(c, uFoam * uLight, clamp(foam, 0.0, 1.0) * ${kind === 'spa' ? '0.35' : '0.75'});
        c = mix(c, uFog, smoothstep(42.0, 165.0, distance(cameraPosition, vW)));
        gl_FragColor = vec4(c, mix(uMilk, 0.97, depth));
      }`,
  });
  const w = new THREE.Mesh(g, m); w.position.set(sea ? 0 : c.x, sea ? SEA : c.y, sea ? 0 : c.z); w.renderOrder = 2; return w;
}
// 岸からの深さの絵。1 が岸、0 が沖。水の色と波打ちぎわに使う
export function bakeCoast(S = 384) {
  const px = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = ((i + 0.5) / S) * 2 * HALF - HALF, z = ((j + 0.5) / S) * 2 * HALF - HALF, h = height(x, z), o = (j * S + i) * 4;
    let lv = SEA, span = 1.9; if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 2.5) { lv = POND.y; span = 1; } else if (Math.hypot(x - SPA.x, z - SPA.z) < SPA.r + 2) { lv = SPA.y; span = 0.8; }
    px[o] = clamp(1 - (lv - h) / span) * 255; px[o + 3] = 255;
  }
  const t = new THREE.DataTexture(px, S, S, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
