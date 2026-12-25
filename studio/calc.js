// Расчёт руки: пластик, вес, тросы, моторы, печать. Всё в сантиметрах и граммах, силы в ньютонах.
import * as SP from './spine.js';
import {reshape, unpack} from './calm.js';
import * as SHAPES from './calm-lite.js';
const G = 9.81, PI = Math.PI, LEN = [1.42, 1.18, 1.12], WIDE = [.72, .655, .595];
export const SET = {rho: 1.27, wall: .12, rate: 30, spool: .8, extra: 1.1, lift: 1.5, safe: 5}; // PETG г/см³; стенка 1,2 мм; г/ч; радиус катушки; крепёж; запас на подъём и трение; запас троса
// запечатанная сетка: объём через поток вдоль z (вертикальные стенки его не меняют) и площадь
function mesh(pos, ix) { let v = 0, s = 0; const n = ix ? ix.length : pos.length / 3; for (let t = 0; t < n; t += 3) { const [a, b, c] = [0, 1, 2].map(k => (ix ? ix[t + k] : t + k) * 3), ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; v += z * (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 6; s += Math.hypot(x, y, z) / 2; } return {v: Math.abs(v), s}; }
// тело вращения по замкнутому контуру [r, z]
function turned(p) { let v = 0, s = 0; p.forEach(([r, z], i) => { const [q, w] = p[(i + 1) % p.length]; v += PI / 3 * (r * r + r * q + q * q) * (w - z); s += PI * (r + q) * Math.hypot(q - r, w - z); }); return {v: Math.abs(v), s}; }
const arc = (r, z, a, b) => Array.from({length: 41}, (_, i) => { const t = a + (b - a) * i / 40; return [r * Math.sin(t), z + r * Math.cos(t)]; });
const sphere = r => ({v: 4 / 3 * PI * r ** 3, s: 4 * PI * r * r}), sum = l => l.reduce((a, b) => ({v: a.v + b.v, s: a.s + b.s}), {v: 0, s: 0});
export function vertebra(P, i) { // тело и шар i-го позвонка
  const d = SP.joint(i), h = P.thick, up = h / 2 + P.gap / 2, rs = d.ball + .04, g = SP.plate(SP.size(i), h, d.rim, false), disc = mesh(g.attributes.position.array); g.dispose();
  const ball = turned([...arc(d.ball, up, Math.asin(d.hole / d.ball), Math.acos(-(P.gap / 2) / d.ball)), [d.hole, h / 2]]), core = turned([[d.hole, h / 2], [d.rim, h / 2], [d.rim, -h / 2], ...arc(rs, -up, Math.acos(P.gap / 2 / rs), Math.asin(d.hole / rs))]);
  return {body: {v: disc.v + core.v, s: disc.s + core.s - 2 * PI * d.rim * h}, ball};
}
let shapes = null, handKey = '', handVal = null;
function hand(P) { // кисть: графит, шары, мягкие подушечки
  const k = P.taper; if (k != handKey) { handKey = k; shapes ??= unpack(SHAPES); const t = P.taper / 31, tip = .5, W0 = [...WIDE, tip], w = W0.map(x => W0[0] - (W0[0] - x) * t);
    const seg = LEN.map((_, i) => { const p = shapes['p' + (i + 1)], a = new Float32Array(p.pos.length); reshape(i, P.taper, p.pos, p.n, a, new Float32Array(a.length)); return mesh(a, p.ix); }), hub = shapes.hub3;
    handVal = {body: sum([mesh(hub.pos, hub.ix), ...seg, ...seg, ...seg]), ball: sum([sphere(.98), ...[0, 1, 2].flatMap(() => WIDE.map((_, i) => sphere(w[i] * .915)))])}; }
  const u = SP.unit(), to = q => ({v: q.v * u ** 3, s: q.s * u * u}); return {body: to(handVal.body), ball: to(handVal.ball)};
}
// P — размеры, k — масштаб руки, load — груз в кисти, г; fill — заполнение, доля
export function calc(P0, {k = 1, load = 0, fill = .15} = {}) {
  const P = {...P0}; for (const n of ['width', 'end', 'thick', 'gap', 'hole']) P[n] *= k; SP.use(P);
  const gram = q => { const w = Math.min(q.v, q.s * SET.wall); return SET.rho * (w + (q.v - w) * fill); }, N = P.count, step = P.thick + P.gap, L = N * step, u = SP.unit();
  const V = Array.from({length: N}, (_, i) => vertebra(P, i)), H = hand(P), body = V.map(q => gram(q.body)), balls = V.map(q => gram(q.ball)), base = gram(V[0].ball);
  const graphite = body.reduce((a, b) => a + b, 0) + gram(H.body), cyan = balls.reduce((a, b) => a + b, 0) + base + gram(H.ball), m = body.map((b, i) => (b + balls[i]) * SET.extra), mh = (gram(H.body) + gram(H.ball)) * SET.extra, arm = m.reduce((a, b) => a + b, 0) + mh;
  // рука вытянута вбок: момент в каждом суставе, Н·см
  const M = Array.from({length: N}, (_, i) => { let s = mh * (L + 2 * u - i * step) + load * (L + 4.4 * u - i * step); for (let j = i; j < N; j++) s += m[j] * ((j - i) * step + step / 2); return s * G / 1000; });
  const lever = i => SP.inR(SP.size(i)) - SP.grooveR(SP.size(i)) * .9, end = q => Math.round(N * (q + 1) / P.n) - 1, parts = []; let held = 0, travel = Array(P.n).fill(0);
  for (let q = P.n - 1; q >= 0; q--) { const a = q ? end(q - 1) + 1 : 0, b = end(q); let need = 0; for (let i = a; i <= b; i++) need = Math.max(need, M[i] / lever(i)); const T = Math.max(0, need - held); held += T; let lim = 9; for (let d = 0; d < 12; d++) lim = Math.min(lim, SP.limit(d * PI / 6, a, b)); const bend = lim * (b - a + 1); parts[q] = {from: a, to: b, pull: T, bend, lever: lever(a)}; }
  parts.forEach((p, q) => { let r = 0; for (let j = 0; j <= q; j++) r += parts[j].lever * parts[j].bend; p.travel = r; p.turns = r / (2 * PI * SET.spool); p.torque = p.pull * SET.lift * SET.spool / 100; });
  const pull = Math.max(...parts.map(p => p.pull)), cable = parts.reduce((s, p) => s + 3 * ((p.to + 1) * step + 40 * Math.max(.5, k)), 0) + 6 * (L + 40 * Math.max(.5, k)) + (P.tips ? 3 * L : 0);
  return {P, L, reach: L + 3.6 * u, graphite, cyan, arm, first: body[0] + balls[0], last: body[N - 1] + balls[N - 1], hand: mh, M: M[0] / 100, parts, pull, squeeze: held, cable, torque: Math.max(...parts.map(p => p.torque)), hours: (graphite + cyan) / SET.rate, span: Math.max(P.width, P.end), bodyG: body, ballG: balls};
}
