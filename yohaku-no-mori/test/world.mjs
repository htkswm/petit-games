// 地形と会話の点検。実行: node test/world.mjs
import { START, LAMPS, PLACES, SEATS, GATE, push } from '../src/land.js';
import { BOOKS, MORE, SAY } from '../src/words.js';

let ng = 0; const ok = (c, t) => { if (!c) ng++; console.log(`${c ? 'ok' : 'NG'}  ${t}`); };
const S = 0.3, key = (i, j) => i * 10000 + j;
// 歩ける所を、START から塗りひろげる
function walk(f) { const seen = new Map(), q = [[Math.round(START.x / S), Math.round(START.z / S)]]; seen.set(key(...q[0]), q[0]); while (q.length) { const [i, j] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = [i + a, j + b], k = key(...n); if (seen.has(k)) continue; const x = n[0] * S, z = n[1] * S, [px, pz] = push(x, z, f); if (Math.hypot(px - x, pz - z) > 0.02) continue; seen.set(k, n); q.push(n); } } return [...seen.values()].map(([i, j]) => [i * S, j * S]); }
const near = (cells, x, z) => cells.reduce((m, c) => Math.min(m, Math.hypot(c[0] - x, c[1] - z)), 1e9), can = (cells, id) => { const l = LAMPS.find((q) => q.id === id); return near(cells, l.x, l.z); };

const none = walk({}), stag = walk({ stag: true }), whole = walk({ stag: true, whole: true }), cat = walk({ stag: true, whole: true, cat: true }), all = walk({ stag: true, whole: true, cat: true, gate: true });
console.log('歩ける広さ m2:', [none, stag, whole, cat, all].map((c) => Math.round(c.length * S * S)).join(' → '));
ok(near(none, 0, -6) > 4, '鹿が起きるまで、北へは行けない'); ok(near(none, 0, 2.6) < 5, '枯れ木のろうそくに手がとどく'); ok(near(stag, 0, -8) < 0.5, '鹿が去ると、分かれ道へ行ける');
ok(['h1', 'h2', 'h3'].every((i) => can(stag, i) < 2.4), '広間の燭台 3 つに手がとどく'); ok(['e1', 'e2', 'e3'].every((i) => can(stag, i) < 2.4), '本棚の燭台 3 つに手がとどく');
ok(near(stag, -26.8, -10.6) > 2, '水の上は、まだ歩けない'); ok(near(whole, -26.8, -10.6) < 0.5, '広間がもどると、水の上を歩ける'); ok(near(whole, 24.4, -19.4) > 5 && near(whole, 13.6, -19) > 5, '魚と窓のある森は、まだ見つからない'); ok(can(cat, 'fish') < 2.4 && can(cat, 'window') < 2.9, '猫が本棚を開けると、魚と窓のある森へ行ける'); ok(near(stag, 0, GATE.z - 3) > 2, '門は、まだ閉じている'); ok(near(all, 0, GATE.z - 3) < 0.6, '門が開くと、丘へ行ける');
for (const l of LAMPS) if (!/^s\d$/.test(l.id)) { const d = near(all, l.x, l.z), r = { big: 3.6, piano: 3.2, window: 3.2 }[l.id] ?? 2.7; if (d > r - 0.3) ok(false, `灯り ${l.id} に手がとどかない (${d.toFixed(2)} m)`); }
for (const p of PLACES) { const d = near(all, p.x, p.z); if (d > 1.9) ok(false, `本 ${p.id} に手がとどかない (${d.toFixed(2)} m)`); if (!BOOKS[p.id]) ok(false, `本 ${p.id} のことばがない`); } for (const s of SEATS) if (near(all, s.x, s.z) > 1.3) ok(false, `席 ${s.id} に近づけない`);
ok(PLACES.length === Object.keys(BOOKS).length, `本は ${PLACES.length} 冊。ぜんぶ置いてある`); const Q = [...Object.values(BOOKS).flatMap((b) => [b.tomo, b.more]), ...MORE]; ok(new Set(Q).size === Q.length, `お題は ${Q.length} 個。かぶりなし`); ok(Object.values(BOOKS).every((b) => b.text.every((t) => t.length <= 26)), '本の文は、1 行 26 字まで'); ok(Object.values(SAY).filter(Array.isArray).flat().every((t) => t.length <= 48), 'トモのことばは、48 字まで');
console.log(ng ? `\n${ng} 件、直すところがあります` : '\nぜんぶ通りました'); process.exit(ng ? 1 : 0);
