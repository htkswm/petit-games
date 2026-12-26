// 起動、描画のくり返し、画質の調整、メニュー。
import * as THREE from '../lib/three.min.js';
import { loadTextures } from './gfx/tex.js';
import { U } from './gfx/shade.js';
import { Lights } from './gfx/light.js';
import { Post } from './gfx/post.js';
import { materials, forest } from './world/forest.js';
import { Flames, Puffs, dust, FX } from './world/fx.js';
import { ruins } from './world/ruin.js';
import { Stag } from './world/stag.js';
import { waters, Cat, constellations, daylight, fishes, cover } from './world/magic.js';
import { Control } from './control.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';
import { Game } from './game.js';
import { ground, floorY, DOME } from './land.js';
import { lerp, smooth } from './util.js';

const $ = (i) => document.getElementById(i), SET = 'yohaku-no-mori:set', opt = { bgm: 0.55, se: 0.7, sens: 1, lum: 1, qual: 'auto', font: '1' }; try { Object.assign(opt, JSON.parse(localStorage.getItem(SET)) || {}); } catch { /* 読めなければ、はじめの設定を使う */ }
const keep = () => { try { localStorage.setItem(SET, JSON.stringify(opt)); } catch { /* 保存できなくても遊べる */ } };
const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900, small = phone || opt.qual === 'low', cv = $('c'), audio = new Audio(), rest = () => new Promise((r) => setTimeout(r, 0));
let game, ui, ctl, post, r, cam, scene, fx, w, mDust, base = 1, title = true;

const on = (n, a, b) => {
  if (n === 'talk') return audio.play('talk'); if (!game) return;
  if (title) { if (n === 'continue' || n === 'fresh') { audio.start(); const s = n === 'continue' ? Game.load() : null; if (n === 'fresh' && Game.load() && !on.sure) { on.sure = true; $('fresh').textContent = 'もう一度おすと、はじめから'; return; } if (n === 'fresh') Game.erase(); title = false; ui.play(); post.first = true; game.begin(s); } else if (n === 'act' && ctl.last === 'pad' || ['up', 'down', 'left', 'right'].includes(n)) ui.nav(n); return; }
  if (ui.pane && ctl.last === 'pad' && ['act', 'up', 'down', 'left', 'right'].includes(n)) { ui.nav(n); return; }
  switch (n) {
    case 'act': if (ui.pane === 'read') ui.close(); else game.act(); break;
    case 'move': break;
    case 'tap': tap(a, b); break;
    case 'any': if (ui.pane === 'note') ui.ask(ui.pick()); else if (!ui.pane) { ui.notebook(game.read); ui.ask(ui.pick()); } break;
    case 'more': ui.more(); audio.play('page'); break;
    case 'book': if (ui.pane === 'note') ui.close(); else if (!game.ended) { ui.notebook(game.read); audio.play('page'); } break;
    case 'menu': ui.pane === 'menu' ? ui.close() : (sync(), ui.open('menu')); break;
    case 'esc': if (ui.pane) ui.close(); else if (ui.endClose()) game.endDone(); else { sync(); ui.open('menu'); } break;
    case 'back': if (ui.pane) ui.close(); else if (ui.endClose()) game.endDone(); else if (game.seat) game.stand(); break;
    case 'close': ui.close(); break; case 'closed': game.closed(a); break; case 'endclose': if (ui.endClose()) game.endDone(); break;
    case 'hide': document.body.classList.toggle('quiet'); break; case 'mute': audio.muted = !audio.muted; audio.set(); ui.note1(audio.muted ? '音を消しました' : '音を出しました'); break;
    case 'reset': { const b = document.querySelector('[data-do=reset]'); if (!on.wipe) { on.wipe = true; b.textContent = 'もう一度おすと、消えます'; setTimeout(() => { on.wipe = false; b.textContent = 'はじめからにする'; }, 4000); } else { game.mode = 'title'; Game.erase(); location.reload(); } }
  }
};
// 画面をおした所にある物を使う。なければ、そこまで歩く
function tap(x, y) {
  if (ui.pane) return; if (ui.endClose()) { game.endDone(); return; } if (game.ended) return; let b = null, s = 74; const v = new THREE.Vector3(); for (const t of game.targets()) { v.set(t.x, t.y, t.z); if (v.clone().applyMatrix4(cam.matrixWorldInverse).z > -0.2) continue; v.project(cam); const d = Math.hypot((v.x * 0.5 + 0.5) * innerWidth - x, (0.5 - v.y * 0.5) * innerHeight - y) + t.d * 2; if (d < s) { s = d; b = t; } }
  if (b) { if (b.d <= b.r) { game.near = b; game.goal = null; b.act(); } else game.walkTo(b.x, b.z, b.r * 0.8, b.act); return; }
  const o = cam.position, d = new THREE.Vector3((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).unproject(cam).sub(o).normalize(); let t = 0.5; for (let i = 0; i < 240; i++) { const px = o.x + d.x * t, pz = o.z + d.z * t; if (o.y + d.y * t < Math.max(ground(px, pz), floorY(px, pz) - 0.4)) { game.walkTo(px, pz); return; } t += 0.05 + t * 0.02; if (t > 45) return; }
}
function sync() { for (const k of ['bgm', 'se', 'sens', 'lum', 'qual', 'font']) $(k).value = opt[k]; }
function apply() { audio.vol.bgm = +opt.bgm; audio.vol.se = +opt.se; audio.set(); if (ctl) ctl.sens = +opt.sens; if (game) game.lum = +opt.lum; document.documentElement.style.setProperty('--k', opt.font); }
for (const k of ['bgm', 'se', 'sens', 'lum', 'qual', 'font']) $(k).addEventListener('input', () => { opt[k] = $(k).value; keep(); apply(); if (k === 'qual') { base = 1; size(); } });

function size() { const cap = opt.qual === 'high' ? 2560 : opt.qual === 'low' ? 1120 : phone ? 1100 : 1920, W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio || 1, cap / Math.max(W, H), 2), a = Math.max(2, Math.round(W * d)), b = Math.max(2, Math.round(H * d)); r.setPixelRatio(1); r.setSize(a, b, false); post.scale = base; post.mHalf.uniforms.uSteps.value = small || opt.qual === 'low' ? 9 : 14; post.mirrorK = small ? 0.35 : 0.5; post.resize(a, b); FX.uRes.value.copy(post.size); cam.aspect = W / H; cam.fov = W < H ? 72 : 56; cam.updateProjectionMatrix(); mDust.uniforms.uH.value = w.puffs.m.uniforms.uH.value = post.size.y; w.con.size(post.size.y); }
// 描くのが追いつかないときは、細かさを下げる。余裕があれば戻す
const G = { n: 0, s: 0, hold: 0, q: null }; function pace(dt) { G.hold -= dt; G.n++; G.s += dt; if (G.ex && G.wait) { const gl = r.getContext(); if (gl.getQueryParameter(G.wait, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(G.ex.GPU_DISJOINT_EXT)) G.gpu = lerp(G.gpu ?? 12, gl.getQueryParameter(G.wait, gl.QUERY_RESULT) / 1e6, 0.2); gl.deleteQuery(G.wait); G.wait = null; } } if (G.n < 45) return; const ms = (G.s / G.n) * 1000; G.n = G.s = 0; if (G.hold > 0 || document.hidden) return; const slow = G.gpu != null ? G.gpu > 15.2 : ms > 19.5, spare = G.gpu != null && G.gpu * 1.22 < 13; if (slow && base > 0.52) { base = Math.max(0.5, base - 0.1); size(); G.hold = 2.5; } else if (spare && base < 1) { base = Math.min(1, base + 0.1); size(); G.hold = 5; } }

