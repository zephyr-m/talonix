// Спокойная кисть Talonix: три одинаковых пальца по кругу, по три фаланги, к кончику чуть тоньше. 1 = 2,24 см, хватает вдоль +Z.
import * as T from 'three';
import * as FULL from './calm-data.js';
const RAD = Math.PI / 180, V = (x, y, z) => new T.Vector3(x, y, z), LS = [1.42, 1.18, 1.12], WS = [.72, .655, .595]; // длина фаланг и их полуширина в начале

const mul = (a, ...b) => b.reduce((m, x) => m.multiply(x), a.clone()), tr = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), rx = a => new T.Matrix4().makeRotationX(a * RAD), rz = a => new T.Matrix4().makeRotationZ(a * RAD);
const PIVOT = .5; // центр запястья над фланцем
// сгиб 0…100: раскрыта → пальцы сошлись (50) → сжата. Три угла на палец; путь подобран так, чтобы пальцы не цепляли друг друга
const PATH = [[0, [-86, 8, 8]], [50, [0, 16, 14]], [75, [-44, 54, 48]], [100, [-36, 88, 79]]];
// сужение к кончику: 31 % — форма, как она запечена; 0 — палец ровный. Полуширина фаланг и кончика при сужении t
export const TAPER = 31; const W0 = [...WS, .5], wide = t => W0.map(w => W0[0] - (W0[0] - w) * t / TAPER);
// фаланга i с новым сужением: поперёк масштаб едет плавно, вдоль лунки остаются круглыми под свой шар, длина та же
export function reshape(i, t, P0, N0, P1, N1) {
  const w = wide(t), a = w[i] / W0[i], b = w[i + 1] / W0[i + 1], L = LS[i], d = (b - a) / L;
  for (let o = 0; o < P0.length; o += 3) { const x = P0[o], y = P0[o + 1], z = P0[o + 2], u = Math.min(1, Math.max(0, z / L)), f = a + (b - a) * u, e = u * u * (3 - 2 * u), g0 = z * a, g1 = L - (L - z) * b, dg = a + (b - a) * e + (g1 - g0) * 6 * u * (1 - u) / L;
    P1[o] = x * f; P1[o + 1] = y * f; P1[o + 2] = g0 + (g1 - g0) * e;
    const nx = N0[o] / f, ny = N0[o + 1] / f, nz = (N0[o + 2] - (u > 0 && u < 1 ? d : 0) * (x * nx + y * ny)) / dg, l = 127 / Math.hypot(nx, ny, nz); N1[o] = nx * l; N1[o + 1] = ny * l; N1[o + 2] = nz * l; }
}
// углы для нового сужения: подушечка остаётся на том же месте, поэтому хват не меняется; наклон чуть уступает, если иначе сустав выгнулся бы назад
export function regrip(q, t) { if (t == TAPER) return q; for (let d = 0; d < 40; d++) for (const s of [d, -d]) { const p = bend(q, t, s); if (p[1] >= 6 && p[2] >= 4) return p; } return bend(q, t, 0); }
function bend(q, t, add) {
  const R = a => a * RAD, w = wide(t), T0 = R(q[0] + q[1] + q[2]), T = T0 + R(add), z = .7, u = z / LS[2], a = w[2] / W0[2], b = w[3] / W0[3], e = u * u * (3 - 2 * u), g = z * a + (LS[2] - (LS[2] - z) * b - z * a) * e, y0 = -(W0[2] + (W0[3] - W0[2]) * u), y1 = y0 * (a + (b - a) * u);
  const s1 = R(q[0]), s2 = R(q[0] + q[1]), Y = -LS[0] * Math.sin(s1) - LS[1] * Math.sin(s2) + y0 * Math.cos(T0) - z * Math.sin(T0) - y1 * Math.cos(T) + g * Math.sin(T), Z = LS[0] * Math.cos(s1) + LS[1] * Math.cos(s2) + y0 * Math.sin(T0) + z * Math.cos(T0) - y1 * Math.sin(T) - g * Math.cos(T);
  const c = Math.min(1, Math.max(-1, (Y * Y + Z * Z - LS[0] ** 2 - LS[1] ** 2) / (2 * LS[0] * LS[1]))), k = Math.acos(c), h = Math.atan2(-Y, Z) - Math.atan2(LS[1] * Math.sin(k), LS[0] + LS[1] * c); return [h / RAD, k / RAD, (T - h - k) / RAD];
}
// толстые ровные пальцы сжимаются не до конца, иначе упёрлись бы друг в друга
export const pathFor = t => { const w = PATH.map(([k, q]) => [k, k ? regrip(q, t) : q]), s = 1 - .36 * Math.max(0, 1 - t / TAPER); w[3][1] = w[3][1].map((v, i) => w[2][1][i] + (v - w[2][1][i]) * s); return w; };
export function unpack({PARTS, DATA}) { // разложить упакованные формы
  const raw = Uint8Array.from(atob(DATA), c => c.charCodeAt(0)), part = {};
  for (const p of PARTS) { const q = new Uint16Array(raw.buffer, p.o, p.v * 3), ix = new Uint16Array(raw.buffer, p.o + p.v * 6, p.t * 3), n = new Int8Array(raw.buffer, p.o + p.v * 6 + p.t * 6, p.v * 3), pos = new Float32Array(p.v * 3); for (let i = 0; i < pos.length; i++) pos[i] = p.lo[i % 3] + q[i] / 65535 * (p.hi[i % 3] - p.lo[i % 3]); part[p.n] = {pos, ix, n}; }
  return part;
}
let full = null;

