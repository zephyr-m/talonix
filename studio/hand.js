// Лапа Talonix: три пальца вперёд, один назад. Свои единицы: 1 = 2,24 см. Хватает вдоль +Z, «перёд» лапы — +Y.
import * as T from 'three';
import {PARTS, DATA} from './hand-data.js';
const RAD = Math.PI / 180, V = (x, y, z) => new T.Vector3(x, y, z);
const mul = (a, ...b) => b.reduce((m, x) => m.multiply(x), a.clone()), tr = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), rx = a => new T.Matrix4().makeRotationX(a * RAD), rz = a => new T.Matrix4().makeRotationZ(a * RAD);
const SEG = {a: [1.45, .47, .41], b: [1.15, .42, .36], c: [1, .37, .33]}, ROOT = [[-52, .86, 2.72], [0, .96, 2.8], [52, .86, 2.72], [180, .86, 2.55]].map(([a, r, z]) => mul(rz(a), tr(0, r, z))); // фаланга: длина, полуширина в начале и в конце
const lerp = (x, p) => { let i = 1; while (i < p.length - 1 && x > p[i][0]) i++; const [a, b] = p[i - 1], [c, d] = p[i]; return b + (d - b) * Math.min(1, Math.max(0, (x - a) / (c - a))); };

// сгиб пальца 0…100: лапа раскрыта → когти сошлись (50) → сжата. Углы суставов от основания к когтю
const PATH = [[[-88, 12, 12, 14], [-62.8, 54.5, 43.8, 14.7], [-71.8, 58.1, 67.2, 43.7]], [[-90, 12, 12, 14], [-63.4, 57.8, 45, 12], [-69, 60.8, 67.8, 42.1]], [[-88, 12, 12, 14], [-62.8, 54.5, 43.8, 14.7], [-71.8, 58.1, 67.2, 43.7]], [[-86, 10, 12], [-36.4, 40.6, 13.1], [-76.9, 64.9, 64.3]]];
export const curl = (k, v) => PATH[k][0].map((_, j) => lerp(v, PATH[k].map((p, i) => [i * 50, p[j]])));
export const DISC = {r: 4.4, at: [0, 5.2], wrist: 0, shut: [[-83.5, 31.5, 39.9, 35.3], [-83.5, 32.3, 41.6, 36.9], [-83.5, 31.5, 39.9, 35.3], [-63.7, 22.7, 21.8]], open: [[-96.7, 23.9, 37.2, 36.9], [-97.5, 24.4, 39, 39.1], [-96.7, 23.9, 37.2, 36.9], [-78, 13, 22]]}; // хват шайбы кончиками когтей, посчитан под её диаметр
export const PIVOT = .5; // центр запястья над фланцем

