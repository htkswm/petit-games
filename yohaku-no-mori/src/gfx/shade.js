// 物の表面の描きかた。石・樹皮・木・苔・草木・地面・水を、ひとつの光の計算でまとめて描く。
import * as THREE from '../../lib/three.min.js';
import { BOUND } from '../land.js';

export const SLOTS = 4;
export const VOL = { nx: 128, nz: 184, ny: 16, cols: 4, rows: 4, o: new THREE.Vector3(BOUND.x0, -0.5, BOUND.z0), s: new THREE.Vector3(BOUND.x1 - BOUND.x0, 16, BOUND.z1 - BOUND.z0) };
const v = (value) => ({ value }), dummy = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dummy.needsUpdate = true;
export const U = {
  tA: v(null), tN: v(null), tLeaf: v(null), tNoise: v(null), tVol: v(dummy), tVolF: v(dummy), tH: v(dummy), tSun: v(dummy), tRefl: v(dummy), uSunM: v(new THREE.Matrix4()), uReflM: v(new THREE.Matrix4()),
  uTime: v(0), uFrame: v(0), uCam: v(new THREE.Vector3()), uLP: v(Array.from({ length: SLOTS }, () => new THREE.Vector4(0, -99, 0, 1))), uLC: v(Array.from({ length: SLOTS }, () => new THREE.Vector3())),
  ...Object.fromEntries(Array.from({ length: SLOTS }, (_, i) => [`tC${i}`, v(null)])), uHand: v(new THREE.Vector4(0, 0, 0, 6)), uHandC: v(new THREE.Vector3()),
  uSunD: v(new THREE.Vector3(-0.42, 0.72, -0.55).normalize()), uSunC: v(new THREE.Vector3()), uAmbT: v(new THREE.Vector3()), uAmbB: v(new THREE.Vector3()), uFogC: v(new THREE.Vector3()), uFogD: v(0.03), uSkyA: v(new THREE.Vector3()), uSkyB: v(new THREE.Vector3()), uStar: v(0), uDawn: v(0),
  uLite: v(0), uClip: v(-99), uWhole: v(0), uWet: v(1), uFish: v(new THREE.Vector4(0, -99, 0, 0)), uRip: v(Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0))), uMirror: v(0), uPast: v(new THREE.Vector4(0, 0, 0, 0)),
};

