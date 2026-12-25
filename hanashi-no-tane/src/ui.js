// 画面の文字。配信の画面でも読めるよう大きめにし、まんなかと右上はできるだけ空ける。
import { FLOWERS, MORE } from './words.js';

const el = (tag, cls, html = '', parent) => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; parent?.append(e); return e; };
const btn = (parent, cls, html, fn, label) => { const b = el('button', cls, html, parent); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); fn(e); }); return b; };

export class UI {
  constructor(root, on) {
    this.on = on; this.q = []; this.root = root;
    this.hud = el('div', 'hud', '', root); this.cnt = el('div', 'count', '<i></i><b>0</b><small>/ 15</small><span></span>', this.hud);
    this.tools = el('div', 'tools', '', this.hud);
    for (const [k, name, key] of [['smell', 'くんくん', 'C'], ['note', 'おだい帳', 'N'], ['rest', 'ひとやすみ', 'F'], ['menu', 'メニュー', 'Esc']]) btn(this.tools, `t-${k}`, `${name}<kbd>${key}</kbd>`, () => on(k));
    this.tip = el('div', 'tip', '', root); this.prompt = btn(root, 'prompt', '', () => on('act')); this.toastBox = el('div', 'toast', '', root); this.toastBox.setAttribute('aria-live', 'polite');
    this.gz = el('div', 'gaze', '', root); this.swap = btn(this.gz, '', '', () => on('swap')); this.up = btn(this.gz, '', 'おきあがる<kbd>スペース</kbd>', () => on('up')); this.fin = btn(this.gz, 'fin', 'エンディングを見る<kbd>G</kbd>', () => on('ending')); this.quit = btn(this.gz, '', 'エンディングをとじる<kbd>スペース</kbd>', () => on('quit')); this.end = el('div', 'end', '', root); this.end.setAttribute('aria-live', 'polite');
    this.talk = el('div', 'talk', '<b></b><p></p><em>▼</em>', root); this.talk.addEventListener('click', () => this.next());
    this.card = el('div', 'card', '<small></small><p></p><div class="row"></div>', root);
    this.note = el('div', 'panel note', '<h2>おだい帳</h2><p class="sub"></p><ol></ol><div class="row"></div>', root); this.menu = el('div', 'panel menu', '<h2>メニュー</h2>', root);
    this.title = el('div', 'title', '<h1><span>は</span><span>な</span><span>し</span><span>の</span><span>た</span><span>ね</span></h1><p>粘土の島で、おしゃべりのたねを さがそう</p>', root); this.load = el('div', 'load', '<span>こねています</span><i><b></b></i>', root);
    this.snd = el('p', 'snd', '♪ どこかを押すと、おんがくが鳴ります', this.title);
    this.go = btn(this.title, 'go', 'あるきだす', () => on('start'));
    el('dl', 'how', '<div class="pc"><dt>クリック・WASD・← ↑ ↓ →</dt><dd>あるく</dd><dt>E・Enter</dt><dd>はなす・ひろう</dd><dt>右ドラッグ・ホイール</dt><dd>見まわす・ズーム</dd><dt>スペース</dt><dd>ぴょん</dd></div><div class="sp"><dt>タップ・長押し</dt><dd>あるく</dd><dt>2本指</dt><dd>見まわす・ズーム</dd></div>', this.title);
    btn(this.note.querySelector('.row'), 'main', 'おまかせで1つ', () => this.gacha()); btn(this.note.querySelector('.row'), '', 'とじる', () => this.close()); this.buildMenu();
  }
  buildMenu() {
    const range = (name, key) => { const l = el('label', 'range', `<span>${name}</span>`, this.menu), i = el('input', '', '', l); i.type = 'range'; i.min = 0; i.max = 1; i.step = 0.05; i.addEventListener('input', () => this.on('vol', key, +i.value)); return i; };
    this.bgm = range('おんがく', 'bgm'); this.se = range('こうかおん', 'se');
    const pick = (name, key, opts) => { const l = el('div', 'pick', `<span>${name}</span>`, this.menu), g = el('div', 'seg', '', l); return opts.map(([v, n]) => { const b = btn(g, '', n, () => this.on(key, v)); b.dataset.v = v; return b; }); };
    this.time = pick('時間', 'time', [['auto', 'ながれる'], ['0.12', '朝'], ['0.3', '昼'], ['0.5', '夕'], ['0.78', '夜']]); this.qual = pick('画質', 'quality', [['0', '軽い'], ['1', 'ふつう'], ['2', 'きれい']]);
    el('p', 'sub', '画質は、選ぶと読みこみ直します。H で画面の文字を消せます。M で消音。', this.menu); const row = el('div', 'row', '', this.menu); btn(row, 'main', 'もどる', () => this.close()); this.wipe = btn(row, 'quiet', 'はじめからにする', () => { if (this.wipe.dataset.sure) this.on('wipe'); else { this.wipe.dataset.sure = 1; this.wipe.textContent = 'ほんとうに消す'; setTimeout(() => { delete this.wipe.dataset.sure; this.wipe.textContent = 'はじめからにする'; }, 3500); } });
  }
  sync(s) { this.bgm.value = s.vol.bgm; this.se.value = s.vol.se; for (const b of this.time) b.setAttribute('aria-pressed', b.dataset.v === String(s.time)); for (const b of this.qual) b.setAttribute('aria-pressed', b.dataset.v === String(s.quality)); }
  progress(p) { this.load.querySelector('b').style.width = `${p * 100}%`; }
  mode(m) { document.body.dataset.mode = m; }
  get busy() { return this.talk.classList.contains('on') || this.card.classList.contains('on') || this.panel; }
  get panel() { return this.note.classList.contains('on') || this.menu.classList.contains('on'); }
  count(found, planted) { this.cnt.querySelector('b').textContent = found; const c = found - planted; this.cnt.querySelector('span').textContent = c > 0 ? `てもちの たね ${c}` : ''; }
  toast(t, ms = 3400) { this.toastBox.textContent = t; this.toastBox.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => this.toastBox.classList.remove('on'), ms); }
  sound(on) { this.snd.classList.toggle('on', on); }
  hint(t) { this.tip.textContent = t || ''; this.tip.classList.toggle('on', !!t); }
  ask(label, x, y) { const p = this.prompt; if (!label) { p.classList.remove('on'); this.label = null; return; } if (this.label !== label) { p.innerHTML = `<kbd>E</kbd>${label}`; this.label = label; } p.classList.add('on'); p.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`; }
  // k: 'sky' 'far' 'end'(エンディング中)。fin: エンディングを見られるか
  gaze(k, fin) { if (!k) { delete document.body.dataset.gaze; return; } document.body.dataset.gaze = k; const end = k === 'end'; this.swap.hidden = this.up.hidden = end; this.fin.hidden = end || !fin; this.quit.hidden = !end; if (end) this.toastBox.classList.remove('on'); else this.swap.innerHTML = `${k === 'sky' ? '遠くをながめる' : '空をながめる'}<kbd>E</kbd>`; }
  // エンディングの文字。1 文字ずつ、ぽこぽこと出す
  credit(c, big) { const e = this.end; if (!c) { e.classList.remove('on'); return; } const [head, lines, tail] = c; let n = 0; const wait = (d = 1) => `style="animation-delay:${((n += d) * 0.085).toFixed(2)}s"`; e.className = `end${big ? ' big' : ''}`; e.innerHTML = `<div>${head ? `<small>${head}</small>` : ''}${lines.map((l) => `<p>${[...l].map((x) => `<span ${wait()}>${x === ' ' ? '&nbsp;' : x}</span>`).join('')}</p>`).join('')}${tail ? `<small class="tail" ${wait(14)}>${tail}</small>` : ''}</div>`; void e.offsetWidth; e.classList.add('on'); }
  say(who, lines, done) { this.q = [...lines]; this.done = done; this.who = who; this.talk.querySelector('b').textContent = who.name; this.talk.classList.toggle('plain', !who.name); this.talk.classList.add('on'); this.next(true); }
  next(first) {
    const p = this.talk.querySelector('p');
    if (!first && this.typing) { p.textContent = this.typing; this.typing = null; return; }
    if (!this.q.length) { this.talk.classList.remove('on'); const d = this.done; this.done = null; d?.(); return; }
    this.typing = this.q.shift(); this.at = 0; this.tw = 0; p.textContent = ''; this.on('line', this.who);
  }
  update(dt) { if (!this.typing) return; this.tw += dt * 26; const p = this.talk.querySelector('p'); while (this.at < this.tw && this.typing) { this.at++; p.textContent = this.typing.slice(0, this.at); if (this.at % 2 && /[^\s、。……]/.test(this.typing[this.at - 1] || '')) this.on('blip', this.who); if (this.at >= this.typing.length) this.typing = null; } this.talk.classList.toggle('more', !this.typing); }
  topic(name, ask, buttons, done) { const c = this.card; c.querySelector('small').textContent = name; c.querySelector('p').textContent = ask; const row = c.querySelector('.row'); row.innerHTML = ''; buttons.forEach(([n, f, main]) => btn(row, main ? 'main' : '', n, f)); this.cardDone = done; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); }
  shut() { this.card.classList.remove('on'); const d = this.cardDone; this.cardDone = null; d?.(); }
  gacha() { const got = FLOWERS.filter((f) => this.planted?.[f.id] === 2).map((f) => [f.name, f.ask]), all = [...got, ...MORE.map((m) => ['おまかせ', m])]; let k; do k = Math.floor(Math.random() * all.length); while (all.length > 1 && all[k][1] === this.last); this.last = all[k][1]; this.close(true); this.on('open'); this.topic(...all[k], [['つぎのお題', () => this.gacha()], ['とじる', () => this.shut(), true]]); }
  open(which, seeds) {
    this.close(true); this.planted = seeds; const p = this[which]; p.classList.add('on'); this.on('open');
    if (which === 'note') { const ol = p.querySelector('ol'); ol.innerHTML = ''; let n = 0; FLOWERS.forEach((f) => { const ok = seeds[f.id] === 2; n += ok; const li = el('li', ok ? '' : 'none', '', ol); if (ok) btn(li, '', `<small>${f.name}</small>${f.ask}`, () => { this.close(true); this.topic(f.name, f.ask, [['おだい帳へ', () => { this.shut(); this.open('note', seeds); }], ['とじる', () => this.shut(), true]]); }); else li.textContent = '?'; }); p.querySelector('.sub').textContent = n ? 'えらぶと、大きく出します。' : 'たねを植えて花が咲くと、ここにお題がふえます。「おまかせ」は、いつでも使えます。'; }
  }
  close(quiet) { const was = this.panel; this.note.classList.remove('on'); this.menu.classList.remove('on'); if (was && !quiet) this.on('close'); }
}