export function makeHand(m) {
  const tip = new T.Group(), palm = new T.Group(); tip.add(palm); palm.rotation.order = 'YXZ';
  const raw = Uint8Array.from(atob(DATA), c => c.charCodeAt(0)), part = {};
  for (const p of PARTS) { const q = new Uint16Array(raw.buffer, p.o, p.v * 3), ix = new Uint16Array(raw.buffer, p.o + p.v * 6, p.t * 3), n = new Int8Array(raw.buffer, p.o + p.v * 6 + p.t * 6, p.v * 3), pos = new Float32Array(p.v * 3); for (let i = 0; i < pos.length; i++) pos[i] = p.lo[i % 3] + q[i] / 65535 * (p.hi[i % 3] - p.lo[i % 3]); part[p.n] = {pos, ix, n}; }
  const geo = (g, x = 0) => { g.translate(x, 0, 0); return {pos: g.attributes.position.array, ix: g.index.array, n: g.attributes.normal.array.map(v => v * 127)}; }, cyl = (r, h, x) => geo(new T.CylinderGeometry(r, r, h, 18).rotateZ(Math.PI / 2), x);
  for (const [k, w] of [['a', .47], ['b', .42], ['c', .37], ['claw', .33]]) { part[k + 'h'] = geo(new T.SphereGeometry(w * .86, 26, 18)); part[k + 'x'] = [cyl(w * .3, .05, w + .06), cyl(w * .3, .05, -w - .06)]; part[k + 'e'] = [cyl(w * .14, .02, w + .085), cyl(w * .14, .02, -w - .085)]; }
  const bones = [], bag = new Map(), bone = () => { const b = new T.Bone(); b.matrixAutoUpdate = false; palm.add(b); bones.push(b); return bones.length - 1; };
  const put = (mt, name, b, dz = 0) => [part[name]].flat().forEach(p => { if (!bag.has(mt)) bag.set(mt, []); bag.get(mt).push([p, b, dz]); });
  const b0 = bone(); put(m.bone, 'foot', b0); put(m.scale, 'fscute', b0); put(m.steel, 'fring', b0); put(m.pad, 'fpad', b0);
  const F = ROOT.map((M, f) => { const segs = [...(f < 3 ? 'abc' : 'bc')], ids = segs.map(n => { const b = bone(); put(m.bone, n, b); put(m.scale, n + 's', b); put(m.pad, n + 'p', b); put(m.ball, n + 'h', b); put(m.steel, n + 'x', b); put(m.pad, n + 'e', b); return b; });
    const e = bone(); put(m.horn, 'claw', e); put(m.ball, 'clawh', e); put(m.steel, 'clawx', e); put(m.pad, 'clawe', e); return {M, segs: segs.map(n => SEG[n]), ids: [...ids, e], N: []}; });
  const sk = new T.Skeleton(bones, bones.map(() => new T.Matrix4()));
  const place = (g, mt, to) => { const x = new T.Mesh(g, mt); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; to.add(x); return x; };
  for (const [mt, list] of bag) { // всё одного материала — одна деталь
    const nv = list.reduce((s, l) => s + l[0].pos.length / 3, 0), ni = list.reduce((s, l) => s + l[0].ix.length, 0), P = new Float32Array(nv * 3), N = new Int8Array(nv * 3), I = new Uint32Array(ni), S = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4); let o = 0, k = 0;
    for (const [p, b, dz] of list) { const c = p.pos.length / 3; P.set(p.pos, o * 3); N.set(p.n, o * 3); for (let i = o; i < o + c; i++) { P[i * 3 + 2] += dz; S[i * 4] = b; W[i * 4] = 255; } for (const i of p.ix) I[k++] = i + o; o += c; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3, true)); g.setAttribute('skinIndex', new T.BufferAttribute(S, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); g.setIndex(new T.BufferAttribute(I, 1));
    const x = new T.SkinnedMesh(g, mt); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; x.bind(sk, new T.Matrix4()); palm.add(x);
  }
  place(new T.SphereGeometry(.98, 48, 24), m.ball, palm).position.z = -.52;
  // сухожилия: гладкие трубки через точки
  const RN = 7, a = V(), b = V(), c = V();
  const cord = (mesh, pts, r, side) => { const n = pts.length * 3, g = mesh.geometry, q = new T.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n); let p = g.attributes.position;
    if (!p) { g.setAttribute('position', p = new T.BufferAttribute(new Float32Array((n + 1) * RN * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array((n + 1) * RN * 3), 3)); const ix = []; for (let i = 0; i < n; i++) for (let k = 0; k < RN; k++) { const e = i * RN + k, f = i * RN + (k + 1) % RN; ix.push(e, f, e + RN, f, f + RN, e + RN); } g.setIndex(ix); }
    const A = p.array, B = g.attributes.normal.array; let o = 0;
    q.forEach((w, i) => { a.subVectors(q[Math.min(n, i + 1)], q[Math.max(0, i - 1)]).normalize(); b.crossVectors(a, side).normalize(); c.crossVectors(b, a); for (let k = 0; k < RN; k++) { const t = k * 2 * Math.PI / RN, x = Math.cos(t), y = -Math.sin(t); for (const e of ['x', 'y', 'z']) { const v = b[e] * x + c[e] * y; B[o] = v; A[o++] = w[e] + v * r; } } });
    p.needsUpdate = g.attributes.normal.needsUpdate = true; };
  const mk = to => place(new T.BufferGeometry(), m.tendon, to); F.forEach(f => f.cords = [mk(palm), mk(palm), mk(palm), mk(palm)]); const stay = Array.from({length: 6}, () => mk(tip));
  for (const s of [-1, 1]) for (const y of [-.07, .07]) cord(mk(palm), [[.4, .95], [.8, .8], [1.3, .7], [1.9, .75], [2.3, .84]].map(([z, r]) => V(s * r, y, z)), .045, V(0, 1, 0)); // тросы по бокам цевки
  let was = '', wasW = '';
  function set(ang, w) { // ang — углы суставов по пальцам, w — запястье: вперёд-назад и вбок, градусы
    const kw = w.join(); if (kw != wasW) { wasW = kw; palm.rotation.set(w[0] * RAD, w[1] * RAD, 0); palm.position.set(0, 0, .52).applyEuler(palm.rotation); palm.position.z += PIVOT; palm.updateMatrix();
      stay.forEach((s, i) => { const t = (60 * i + 30) * RAD, x = Math.cos(t), y = Math.sin(t), e = V(x * .93, y * .84, .12).applyMatrix4(palm.matrix), f = V(x * 1.5, y * 1.5, -.12), h = e.clone().lerp(f, .5), z = V(0, 0, PIVOT), d = h.clone().sub(z), l = d.length(); if (l < 1.12) h.copy(z).addScaledVector(d, 1.12 / l); cord(s, [e, h, f], .036, V(-y, x, 0)); }); }
    const ka = JSON.stringify(ang); if (ka == was) return; was = ka;
    F.forEach((f, k) => { const A = ang[k], S = f.segs, N = f.N = []; let M = f.M; A.forEach((r, i) => { M = mul(M, rx(r)); N.push(M); bones[f.ids[i]].matrix.copy(M); if (i < S.length) M = mul(M, tr(0, 0, S[i][0])); });
      const side = V(1, 0, 0).transformDirection(f.M);
      [1, -1].forEach((q, u) => [-.075, .075].forEach((dx, j) => { const P = [V(dx, q * .43, -.32).applyMatrix4(mul(f.M, rx(A[0] * .5)))]; // разгибатель сверху, сгибатель снизу: в суставах их видно
        A.forEach((r, i) => { const w0 = i < S.length ? S[i][1] : .33, w1 = i < S.length ? S[i][2] : .3, L = i < S.length ? S[i][0] : .6; P.push(V(dx, q * w0 * .97, 0).applyMatrix4(mul(N[i], rx(-r * .5)))); for (const z of i < S.length ? [.22, .5, .8] : [.4]) P.push(V(dx, q * (w0 + (w1 - w0) * z) * .9, z * L).applyMatrix4(N[i])); });
        cord(f.cords[u * 2 + j], P, .036, side); })); });
  }
  const spots = () => { palm.updateWorldMatrix(true, false); return [V(0, 0, 0), V(-.9, 0, 2.6), V(.9, 0, 2.6), ...F.flatMap(f => [...f.N.map(M => V(0, 0, 0).applyMatrix4(M)), V(0, -.99, 1.22).applyMatrix4(f.N[f.N.length - 1])])].map(p => p.applyMatrix4(palm.matrixWorld)); }; // опорные точки в мире
  return {tip, palm, set, spots};
}