export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray;
uniform sampler2D tVol, tVolF, tH, tNoise, tSun; uniform mat4 uSunM; uniform float uTime, uFrame, uFogD, uStar, uDawn; uniform vec3 uCam, uSunD, uSunC, uFogC, uSkyA, uSkyB;
const vec3 VO = vec3(${VOL.o.toArray().map((x) => x.toFixed(2))}), VS = vec3(${VOL.s.toArray().map((x) => x.toFixed(2))});
float ign(vec2 p){ p += 5.588238 * mod(uFrame, 64.0); return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
// 光の溜まり。森ぜんたいを 0.8m のますに区切り、どこがどれだけ明るいかを入れてある
vec3 volAt(sampler2D t, vec3 p){ vec3 g = (p - VO) / VS; float y = clamp(g.y * 16.0 - 0.5, 0.0, 14.999), a = floor(y), f = y - a; vec2 k = clamp(g.xz, vec2(0.6 / 128.0, 0.6 / 184.0), 1.0 - vec2(0.6 / 128.0, 0.6 / 184.0));
  vec2 c0 = vec2(mod(a, 4.0), floor(a / 4.0)), c1 = vec2(mod(a + 1.0, 4.0), floor((a + 1.0) / 4.0)); return mix(textureLod(t, (c0 + k) * 0.25, 0.0).rgb, textureLod(t, (c1 + k) * 0.25, 0.0).rgb, f); }
float fall(float d2, float r){ float w = max(1.0 - d2 * d2 / (r * r * r * r), 0.0); return w * w / (d2 + 0.3); }
float sunLit(vec3 p, float j){ vec4 q = uSunM * vec4(p, 1.0); if (any(greaterThan(abs(q.xy - 0.5), vec2(0.499)))) return 1.0; float a = j * 6.283, s = 0.0; for (int i = 0; i < 3; i++) { a += 2.4; vec2 o = vec2(cos(a), sin(a)) * (0.35 + float(i) * 0.5) / 1024.0; s += step(q.z - 0.0016, texture2D(tSun, q.xy + o).r); } return s / 3.0; }
vec3 skyCol(vec3 d){ float h = clamp(d.y, 0.0, 1.0); vec3 c = mix(uSkyB, uSkyA, pow(h, 0.55)); 
  c += uDawn * vec3(0.55, 0.32, 0.16) * pow(max(dot(d, normalize(vec3(uSunD.x, 0.16, uSunD.z))), 0.0), 5.0) * 0.5;
  if (uStar > 0.001 && d.y > 0.02) { for (int k = 0; k < 2; k++) { float sc = k == 0 ? 70.0 : 150.0; vec3 g = d * sc, id = floor(g), r = h33(id + float(k) * 19.0); if (r.x > (k == 0 ? 0.93 : 0.945)) { float l = length(g - id - 0.25 - r * 0.5); float tw = 0.75 + 0.25 * sin(uTime * (0.6 + r.y * 1.8) + r.z * 40.0); c += uStar * mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.88, 0.74), r.y) * smoothstep(0.24, 0.0, l) * (k == 0 ? 2.6 : 1.0) * (0.25 + r.z * r.z) * tw * smoothstep(0.02, 0.2, d.y); } }
    float b = texture2D(tNoise, d.xz / (0.6 + d.y) * 0.21 + 0.3).r, m = exp(-pow(dot(d, normalize(vec3(0.62, 0.35, 0.3))) * 3.2, 2.0)); c += uStar * m * smoothstep(0.35, 0.85, b) * vec3(0.045, 0.055, 0.085); }
  return c; }
`;
const VERT = /* glsl */`
attribute vec3 color; uniform float uTime, uSway, uWhole; varying vec3 vP, vN, vT, vK; varying vec2 vUv; varying float vD;
#ifdef USE_SKINNING
#include <skinning_pars_vertex>
#endif
#ifdef USE_INSTANCING_COLOR
varying vec3 vI;
#endif
void main(){
  vec3 transformed = position, objectNormal = normal; vK = color; vUv = uv; vD = 0.0;
  #ifdef USE_SKINNING
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  #endif
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
  #endif
  vec4 w = M * vec4(transformed, 1.0); mat3 R = mat3(M); vec3 s2 = vec3(dot(R[0], R[0]), dot(R[1], R[1]), dot(R[2], R[2])); vN = normalize(R * (objectNormal / s2));
  #ifdef CARD
  float ph = dot(M[3].xz, vec2(0.7, 1.3)); w.xz += uSway * color.b * vec2(sin(uTime * 0.9 + ph) + 0.4 * sin(uTime * 2.3 + ph * 3.0 + w.y), cos(uTime * 0.7 + ph * 1.7)) * 0.05; 
  #endif
  #ifdef LOCAL
  vT = position;
  #else
  vT = w.xyz + fract(M[3].xyz * vec3(0.37, 0.71, 0.53)) * 7.0 * float(STEP);
  #endif
  #ifdef USE_INSTANCING_COLOR
  vI = instanceColor;
  #endif
  vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; vD = gl_Position.w;
}`;
const FRAG = /* glsl */`${COMMON}
uniform sampler2DArray tA, tN; uniform sampler2D tLeaf, tRefl; uniform samplerCube tC0, tC1, tC2, tC3; uniform mat4 uReflM; uniform vec4 uLP[${SLOTS}], uHand, uFish, uRip[6]; uniform vec3 uLC[${SLOTS}], uHandC, uAmbT, uAmbB, uTint, uGlow; uniform float uLite, uClip, uWhole, uWet, uLayer, uScale, uRough, uMoss, uBump, uMetal, uDamp, uMirror; uniform vec4 uPast;
varying vec3 vP, vN, vT, vK; varying vec2 vUv; varying float vD;
#ifdef USE_COLOR
varying vec3 vI;
#endif
vec3 volS(vec3 p){ if (uLite > 0.5) return volAt(tVolF, p); return volAt(tVol, p); }
vec3 V, N; float NV, jit; vec3 F0; vec3 dif, spc; float al2, trans;
float ggx(float nh){ float d = nh * nh * (al2 - 1.0) + 1.0; return al2 / (3.1416 * d * d); }
void lit(vec3 L, vec3 E){ float nl = dot(N, L); 
  #ifdef CARD
  float f = max(nl, 0.0) * 0.75 + 0.18 + trans * pow(max(dot(-V, L), 0.0), 3.0); dif += E * f; if (nl <= 0.0) return;
  #else
  if (nl <= 0.0) return; dif += E * nl;
  #endif
  vec3 H = normalize(L + V); float k = al2 * 0.25 + 0.02, g = 1.0 / mix(1.0, max(nl, 0.05) * max(NV, 0.08) * 4.0, 1.0 - k); spc += E * nl * min(ggx(max(dot(N, H), 0.0)) * g, 60.0) * (F0 + (1.0 - F0) * pow(1.0 - max(dot(V, H), 0.0), 5.0)); }
