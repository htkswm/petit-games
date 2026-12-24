// 粘土の見た目。指で押したへこみと指紋を 1 枚の絵に焼き、どの向きの面にも貼れるようにして、光の当たり方を少し柔らかくする。
import * as THREE from 'three';
import { rng, TAU } from '../util.js';

export const U = {
  clay: { value: null },
  sunDir: { value: new THREE.Vector3(0, 1, 0) }, // カメラから見た向き
  soft: { value: new THREE.Color(1, 0.8, 0.7) },
  rim: { value: new THREE.Color(1, 0.95, 0.9) },
  shade: { value: new THREE.Color(0.55, 0.38, 0.45) },
  focus: { value: new THREE.Vector3() },
  time: { value: 0 },
  boil: { value: new THREE.Vector2() },
  lamp: { value: 0 },
  lamps: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -99, 0, 0)) }, // 近くの灯り(xyz, 明るさ)
};
// 夜だけ計算する、ふわっとした灯り
export const LAMPS = /* glsl */`
uniform vec4 uLamps[4];
vec3 lampGlow(vec3 p, vec3 n) { vec3 s = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 d = uLamps[i].xyz - p; float q = dot(d, d); if (q > 64.0) continue; float f = 1.0 - q / 64.0; s += uLamps[i].w * f * f / (1.0 + q * 0.55) * (0.45 + 0.55 * max(0.0, dot(n, d) / sqrt(q))); } return s * vec3(1.0, 0.62, 0.3); }
`;