const titleView = Object.assign((c, t) => { c.position.set(0.35 + Math.sin(t * 0.07) * 0.18, 1.62 + Math.sin(t * 0.11) * 0.04, 45.6); c.rotation.set(0.075 + Math.sin(t * 0.09) * 0.008, 0.02 + Math.sin(t * 0.05) * 0.02, 0, 'YXZ'); }, { tomo: (t) => [1.35 + Math.sin(t * 0.43) * 0.14, 1.32 + Math.sin(t * 0.9) * 0.05, 42.7 + Math.cos(t * 0.31) * 0.18] });
let last = 0; function frame(n) { requestAnimationFrame(frame); const dt = Math.min((n - last) / 1000 || 0.016, 0.1); last = n; if (document.hidden) return; step(dt); pace(dt); }
function step(dt, view = title ? titleView : null) { if (view === titleView && cam.aspect < 1) view = Object.assign((c, t) => { titleView(c, t); c.position.x = 0.9; }, { tomo: (t) => { const v = titleView.tomo(t); v[0] = 1.1; return v; } }); game.update(dt, view); const t = game.time; U.uTime.value = t; w.L.update(dt, t, cam.position); w.L.redraw(scene); w.fl.update(); w.pf.update(); if (G.ex && !G.wait && G.n % 12 === 3) { const gl = r.getContext(), q = gl.createQuery(); gl.beginQuery(G.ex.TIME_ELAPSED_EXT, q); post.render(scene, fx, cam, game.mirrorY); gl.endQuery(G.ex.TIME_ELAPSED_EXT); G.wait = q; } else post.render(scene, fx, cam, game.mirrorY); }

