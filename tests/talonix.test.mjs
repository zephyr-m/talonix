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