export function makeHand(m, shapes) {
  const part = shapes ? unpack(shapes) : full ??= unpack(FULL);
  const count = 3; let way = PATH; const curl = (k, v) => { let i = 1; while (i < 3 && v > way[i][0]) i++; const [a, p] = way[i - 1], [b, q] = way[i], u = Math.min(1, Math.max(0, (v - a) / (b - a))); return p.map((x, j) => x + (q[j] - x) * u); };
  const same = a => Array.from({length: count}, () => a), DISC = {r: 4.4, at: [0, 4.41], wrist: 0, shut: same([-42.6, 27.7, 17.4]), open: same([-65.6, 36.3, 26.6])}; // хват шайбы внутренними гранями кончиков
  const tip = new T.Group(), palm = new T.Group(); tip.add(palm); palm.rotation.order = 'YXZ';
  WS.forEach((w, i) => { const g = new T.SphereGeometry(w * .915, 36, 26); part['knee' + i] = {pos: g.attributes.position.array, ix: g.index.array, n: g.attributes.normal.array.map(v => v * 127)}; });
  const bones = [], bag = new Map(), bone = () => { const b = new T.Bone(); b.matrixAutoUpdate = false; palm.add(b); bones.push(b); return bones.length - 1; };
  const put = (mt, name, b, dz = 0) => { if (!bag.has(mt)) bag.set(mt, []); bag.get(mt).push([part[name], b, dz]); };
  const b0 = bone(); put(m.calm, 'hub3', b0); put(m.pad, 'hubp', b0);
  const F = Array.from({length: count}, (_, k) => { const ids = LS.map((_, i) => { const b = bone(); put(m.calm, 'p' + (i + 1), b); put(m.ball, 'knee' + i, b); return b; }); put(m.pad, 'pad', ids[2]); return {M: mul(rz(360 / count * k), tr(0, 1.28, 1.55)), ids, N: []}; });
  const sk = new T.Skeleton(bones, bones.map(() => new T.Matrix4()));
  const place = (g, mt, to) => { const x = new T.Mesh(g, mt); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; to.add(x); return x; };
  const soft = []; for (const [mt, list] of bag) { // всё одного материала — одна деталь
    const nv = list.reduce((s, l) => s + l[0].pos.length / 3, 0), ni = list.reduce((s, l) => s + l[0].ix.length, 0), P = new Float32Array(nv * 3), N = new Int8Array(nv * 3), I = new Uint32Array(ni), S = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4); let o = 0, k = 0;
    const jobs = []; for (const [p, b, dz] of list) { const c = p.pos.length / 3, nm = Object.keys(part).find(n => part[n] == p); if (nm != 'hub3' && nm != 'hubp') jobs.push([nm, p, o]); P.set(p.pos, o * 3); N.set(p.n, o * 3); for (let i = o; i < o + c; i++) { P[i * 3 + 2] += dz; S[i * 4] = b; W[i * 4] = 255; } for (const i of p.ix) I[k++] = i + o; o += c; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3, true)); g.setAttribute('skinIndex', new T.BufferAttribute(S, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); g.setIndex(new T.BufferAttribute(I, 1));
    const x = new T.SkinnedMesh(g, mt); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; x.bind(sk, new T.Matrix4()); palm.add(x); if (jobs.length) soft.push([g, P, N, jobs]);
  }
  const SHUT = DISC.shut[0], OPEN = DISC.open[0]; let thin = TAPER;
  place(new T.SphereGeometry(.98, 48, 24), m.ball, palm).position.z = -.52;
  // сухожилия: гладкие трубки через точки
  const RN = 7, a = V(), b = V(), c = V();
  const cord = (mesh, pts, r, side) => { const n = pts.length * 3, g = mesh.geometry, q = new T.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n); let p = g.attributes.position;
    if (!p) { g.setAttribute('position', p = new T.BufferAttribute(new Float32Array((n + 1) * RN * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array((n + 1) * RN * 3), 3)); const ix = []; for (let i = 0; i < n; i++) for (let k = 0; k < RN; k++) { const e = i * RN + k, f = i * RN + (k + 1) % RN; ix.push(e, f, e + RN, f, f + RN, e + RN); } g.setIndex(ix); }
    const A = p.array, B = g.attributes.normal.array; let o = 0;
    q.forEach((w, i) => { a.subVectors(q[Math.min(n, i + 1)], q[Math.max(0, i - 1)]).normalize(); b.crossVectors(a, side).normalize(); c.crossVectors(b, a); for (let k = 0; k < RN; k++) { const t = k * 2 * Math.PI / RN, x = Math.cos(t), y = -Math.sin(t); for (const e of ['x', 'y', 'z']) { const v = b[e] * x + c[e] * y; B[o] = v; A[o++] = w[e] + v * r; } } });
    p.needsUpdate = g.attributes.normal.needsUpdate = true; };
  const stay = Array.from({length: 6}, () => place(new T.BufferGeometry(), m.tendon, tip));
  let was = '', wasW = '';
  function set(ang, w) { // ang — углы суставов по пальцам, w — запястье: вперёд-назад и вбок, градусы
    const kw = w.join(); if (kw != wasW) { wasW = kw; palm.rotation.set(w[0] * RAD, w[1] * RAD, 0); palm.position.set(0, 0, .52).applyEuler(palm.rotation); palm.position.z += PIVOT; palm.updateMatrix();
      stay.forEach((s, i) => { const t = (60 * i + 30) * RAD, x = Math.cos(t), y = Math.sin(t), e = V(x * 1.36, y * 1.36, .12).applyMatrix4(palm.matrix), f = V(x * 1.55, y * 1.55, -.12), h = e.clone().lerp(f, .5), z = V(0, 0, PIVOT), d = h.clone().sub(z), l = d.length(); if (l < 1.12) h.copy(z).addScaledVector(d, 1.12 / l); cord(s, [e, h, f], .036, V(-y, x, 0)); }); }
    const ka = JSON.stringify(ang); if (ka == was) return; was = ka;
    F.forEach((f, k) => { let M = f.M; f.N = ang[k].map((a, i) => { const N = mul(M, rx(a)); M = mul(N, tr(0, 0, LS[i])); bones[f.ids[i]].matrix.copy(N); return N; }); });
  }
  const bare = v => stay.forEach(x => { x.visible = v; }); // тяги запястья: под рукавом их не видно
  const loose = far => F.forEach(f => f.N.forEach((N, i) => bones[f.ids[i]].matrix.copy(N).multiply(far[i] == null ? new T.Matrix4().makeScale(0, 0, 0) : tr(0, 0, far[i])))); // разобранная кисть: насколько фаланги отведены вдоль пальца, null — ещё не принесли
  function taper(t) { if (t == thin) return; thin = t; const w = wide(t);
    for (const [g, P, N, jobs] of soft) { for (const [nm, p, o] of jobs) { const n = p.pos.length, P1 = P.subarray(o * 3, o * 3 + n); if (nm.startsWith('knee')) { const i = +nm[4], f = w[i] / W0[i]; for (let j = 0; j < n; j++) P1[j] = p.pos[j] * f; } else reshape(nm == 'pad' ? 2 : nm[1] - 1, t, p.pos, p.n, P1, N.subarray(o * 3, o * 3 + n)); } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; }
    way = pathFor(t); DISC.shut = same(regrip(SHUT, t)); DISC.open = same(regrip(OPEN, t)); was = ''; }
  const spots = () => { palm.updateWorldMatrix(true, false); return [V(0, 0, 0), V(-1.6, 0, 1.2), V(1.6, 0, 1.2), ...F.flatMap(f => [V(0, .6, 0).applyMatrix4(f.N[1]), V(0, .6, 0).applyMatrix4(f.N[2]), V(0, 0, 1.12).applyMatrix4(f.N[2])])].map(p => p.applyMatrix4(palm.matrixWorld)); }; // опорные точки в мире
  return {tip, palm, set, taper, loose, bare, spots, curl, DISC, PIVOT, count};
}