async function boot() {
  ui = new UI(on); apply(); r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' }); r.debug.checkShaderErrors = location.search.includes('test'); G.ex = r.getContext().getExtension('EXT_disjoint_timer_query_webgl2'); cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); game?.save(); ui.title.classList.remove('off'); $('start').hidden = true; $('load').hidden = false; ui.fail('画面を描けなくなりました。ページを読みなおすと、つづきから遊べます。'); });
  scene = new THREE.Scene(); fx = new THREE.Scene(); fx.userData.manual = FX.manual; cam = new THREE.PerspectiveCamera(56, 1, 0.08, 160); ui.loading(0.05); await rest(); let n = 0; const tex = await loadTextures(r, small ? 512 : 1024, () => ui.loading(0.05 + 0.045 * ++n)); U.tA.value = tex.A; U.tN.value = tex.N; U.tLeaf.value = tex.leaf; U.tNoise.value = tex.noise; materials(); ui.loading(0.55); await rest(); forest(scene, !small); ui.loading(0.7); await rest();
  const L = new Lights(r, small ? 128 : 256), fl = new Flames(fx), pf = new Flames(fx, 60); pf.o.layers.set(1); post = new Post(r); mDust = dust(fx, small ? 420 : 900); const puffs = new Puffs(fx); FX.tDepth.value = post.main.depthTexture; const H = ruins(scene, L, fl, pf); ui.loading(0.8); await rest(); const cat = new Cat(fx), con = constellations(fx), day = daylight(fx, H.window), fl0 = L.list.find((l) => l.id === 'fish').p, swim = fishes(fx, fl0), stag = new Stag(scene, L, fl), water = waters(scene), cv2 = cover(scene); L.add({ id: 'sunny', x: H.window.x, y: H.window.y - 0.1, z: H.window.z + 0.9, r: 7, i: 0.55, c: [0.92, 0.97, 1] }); L.add({ id: 'star', x: DOME.x, y: 9.3, z: DOME.z, r: 11, i: 0.7, c: [0.42, 0.6, 1.0], rise: 6 }); w = { H, L, fl, pf, puffs, cat, con, day, swim, stag, water, cover: cv2, post, cam, scene }; ui.loading(0.88); await rest();
  L.sun(scene, small ? 2048 : 3072); let k = 0; for (const l of L.list) { if (!['wave', 'hall', 'mirror', 'sunny'].includes(l.id)) L.bake(l, scene); if (++k % 6 === 0) { ui.loading(0.88 + 0.1 * k / L.list.length); await rest(); } }
  ctl = new Control(cv, on); game = new Game(w, ui, audio, ctl); apply(); size(); addEventListener('resize', size); for (const e of ['pointerup', 'keydown']) addEventListener(e, () => audio.start()); addEventListener('keydown', (e) => { if (e.key === 'Shift') game.run = true; }); addEventListener('keyup', (e) => { if (e.key === 'Shift') game.run = false; }); addEventListener('pagehide', () => game.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) { game.save(); audio.ctx?.suspend?.(); } else { last = performance.now(); if (audio.ctx) audio.ctx.resume(); } });
  // 使う絵の具を、先にぜんぶ用意しておく(あとで引っかからないように)
  cam.layers.enable(1); cat.o.visible = true; con.set(0.5); day.set(0.5); swim.set(0.5); post.fade = 0; for (const [x, z, y] of [[0, 45, 0], [-17, -9, 1.57], [-1, -34, 0]]) { cam.position.set(x, ground(x, z) + 1.6, z); cam.rotation.set(0.1, y, 0, 'YXZ'); L.update(0.01, 0, cam.position); post.render(scene, fx, cam, 2.78); await rest(); } cam.layers.disable(1); cat.o.visible = false; con.set(0); day.set(0); swim.set(0); ui.loading(1); ui.ready(!!Game.load()); let f = 0; const up = () => { f = Math.min(1, f + 0.02); post.fade = smooth(0, 1, f); if (f < 1) setTimeout(up, 25); }; up();
  if (new URLSearchParams(location.search).has('test')) window.T = { THREE, U, r, L, post, cam, scene, fx, game, w, H, G, ui, audio, on, step, size, run(n = 24, dt = 1 / 30, v) { for (let i = 0; i < n; i++) step(dt, v); }, stop() { frame = () => {}; } }; requestAnimationFrame(frame);
}
boot().catch((e) => { console.error(e); const t = document.createElement('canvas').getContext('webgl2') ? '読みこみに失敗しました。ページを読みなおしてください。' : 'このブラウザでは動きません。WebGL2 に対応した、新しいブラウザで開いてください。'; $('load').innerHTML = `<span>${t}</span>`; });
