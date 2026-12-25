// Рука Talonix без студии: геометрия эталона, прямая и обратная задача, хват круглой вещи. Сантиметры, Y вверх.
import * as T from 'three';
import * as SP from './spine.js';
import {makeHand} from './calm.js';
const {PI, sin, cos, min, max, hypot} = Math, H = PI / 2, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => max(a, min(b, v));
export const P = {width: 21, end: 12, thick: 4, edge: 70, gap: 1, count: 35, hole: 5, taper: 36, chop: 100 / 3, n: 3, tips: 1};
const LS = [1.42, 1.18, 1.12];
export class Arm {
  constructor(skins, shapes, scale = .5) {
    SP.use(P); this.s = scale; this.hand = makeHand(skins, shapes); this.hand.taper(P.taper); this.u = SP.unit() * scale; this.hand.tip.scale.setScalar(this.u);
    const N = this.N = P.count; this.ends = [0, 1, 2].map(k => Math.round(N * (k + 1) / 3) - 1);
    this.maxB = this.ends.map((e, k) => { const f = k ? this.ends[k - 1] + 1 : 0; let m = 9; for (let d = 0; d < 12; d++) m = min(m, SP.limit(d * PI / 6, f, e)); return m * (e - f + 1); });
    this.at = V(0, P.width * .6 * scale, 0); this.q0 = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), V(0, 1, 0));
    this.b = new Float64Array(6).fill(.01); this.Pn = Array.from({length: N}, () => V()); this.Q = Array.from({length: N}, () => new T.Quaternion()); this.end = V(); this.eq = new T.Quaternion(); this.dir = V(); this.grab = V(); this.reach = 3.95; this.block = [];
    this.fk(this.b, true); this.L = N * (P.thick + P.gap) * scale;
  }
  fk(b, keep) {
    const s = this.s, p = V().copy(this.at), q = this.q0.clone(), dq = new T.Quaternion(), z = V(), ax = V(), g = P.gap / 2 * s, h = P.thick * s; let i = 0, low = 0;
    for (let k = 0; k < 3; k++) { const x = b[k * 2], y = b[k * 2 + 1], n = this.ends[k] - (k ? this.ends[k - 1] : -1), t = hypot(x, y); if (t < 1e-9) dq.identity(); else dq.setFromAxisAngle(ax.set(-y / t, x / t, 0), t / n);
      for (; i <= this.ends[k]; i++) { p.add(z.set(0, 0, g).applyQuaternion(q)); q.multiply(dq); p.add(z.set(0, 0, g + h / 2).applyQuaternion(q)); if (keep) { this.Pn[i].copy(p); this.Q[i].copy(q); } const r = SP.size(i) * .37 * s; low += max(0, r + .6 - p.y + (i < 3 ? -99 : 0)) / 3; for (const [c, w] of this.block) low += max(0, r + w - c.distanceTo(p)) / 2; p.add(z.set(0, 0, h / 2).applyQuaternion(q)); } }
    this.D = V(0, 0, 1).applyQuaternion(q); this.G = p.clone().addScaledVector(this.D, this.u * this.reach); this.low = low;
    if (keep) { this.end.copy(p); this.eq.copy(q); this.dir.copy(this.D); this.grab.copy(this.G); }
  }
  miss(b, goal, dir, wd, out) { this.fk(b); const e = 4 * this.s * 2; let n = 0; for (const c of 'xyz') out[n++] = (this.G[c] - goal[c]) / e * 3; if (dir) for (const c of 'xyz') out[n++] = (this.D[c] - dir[c]) * wd; out[n++] = this.low; for (let k = 0; k < 6; k++) out[n++] = b[k] * .03; for (let k = 0; k < 4; k++) out[n++] = (b[k] - b[k + 2]) * .02; return n; }
  lim(b) { for (let k = 0; k < 3; k++) { const t = hypot(b[k * 2], b[k * 2 + 1]), m = this.maxB[k] * .97; if (t > m) { b[k * 2] *= m / t; b[k * 2 + 1] *= m / t; } } return b; }
  solve(b, goal, dir, wd = 2, its = 8) {
    const r0 = new Float64Array(32), r1 = new Float64Array(32), J = Array.from({length: 6}, () => new Float64Array(32)); let lam = .01, n = this.miss(b, goal, dir, wd, r0), c = 0; for (let i = 0; i < n; i++) c += r0[i] ** 2;
    for (let it = 0; it < its; it++) { for (let k = 0; k < 6; k++) { const o = b[k]; b[k] = o + 1e-4; this.miss(b, goal, dir, wd, r1); b[k] = o; for (let i = 0; i < n; i++) J[k][i] = (r1[i] - r0[i]) / 1e-4; }
      const A = Array.from({length: 6}, (_, x) => Array.from({length: 7}, (_, y) => { let s = 0; if (y < 6) for (let i = 0; i < n; i++) s += J[x][i] * J[y][i]; else for (let i = 0; i < n; i++) s -= J[x][i] * r0[i]; return s + (x == y ? lam * (1 + s) : 0); }));
      for (let i = 0; i < 6; i++) { const d = A[i][i]; for (let y = i; y < 7; y++) A[i][y] /= d; for (let x = 0; x < 6; x++) if (x != i) { const f = A[x][i]; for (let y = i; y < 7; y++) A[x][y] -= f * A[i][y]; } }
      const t = Float64Array.from(b, (v, i) => v + clamp(A[i][6], -.5, .5)); this.lim(t); this.miss(t, goal, dir, wd, r1); let e = 0; for (let i = 0; i < n; i++) e += r1[i] ** 2;
      if (e < c) { const small = c - e < 1e-8; b.set(t); c = e; r0.set(r1); lam = max(1e-5, lam * .35); if (small) break; } else { lam *= 5; if (lam > 1e4) break; } }
    return c;
  }
  find(goal, dir, wd = 2, tries = 24) { let best = 1e9, to = null; for (let q = 0; q < tries; q++) { const b = Float64Array.from({length: 6}, (_, i) => q ? this.maxB[i >> 1] * .7 * sin(q * 37.7 + i * 11.3) : .05), c = this.solve(b, goal, dir, wd, 40); if (c < best) { best = c; to = b; } } this.cost = best; return to; }
  // насколько сжать пальцы, чтобы они легли на шар радиуса r (в единицах кисти), центр шара на оси в zc
  grip(r, zc) { const gap = v => { const a = this.hand.curl(0, v).map(x => x * PI / 180); let y = 1.28, z = 1.55, t = 0, m = 9; a.forEach((d, i) => { t += d; const w0 = [.72, .646, .576][i], w1 = [.646, .576, .468][i]; for (let k = i ? 0 : 6; k <= 12; k++) { const f = k / 12, yy = y - sin(t) * LS[i] * f, zz = z + cos(t) * LS[i] * f; m = min(m, hypot(yy, zz - zc) - (w0 + (w1 - w0) * f)); } y -= sin(t) * LS[i]; z += cos(t) * LS[i]; }); return m; }; let a = 0, b = 50; for (let i = 0; i < 40; i++) { const c = (a + b) / 2; if (gap(c) > r) a = c; else b = c; } return a; }
  shape(v, w = [0, 0]) { this.hand.set([0, 1, 2].map(k => this.hand.curl(k, Array.isArray(v) ? v[k] : v)), w); this.hand.tip.position.copy(this.end); this.hand.tip.quaternion.copy(this.eq); }
  // точки троса: грань j, отдел k (0..2) или кончик (k = 3)
  cord(k, j) { const s = this.s, out = [], qs = [], tip = k == 3, w = tip ? H + j * 2 * PI / 3 : SP.FACES[j], last = tip ? this.N - 1 : this.ends[k], th = SP.thin() / 2, put = (i, p, q, dz) => { const S = SP.size(i), a = tip ? S * (1 / Math.sqrt(3) - Math.sqrt(3) / 2 * P.chop / 100) - S * .024 * .8 : SP.inR(S) - SP.grooveR(S) * .9, o = tip ? 0 : (k - 1) * S * .028; out.push(V((a * cos(w) - o * sin(w)) * s, (a * sin(w) + o * cos(w)) * s, dz * s).applyQuaternion(q).add(p)); qs.push(q); };
    put(0, this.at, this.q0, 0); for (let i = 0; i <= last; i++) { put(i, this.Pn[i], this.Q[i], -th); put(i, this.Pn[i], this.Q[i], th); } return [out, qs]; }
}
export {SP, V, clamp};
