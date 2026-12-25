// Размеры студии совпадают с sizes.json, а пальцы не входят друг в друга при любом сужении.
import {registerHooks} from 'node:module'; import {readFileSync} from 'node:fs'; import test from 'node:test'; import assert from 'node:assert/strict';
registerHooks({resolve: (s, c, next) => s == 'three' ? {url: new URL('../studio/vendor/three.module.min.js', import.meta.url).href, format: 'module', shortCircuit: true} : next(s, c)});
const {reshape, pathFor, unpack} = await import('../studio/calm.js'), part = unpack(await import('../studio/calm-data.js')), R = Math.PI / 180, L = [1.42, 1.18, 1.12];

test('студия открывается с эталоном', () => {
  const sizes = JSON.parse(readFileSync(new URL('../sizes.json', import.meta.url))), src = readFileSync(new URL('../studio/arm.js', import.meta.url), 'utf8'), rows = [...src.match(/const FORM = \[([\s\S]*?)\n\];/)[1].matchAll(/\['(\w+)', '[^']*', ([^']*), '/g)];
  assert.equal(rows.length, 8); for (const [, k, n] of rows) assert.equal(+n.split(',')[3], sizes[k], k);
});

// три пальца одинаковы, поэтому каждый обязан остаться в своём секторе 120°
for (const t of [0, 10, 20, 31, 36, 50, 65]) test(`сужение ${t} %: пальцы не пересекаются`, () => {
  const S = L.map((_, i) => { const p = part['p' + (i + 1)], a = new Float32Array(p.pos.length); reshape(i, t, p.pos, p.n, a, new Float32Array(a.length)); return a; }), way = pathFor(t);
  for (let v = 0; v <= 100; v += 12.5) { let i = 1; while (i < 3 && v > way[i][0]) i++; const [a, p] = way[i - 1], [b, q] = way[i], g = p.map((x, j) => x + (q[j] - x) * (v - a) / (b - a)); let T = 0, y0 = 1.28, z0 = 1.55, gap = 9;
    for (let k = 0; k < 3; k++) { T += g[k] * R; const c = Math.cos(T), s = Math.sin(T); for (let o = 0; o < S[k].length; o += 3) gap = Math.min(gap, (y0 + S[k][o + 1] * c - S[k][o + 2] * s) * Math.sin(60 * R) - Math.abs(S[k][o]) / 2); y0 -= L[k] * s; z0 += L[k] * c; }
    assert.ok(gap > -.03, `сгиб ${v}: ${gap.toFixed(3)}`); }
});

test('расчёт: объём позвонка, масштаб и груз', async () => {
  const {calc, vertebra} = await import('../studio/calc.js'), SP = await import('../studio/spine.js'), P = {...JSON.parse(readFileSync(new URL('../sizes.json', import.meta.url))), chop: 100 / 3, n: 3, tips: 1};
  SP.use(P); const v = vertebra(P, 0).body.v; assert.ok(v > 560 && v < 665, `тело ${v}`); // без канавок случайные точки дают 665 см³
  const a = calc(P), b = calc(P, {k: .5}), c = calc(P, {k: .5, load: 500}); assert.ok(Math.abs(a.L - 175) < 1e-6); assert.ok(b.arm < a.arm / 4 && b.arm > a.arm / 8); // стенка не тоньшает, поэтому легче не ровно в 8 раз
  assert.ok(Math.abs(c.M - b.M - .5 * 9.81 * (b.L + 4.4 * 12 * .5 / 8.5 * 2.24) / 100) < 1e-6); assert.ok(c.torque > b.torque);
  const first = b.parts[0], all = b.parts.reduce((s, p) => s + p.pull, 0); assert.ok(all * first.lever / 100 >= b.M - 1e-6); // тросы держат момент у основания
});
