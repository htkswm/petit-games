// 仕上げ。手前と奥をぼかしてミニチュアらしくし、明るい所をにじませ、色をまとめる。
import * as THREE from 'three';

const VERT = 'varying vec2 uv0; void main(){ uv0 = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec2 uv0;\n${frag}`, uniforms, depthTest: false, depthWrite: false });
const RT = (samples = 0, depth = false, small = false) => new THREE.WebGLRenderTarget(4, 4, { ...(small ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: THREE.HalfFloatType }), samples, depthBuffer: depth });

// 空そのものはぼかさない。ぼかすと、空を背にした物のふちがにじみ、星も消える
export class Post {
  constructor(renderer, samples) {
    this.r = renderer; const small = !!renderer.getContext().getExtension('EXT_color_buffer_float'); this.main = RT(samples, true, small); // 透明度のいらない所は、半分の大きさの形式で済ませる
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.half = RT(); this.dof = RT(); this.b = [0, 1, 2, 3].map(() => RT(0, false, small)); this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const V = () => ({ value: new THREE.Vector2() });
    this.pre = pass(`uniform sampler2D t, z; uniform vec2 px, nf; uniform float focus, power;
      void main(){ vec3 c = vec3(0.0); float m = 0.0;
        // m の符号: 正は奥のぼけ、負は手前のぼけ、0 は空。くっきり見せる物は、空と区別するため小さな負にする
        for (int i = 0; i < 4; i++) { vec2 o = uv0 + (vec2(float(i & 1), float(i >> 1)) - 0.5) * px; vec3 s = min(texture2D(t, o).rgb, vec3(6.0)); c += s; float e = texture2D(z, o).r, d = nf.x * nf.y / (nf.y - e * (nf.y - nf.x)); if (e < 0.99999) { float b = clamp((abs(d - focus) / focus - 0.13) * power, 0.0, 1.0), s1 = b < 0.004 ? -0.004 : d < focus ? -b * 0.8 : b; if (abs(s1) > abs(m)) m = s1; } }
        gl_FragColor = vec4(c * 0.25, m); }`, { t: { value: null }, z: { value: null }, px: V(), nf: V(), focus: { value: 10 }, power: { value: 1.25 } });
    this.disc = pass(`uniform sampler2D t; uniform vec2 px; uniform float size;
      void main(){ vec4 c = texture2D(t, uv0); vec3 s = c.rgb; float w = 1.0, big = abs(c.a), room = c.a < -0.002 ? 0.0 : c.a < 0.002 ? 1.0 : c.a; // 奥のぼけは、手前の物にはかぶせない
        for (int i = 1; i < 26; i++) { float f = float(i), r = sqrt(f / 25.0), a = f * 2.39996; vec4 q = texture2D(t, uv0 + vec2(cos(a), sin(a)) * r * size * px); float b = q.a < 0.0 ? -q.a : min(q.a, room), k = smoothstep(r - 0.22, r + 0.12, b); s += q.rgb * k; w += k; big = max(big, b * k * 0.85); }
        gl_FragColor = vec4(s / w, big); }`, { t: { value: null }, px: V(), size: { value: 9 } });
    this.blur = pass(`uniform sampler2D t; uniform vec2 dir; uniform float cut;
      void main(){ vec3 c = vec3(0.0); float w = 0.0; for (int i = -4; i <= 4; i++) { float g = exp(-float(i * i) / 7.0); vec3 s = texture2D(t, uv0 + dir * float(i)).rgb; if (cut > 0.0) s *= smoothstep(cut, cut + 0.9, max(s.r, max(s.g, s.b))); c += s * g; w += g; } gl_FragColor = vec4(c / w, 1.0); }`, { t: { value: null }, dir: V(), cut: { value: 0 } });
    this.out = pass(`uniform sampler2D t, d, b0, b1; uniform float ex, fade, soft; uniform vec2 asp;
      vec3 tone(vec3 c){ const float A = 0.55; return mix(c, A + (1.0 - A) * tanh((c - A) / (1.0 - A)), step(A, c)); }
      void main(){ vec3 c = texture2D(t, uv0).rgb; vec4 q = texture2D(d, uv0); c = mix(c, q.rgb, smoothstep(0.04, 0.42, q.a) * soft);
        c += texture2D(b0, uv0).rgb * 0.16 + texture2D(b1, uv0).rgb * 0.16; c = tone(c * ex * 1.08);
        float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, 1.13); c = mix(c, c * c * (3.0 - 2.0 * c), 0.22); c += vec3(0.022, 0.012, 0.028) * (1.0 - l);
        vec2 v = (uv0 - 0.5) * asp; c *= 1.0 - 0.26 * smoothstep(0.35, 1.0, length(v)); c = mix(vec3(0.985, 0.945, 0.9), c, fade);
        c = clamp(c, 0.0, 1.0); c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0); }`,
      { t: { value: null }, d: { value: null }, b0: { value: null }, b1: { value: null }, ex: { value: 1 }, fade: { value: 0 }, soft: { value: 1 }, asp: { value: new THREE.Vector2(1, 1) } });
  }
  size(w, h) { this.w = w; this.h = h; this.main.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.half.setSize(a, b); this.dof.setSize(a, b); [4, 4, 10, 10].forEach((k, i) => this.b[i].setSize(Math.ceil(w / k), Math.ceil(h / k))); const m = Math.max(w, h); this.out.uniforms.asp.value.set((w / m) * 1.5, (h / m) * 1.5); }
  run(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, focus, exposure) {
    const r = this.r, P = this.pre.uniforms, B = this.blur.uniforms, O = this.out.uniforms; r.setRenderTarget(this.main); r.render(scene, camera);
    P.t.value = this.main.texture; P.z.value = this.main.depthTexture; P.px.value.set(1 / this.w, 1 / this.h); P.nf.value.set(camera.near, camera.far); P.focus.value = focus; this.run(this.pre, this.half);
    this.disc.uniforms.t.value = this.half.texture; this.disc.uniforms.px.value.set(1 / this.half.width, 1 / this.half.height); this.disc.uniforms.size.value = this.half.height * 0.0165; this.run(this.disc, this.dof);
    const g = (src, dst, x, y, cut) => { B.t.value = src.texture; B.dir.value.set(x / dst.width, y / dst.height); B.cut.value = cut; this.run(this.blur, dst); };
    g(this.half, this.b[0], 1, 0, 0.85); g(this.b[0], this.b[1], 0, 1, 0); g(this.b[1], this.b[2], 1, 0, 0); g(this.b[2], this.b[3], 0, 1, 0);
    O.t.value = this.main.texture; O.d.value = this.dof.texture; O.b0.value = this.b[1].texture; O.b1.value = this.b[3].texture; O.ex.value = exposure; this.run(this.out, null);
  }
}