function bake() {
  const S = 512, H = new Float32Array(S * S), r = rng(5150);
  // 大きなうねり
  for (let k = 0; k < 7; k++) {
    const a = (1 + Math.floor(r() * 4)) * (r() < 0.5 ? -1 : 1), b = 1 + Math.floor(r() * 4), p = r() * TAU, w = 0.5 / (Math.abs(a) + b);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) H[y * S + x] += Math.sin(((a * x + b * y) / S) * TAU + p) * w;
  }
  const stamp = (n, size, fn) => {
    for (let k = 0; k < n; k++) {
      const cx = r() * S, cy = r() * S, rx = size * (0.7 + r() * 0.6), ry = rx * (1.15 + r() * 0.35), t = r() * TAU, c = Math.cos(t), s = Math.sin(t), R = Math.ceil(Math.max(rx, ry)), q = [r(), r(), r()];
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
        const u = (x * c + y * s) / rx, v = (-x * s + y * c) / ry, d = u * u + v * v;
        if (d < 1) H[((((cy + y) | 0) % S + S) % S) * S + ((((cx + x) | 0) % S + S) % S)] += fn(u, v, (1 - d) * (1 - d), q, rx);
      }
    }
  };
  stamp(26, 46, (u, v, w) => -0.42 * w); // 押したへこみ
  stamp(17, 40, (u, v, w, q, R) => { // 指紋
    const a = u - (q[0] - 0.5) * 0.5, b = v * 0.72 - 0.15 - q[1] * 0.2, d = Math.hypot(a, b) + 0.05 * Math.sin(u * 7 + q[2] * 9) + 0.03 * Math.sin(v * 9);
    return (Math.sin(d * R * 0.95) * 0.055 - 0.1) * Math.sqrt(w);
  });
  stamp(90, 7, (u, v, w, q) => (q[0] < 0.5 ? -0.1 : 0.07) * w); // 細かい粒
  const px = new Uint8Array(S * S * 4), g = (x, y) => H[((y + S) % S) * S + ((x + S) % S)];
  let lo = 1e9, hi = -1e9; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, dx = (g(x + 1, y) - g(x - 1, y)) * 2.6, dy = (g(x, y + 1) - g(x, y - 1)) * 2.6;
    px[i] = 128 + Math.max(-1, Math.min(1, dx)) * 127; px[i + 1] = 128 + Math.max(-1, Math.min(1, dy)) * 127;
    px[i + 2] = ((g(x, y) - lo) / (hi - lo)) * 255; px[i + 3] = 255;
  }
  const t = new THREE.DataTexture(px, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export const initClay = () => { U.clay.value = bake(); };

const PARS = /* glsl */`
uniform sampler2D uClay; uniform vec3 uSunDir, uSoft, uRim, uShade, uFocus; uniform vec2 uBoil; uniform float uLamp;
varying vec3 vCp, vCn, vCw; float clayAO = 1.0; float clayH = 0.5;
vec3 clayBump(vec3 p, vec3 n, float amp) {
  vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
  vec3 a = texture2D(uClay, p.zy + uBoil).rgb, b = texture2D(uClay, p.xz + uBoil + 0.37).rgb, c = texture2D(uClay, p.xy + uBoil + 0.71).rgb;
  clayH = a.z * w.x + b.z * w.y + c.z * w.z;
  vec2 ta = (a.xy * 2.0 - 1.0) * w.x, tb = (b.xy * 2.0 - 1.0) * w.y, tc = (c.xy * 2.0 - 1.0) * w.z;
  return normalize(n - amp * vec3(tb.x + tc.x, ta.y + tc.y, ta.x + tb.y));
}
${LAMPS}
float dither8(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(0.06711056, 0.00583715)))); }
`;

// opt: scale(模様の細かさ) bump rough glow(夜に光る) seeThrough(主役が隠れたら透かす) boil(コマ撮りのゆらぎ) sway(風)
export function clayMat({ scale = 0.42, bump = 0.55, rough = 0.62, glow = 0, seeThrough = false, boil = false, sway = 0, color = 0xffffff, side } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, vertexColors: true });
  if (side) m.side = side;
  const zero = { value: new THREE.Vector2() };
  m.userData.glow = { value: glow };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uClay: U.clay, uSunDir: U.sunDir, uSoft: U.soft, uRim: U.rim, uShade: U.shade, uFocus: U.focus, uBoil: boil ? U.boil : zero, uLamp: U.lamp, uLamps: U.lamps, uTime: U.time, uGlow: m.userData.glow });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vCp, vCn, vCw; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 iPos = instanceMatrix[3].xyz; float iScale = length(instanceMatrix[0].xyz);
        #else
          vec3 iPos = modelMatrix[3].xyz; float iScale = length(modelMatrix[0].xyz);
        #endif
        vCp = position * iScale * ${scale.toFixed(3)} + iPos * 0.13; vCn = normal;
        ${sway ? `float sw = max(0.0, position.y) * ${sway.toFixed(4)}; transformed.x += sin(uTime * 1.1 + iPos.x * 0.4 + iPos.z * 0.3) * sw; transformed.z += cos(uTime * 0.9 + iPos.x * 0.3) * sw * 0.7;` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 cw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          cw = instanceMatrix * cw;
        #endif
        vCw = (modelMatrix * cw).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}\nuniform float uGlow;`)
      .replace('#include <color_fragment>', `
        ${seeThrough ? `{ vec3 a = uFocus - cameraPosition; float L = length(a); a /= L; vec3 q = vCw - cameraPosition; float t = dot(q, a), d = length(q - a * t) * L / max(t, 1.0);
          float hole = (1.0 - smoothstep(1.5, 3.4, d)) * (1.0 - smoothstep(L - 2.6, L - 1.0, t)); if (hole * 0.94 > dither8(gl_FragCoord.xy)) discard; }` : ''}
        diffuseColor.rgb *= vColor.rgb; clayAO = vColor.a;`)
      .replace('#include <normal_fragment_maps>', `
        { vec3 on = normalize(vCn), bn = clayBump(vCp, on, ${bump.toFixed(3)});
          vec3 dn = bn - on; normal = normalize(normal + (viewMatrix * vec4(vClayBasis * dn, 0.0)).xyz); }
        diffuseColor.rgb *= 0.93 + clayH * 0.14;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float nl = dot(normal, uSunDir), nv = saturate(dot(normal, geometryViewDir));
          vec3 occ = mix(uShade, vec3(1.0), clayAO);
          reflectedLight.indirectDiffuse *= occ; reflectedLight.directDiffuse *= mix(occ, vec3(1.0), 0.45); reflectedLight.directSpecular *= clayAO;
          float w = smoothstep(-0.55, 0.75, nl);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * uSoft * w * occ * 0.32;
          reflectedLight.indirectDiffuse += mix(diffuseColor.rgb, vec3(1.0), 0.25) * uRim * pow(1.0 - nv, 3.0) * 0.22 * clayAO;
          if (uLamp > 0.02) reflectedLight.indirectDiffuse += diffuseColor.rgb * occ * lampGlow(vCw, inverseTransformDirection(normal, viewMatrix)); }
        totalEmissiveRadiance += diffuseColor.rgb * uGlow * mix(0.12, 1.0, uLamp);`);
    // 模型の向き → 世界の向き。へこみを正しい向きに倒すため
    s.vertexShader = s.vertexShader.replace('varying vec3 vCp, vCn, vCw;', 'varying vec3 vCp, vCn, vCw; varying mat3 vClayBasis;').replace('vec4 cw = vec4(transformed, 1.0);', `
        mat3 cb = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          cb = cb * mat3(instanceMatrix);
        #endif
        vClayBasis = mat3(normalize(cb[0]), normalize(cb[1]), normalize(cb[2]));
        vec4 cw = vec4(transformed, 1.0);`);
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vCp, vCn, vCw;', 'varying vec3 vCp, vCn, vCw; varying mat3 vClayBasis;');
  };
  m.customProgramCacheKey = () => ['clay', scale, bump, seeThrough, boil, sway].join();
  return m;
}