// ろうそくの影。灯りごとに、まわりの物までの距離を 6 方向ぶん覚えてある
float shade(samplerCube t, vec3 d, float l){ vec3 a = normalize(cross(d, vec3(0.31, 0.92, 0.17))), b = cross(a, d) / l; float s = 0.0, r = jit * 6.283; for (int i = 0; i < 3; i++) { r += 2.4; float q = 0.012 + 0.016 * float(i); s += step(l - 0.05 - l * 0.012, textureLod(t, d + (a * cos(r) + b * sin(r)) * q * l, 0.0).r); } return s / 3.0; }
vec3 fishes(vec3 d){ // 走馬灯。切りぬかれた魚が、まわりを泳ぐ
  float a = atan(d.x, d.z) / 6.2832 + uTime * 0.016, e = asin(clamp(normalize(d).y, -1.0, 1.0)); float s = 0.0; for (int k = 0; k < 3; k++) { float fk = float(k), n = 7.0 + fk * 2.0, u = (a * (k == 1 ? 1.0 : 0.82) + fk * 0.13) * n, id = floor(u); vec2 q = vec2((fract(u) - 0.5) * 6.2832 / n * 2.6, (e - (fk - 0.8) * 0.36 - 0.05 * sin(uTime * 0.5 + id * 2.1)) * 2.6); q.x *= k == 1 ? -1.0 : 1.0; q *= 2.7; q.y += 0.05 * sin(q.x * 7.0 - uTime * 2.4 + id);
    float body = length(vec2(q.x * 0.55, q.y)) - 0.24 * smoothstep(-0.62, 0.15, -abs(q.x) + 0.5), tail = max(abs(q.y) - (q.x - 0.28) * 0.62, max(0.3 - q.x, q.x - 0.62)); float eye = length(q + vec2(0.24, -0.04)) - 0.035; s = max(s, smoothstep(0.03, -0.03, max(min(body, tail), -eye))); } return vec3(s); }
void main(){
  if (uLite > 0.5 && vP.y < uClip) discard;
  jit = ign(gl_FragCoord.xy); V = normalize(uCam - vP); 
  #ifdef PAST
  { float n = texture2D(tNoise, vP.xz * 0.23 + vP.y * 0.31).r * 0.7 + jit * 0.3; if ((uLite < 0.5 ? uWhole : max(uWhole, uPast.x)) * 1.25 - max(vP.y - 2.6, 0.0) * 0.035 < n + 0.02) discard; }
  #endif
  vec3 alb = vec3(1.0), glow = uGlow; float rough = uRough, ao = vK.r, h = 0.5; vec3 n = normalize(vN); F0 = vec3(0.04); trans = 0.0; float puddle = 0.0;
  #if defined(CARD)
    vec4 t = texture2D(tLeaf, vUv); vec2 dd = vec2(length(dFdx(vUv)), length(dFdy(vUv))) * 2048.0; float lod = max(log2(max(max(dd.x, dd.y), 1.0)), 0.0); if (t.a * (1.0 + lod * 0.28) < 0.32 + 0.3 * jit) discard;
    alb = t.rgb * uTint;
    #ifdef USE_COLOR
    alb *= vI;
    #endif
    n = normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.35)); { float q = dot(n, V); if (q < 0.25) n = normalize(n + V * (0.25 - q)); } trans = 0.55; rough = uRough;
  #elif defined(TERRAIN)
    vec2 u = vP.xz * uScale; float mac = texture2D(tNoise, vP.xz * 0.031).r, mic = texture2D(tNoise, vP.xz * 0.21 + 0.37).g; vec4 n0 = texture(tN, vec3(u, 0.0)), n5 = texture(tN, vec3(u.yx * 1.27 + 0.31, 5.0)), n1 = texture(tN, vec3(u * 2.3, 1.0));
    float mo = vK.g + (mic - 0.5) * 1.5 + (mac - 0.5) * 0.8, mu = vK.r + (mic - 0.5) * 0.5; vec3 w = vec3(clamp(1.0 - mu - max(mo, 0.0), 0.02, 1.0), clamp(mu, 0.0, 1.0), clamp(mo, 0.0, 1.0)); w = max(w + vec3(n0.b, n5.b, n1.b) * 0.55 * step(0.03, w) - 0.0, 0.0); float mx = max(w.x, max(w.y, w.z)); w = max(w - mx + 0.22, 0.0); w /= w.x + w.y + w.z;
    alb = texture(tA, vec3(u, 0.0)).rgb * w.x + texture(tA, vec3(u.yx * 1.27 + 0.31, 5.0)).rgb * w.y + texture(tA, vec3(u * 2.3, 1.0)).rgb * w.z * vec3(0.82, 0.86, 0.82); vec4 nn = n0 * w.x + vec4(1.0 - n5.y, 1.0 - n5.x, n5.z, n5.w) * w.y + n1 * w.z; h = nn.b; rough = nn.a; alb *= 0.72 + 0.56 * mac;
    puddle = smoothstep(0.52, 0.72, vK.b + (mac - 0.5) * 0.7 + (mic - 0.5) * 0.5 - h * 0.22); vec2 q = (nn.xy * 2.0 - 1.0) * (1.0 - puddle * 0.96) * uBump; n = normalize(n + vec3(q.x, 0.0, -q.y)); if (puddle > 0.0) n = normalize(mix(n, vec3(0.0, 1.0, 0.0), puddle)); ao = 1.0;
    float wt = uWet * (0.35 + 0.65 * w.y) * (1.0 - w.z * 0.8); rough = mix(rough, rough * 0.55, wt); alb *= 1.0 - 0.42 * wt; rough = mix(rough, 0.05, puddle); alb = mix(alb, alb * 0.32, puddle); trans = w.z * 0.2;
  #elif defined(WATER)
    vec2 g = vec2(0.0); for (int i = 0; i < 6; i++) { vec2 d = vP.xz - uRip[i].xy; float l = length(d) + 1e-3, t = uTime - uRip[i].z, r = l - t * 1.15; g += d / l * sin(r * 13.0) * exp(-r * r * 5.0) * exp(-t * 0.62) * uRip[i].w * step(0.0, t); }
    vec2 u = vP.xz * 0.33; g += (vec2(texture2D(tNoise, u + uTime * vec2(0.012, 0.007)).r, texture2D(tNoise, u.yx + 0.5 - uTime * vec2(0.009, 0.011)).g) - 0.5) * 0.05 * uBump; n = normalize(vec3(-g.x, 1.0, -g.y)); rough = 0.06; alb = uTint; ao = 1.0;
  #else
    vec2 u, dx, dy; vec3 px = dFdx(vP), py = dFdy(vP);
    #ifdef UVMAP
      u = vUv * uScale; dx = dFdx(u); dy = dFdy(u);
    #else
      vec3 q = vT * uScale, qx = dFdx(q), qy = dFdy(q), a = abs(normalize(cross(dFdx(vT), dFdy(vT)))); a = pow(a, vec3(5.0)); a /= a.x + a.y + a.z; if (jit < a.x) { u = q.zy; dx = qx.zy; dy = qy.zy; } else if (jit < a.x + a.y) { u = q.xz; dx = qx.xz; dy = qy.xz; } else { u = q.xy; dx = qx.xy; dy = qy.xy; }
    #endif
    vec4 nn = textureGrad(tN, vec3(u, uLayer), dx, dy); alb = textureGrad(tA, vec3(u, uLayer), dx, dy).rgb * uTint; h = nn.b; rough = clamp(nn.a * uRough, 0.05, 1.0);
    #if defined(USE_COLOR) && !defined(WAX)
      alb *= vI;
    #endif
    vec3 T = px * dy.y - py * dx.y, Bt = py * dx.x - px * dy.x; float iv = inversesqrt(max(max(dot(T, T), dot(Bt, Bt)), 1e-12)); vec2 b = (nn.xy * 2.0 - 1.0) * uBump; vec3 g0 = n; float det = sign(dx.x * dy.y - dx.y * dy.x); n = normalize(n + (T * b.x - Bt * b.y) * iv * det);
    if (!gl_FrontFacing) { n = -n; g0 = -g0; }
    #ifndef DRY
    #ifdef LOCAL
    vec3 mp = vT; vec3 mg = abs(normalize(cross(dFdx(vT), dFdy(vT))));
    #else
    vec3 mp = vP; vec3 mg = abs(g0);
    #endif
    float mic = texture2D(tNoise, mp.xz * 0.27 + mp.y * 0.19).r, m = smoothstep(0.42, 0.66, uMoss + vK.g + g0.y * 0.42 + (mic - 0.5) * 1.35 - h * 0.18);
    if (m > 0.004) { vec2 mu = (mg.y > 0.5 ? mp.xz : mg.x > mg.z ? mp.zy : mp.xy) * 1.15; vec4 mn = texture(tN, vec3(mu, 1.0)); m = clamp(m * 1.7 - (1.0 - mn.b) * 0.5, 0.0, 1.0); alb = mix(alb, texture(tA, vec3(mu, 1.0)).rgb * vec3(0.8, 0.84, 0.8), m); n = normalize(mix(n, normalize(g0 + vec3(mn.x - 0.5, 0.25, mn.y - 0.5) * 1.1), m)); rough = mix(rough, 0.96, m); trans = m * 0.25; }
    float wt = uWet * uDamp * clamp(0.45 + vK.b + g0.y * 0.4, 0.0, 1.0) * (1.0 - m), pd = smoothstep(0.5, 0.2, h) * smoothstep(0.55, 0.95, g0.y) * wt; rough = mix(rough, 0.24 + rough * 0.18, wt * 0.8); alb *= 1.0 - 0.38 * wt; n = normalize(mix(n, g0, pd * 0.8)); rough = mix(rough, 0.09, pd * 0.8);
    #endif
    ao *= 0.62 + 0.38 * smoothstep(0.0, 0.5, h);
  #endif
  if (uMetal > 0.0) { F0 = mix(F0, alb, uMetal); }
  N = n; NV = max(dot(N, V), 1e-3); float al = rough * rough; al2 = max(al * al, 2e-4); dif = vec3(0.0); spc = vec3(0.0);
  vec3 sky = mix(uAmbB, uAmbT, N.y * 0.5 + 0.5); dif += sky * ao;
  float sl = uLite > 0.5 ? 1.0 : sunLit(vP + N * 0.06, jit); if (dot(uSunC, vec3(1.0)) > 0.0) lit(uSunD, uSunC * sl);
  vec3 vv = volS(vP + N * 0.62); dif += vv * (0.5 + 0.5 * ao);
  if (uLite > 0.5 && uPast.y > 0.0) { vec2 e = (vP.xz - vec2(-27.2, -9.0)) / vec2(12.5, 9.0); dif += vec3(1.0, 0.6, 0.3) * uPast.y * exp(-dot(e, e) * 1.1) * (0.5 + 0.3 * N.y) * (0.6 + 0.4 * ao); }
  if (uLite < 0.5) { vec3 d; float l;
    #define ONE(i, t) if (uLC[i].x > 1e-4) { d = uLP[i].xyz - vP; l = length(d); if (l < uLP[i].w) lit(d / l, uLC[i] * fall(l * l, uLP[i].w) * shade(t, -d, l)); }
    ONE(0, tC0) ONE(1, tC1) ONE(2, tC2) ONE(3, tC3)
    d = uHand.xyz - vP; l = length(d); if (l < uHand.w) lit(d / l, uHandC * fall(l * l, uHand.w)); }
  if (uFish.w > 0.0) { vec3 d = uFish.xyz - vP; float l = length(d); if (l < 11.0) lit(d / l, vec3(1.0, 0.7, 0.4) * uFish.w * fishes(-d) * 16.0 / (6.0 + l * l) * smoothstep(11.0, 7.0, l)); }
  // 濡れた所にうつりこむ光
  vec3 R = reflect(-V, N); float fr = pow(1.0 - NV, 5.0), gl = 1.0 - rough; vec3 Fe = F0 + (max(vec3(gl), F0) - F0) * fr; 
  vec3 env = volS(vP + R * (0.6 + 1.6 * gl)) * 0.55 + mix(uAmbB, uAmbT, R.y * 0.5 + 0.5) * 1.4;
  #ifdef WATER
    vec4 rp = uReflM * vec4(vP, 1.0); vec2 ru = rp.xy / rp.w + n.xz * 0.35; vec4 rc = uMirror > 0.5 ? texture2D(tRefl, clamp(ru, 0.002, 0.998)) : vec4(0.0); float dk = 1.0 - exp(-uFogD * 14.0); env = mix(mix(skyCol(normalize(vec3(R.x, abs(R.y), R.z))), uFogC, dk * 0.6), rc.rgb, rc.a); Fe = vec3(mix(0.16, 1.0, pow(1.0 - NV, 3.2))) * uMetal; 
    vec3 col = dif * alb + spc + env * Fe;
  #else
    vec3 col = dif * alb * (1.0 - uMetal) + spc + env * Fe * ao;
  #endif
  #ifdef WAX
  col += vec3(1.0, 0.42, 0.14) * vK.g * vI.r * 0.9;
  #endif
  col += glow * (0.35 + 0.65 * vK.g); 
  if (uLite > 0.5) { col = min(col, dif * alb + vec3(0.12)); float f = 1.0 - exp(-uFogD * 0.6 * length(vP - uCam)); col = mix(col, uFogC, f); }
  gl_FragColor = vec4(col, 1.0);
}`;
const DEPTH = /* glsl */`precision highp float; varying vec3 vP; varying vec2 vUv; uniform sampler2D tLeaf; uniform vec3 uFrom; void main(){
#ifdef CARD
  if (texture2D(tLeaf, vUv).a < 0.45) discard;
#endif
  gl_FragColor = vec4(distance(vP, uFrom), 0.0, 0.0, 1.0); }`;

// 質感をひとつ作る。layer は絵の番号、scale は 1m あたりのくり返し、flags は描きかたの種類
export function surface(o = {}) {
  const { layer = 2, scale = 0.7, tint = [1, 1, 1], rough = 1, moss = 0, bump = 1, metal = 0, damp = 1, sway = 0, glow = [0, 0, 0], step = 0, flags = [], side = THREE.FrontSide } = o;
  const defines = { STEP: step.toFixed(1) }; for (const f of flags) defines[f] = 1;
  const m = new THREE.ShaderMaterial({ defines, side, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uLayer: v(layer), uScale: v(scale), uTint: v(new THREE.Vector3(...tint)), uRough: v(rough), uMoss: v(moss), uBump: v(bump), uMetal: v(metal), uDamp: v(damp), uSway: v(sway), uGlow: v(new THREE.Vector3(...glow)) } });
  return m;
}
export const depthMat = (card) => new THREE.ShaderMaterial({ defines: { STEP: '0.0', ...(card ? { CARD: 1 } : {}) }, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: DEPTH, uniforms: { ...U, uFrom: v(new THREE.Vector3()), uSway: v(0) } });
