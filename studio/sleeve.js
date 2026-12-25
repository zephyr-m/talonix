// Рукав из тянущейся ткани: натянут по краям позвонков, между ними чуть западает, на внутренней стороне изгиба собирается складками.
import * as T from 'three';
import * as SP from './spine.js';
const PI = Math.PI, H = PI / 2, va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
export const CLOTHS = [null, {name: 'Тёмная ткань', color: '#33363b', sheen: '#7d8a96'}, {name: 'Светлая ткань', color: '#d9ddd6', sheen: '#ffffff'}];
let knit = null; function weave() { // трикотаж: столбики петель «ёлочкой»
  if (knit) return knit; const n = 64, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * 2 % 1, s = Math.abs(u - .5) * 2, v = (y / n * 2 + s * .5) % 1, h = Math.sin(u * PI) ** .6 * (.45 + .55 * Math.sin(v * PI)); d.set([255 * h, 255 * h, 255 * h, 255], (y * n + x) * 4); }
  knit = new T.DataTexture(d, n, n); knit.wrapS = knit.wrapT = T.RepeatWrapping; knit.magFilter = T.LinearFilter; knit.minFilter = T.LinearMipmapLinearFilter; knit.generateMipmaps = true; knit.anisotropy = 4; knit.needsUpdate = true; return knit; }
const mats = []; export const cloth = k => mats[k] ??= new T.MeshPhysicalMaterial({color: CLOTHS[k].color, roughness: .92, metalness: 0, sheen: .7, sheenRoughness: .5, sheenColor: CLOTHS[k].sheen, bumpMap: weave(), bumpScale: .45, side: T.DoubleSide});
// шестигранник позвонка, но углы ткань скругляет; ax — от 0 (позвонок) до 1 (круглая манжета)
const DIR = [], hex = f => { const t = ((f + H) % (PI / 3) + PI / 3) % (PI / 3) - PI / 6; return Math.min(1 / Math.cos(PI / 6 - Math.abs(t)), 1.125); };
export class Sleeve extends T.Mesh {
  constructor(seg = 48, mid = 3) { super(new T.BufferGeometry(), cloth(1)); this.seg = seg; this.mid = mid; this.castShadow = this.receiveShadow = true; this.frustumCulled = false; this.n = 0; }
  // at(i) → {p, q}: середина i-го позвонка; s — масштаб руки; from — начало рукава у основания
  fit(P, at, s = 1, from = null) {
    SP.use(P); const N = P.count, S = this.seg, M = this.mid, U = SP.unit() * s, he = SP.thin() / 2 * s, nom = (P.gap + 2 * SP.slack()) * s, CUFF = [[.02, .97, .35], [.1, .9, .7], [.2, .78, 1], [.29, .66, 1], [.33, .6, 1], [.3, .54, 1]], rings = 2 + N * (2 + M) - M + CUFF.length, need = rings * (S + 1) * 3;
    let g = this.geometry; if (this.n != rings) { this.n = rings; g.dispose(); g = this.geometry = new T.BufferGeometry(); for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(rings * (S + 1) * w), w)); const ix = []; for (let r = 0; r < rings - 1; r++) for (let j = 0; j < S; j++) { const e = r * (S + 1) + j; ix.push(e, e + 1, e + S + 1, e + 1, e + S + 2, e + S + 1); } g.setIndex(ix); }
    const A = g.attributes.position.array, B = g.attributes.normal.array, W = g.attributes.uv.array, off = .3 * s; let o = 0, dist = 0; const cs = Array.from({length: S + 1}, (_, j) => { const f = j / S * 2 * PI; return [Math.cos(f), Math.sin(f), hex(f)]; });
    const ring = (p, q, z, R, round, k = 1) => { cs.forEach(([x, y, h]) => { const r = (R * (h + (1.07 - h) * round)) * k + off; va.set(x * r, y * r, z).applyQuaternion(q).add(p); A[o++] = va.x; A[o++] = va.y; A[o++] = va.z; }); };
    const R = i => SP.inR(SP.size(i)) * s; const first = at(0), p0 = from ?? first.p.clone().add(vb.set(0, 0, -he - nom / 2).applyQuaternion(first.q)); ring(p0, first.q, -.02 * U, R(0), .2, 1.03); ring(p0, first.q, .12 * U, R(0), .1, 1.0);
    let prev = null; for (let i = 0; i < N; i++) { const {p, q} = at(i); const start = o + (i ? M * (S + 1) * 3 : 0); if (i) o = start; ring(p, q, -he, R(i), 0); const low = start;
      if (i) for (let j = 0; j <= S; j++) { const e = prev + j * 3, f = low + j * 3; va.set(A[e], A[e + 1], A[e + 2]); vb.set(A[f], A[f + 1], A[f + 2]); const d = va.distanceTo(vb) / nom, push = nom * (d < 1 ? -.025 + .15 * (1 - d) : -.025 - .02 * Math.min(1, d - 1)); // сжало — складка наружу, растянуло — ткань тоньше ложится
          vc.set(cs[j][0], cs[j][1], 0).applyQuaternion(q); for (let m = 0; m < M; m++) { const t = (m + 1) / (M + 1), w = 4 * t * (1 - t) * push, u = low - M * (S + 1) * 3 + m * (S + 1) * 3 + j * 3; A[u] = va.x + (vb.x - va.x) * t + vc.x * w; A[u + 1] = va.y + (vb.y - va.y) * t + vc.y * w; A[u + 2] = va.z + (vb.z - va.z) * t + vc.z * w; } }
      prev = o; ring(p, q, he, R(i), 0); }
    const last = at(N - 1); for (const [z, k, r] of CUFF) ring(last.p, last.q, he + SP.slack() * s + z * U, R(N - 1), r, k); // манжета у запястья
    const at3 = (v, r, j) => { const e = (r * (S + 1) + j) * 3; return v.set(A[e], A[e + 1], A[e + 2]); };
    for (let r = 0; r < rings; r++) { if (r) dist += at3(a, r, 0).distanceTo(at3(b, r - 1, 0)) * .5 + at3(a, r, S >> 1).distanceTo(at3(b, r - 1, S >> 1)) * .5; for (let j = 0; j <= S; j++) { at3(a, Math.min(rings - 1, r + 1), j).sub(at3(b, Math.max(0, r - 1), j)); at3(b, r, (j + 1) % S).sub(at3(c, r, (j + S - 1) % S)); b.cross(a).normalize(); const e = r * (S + 1) + j; B[e * 3] = b.x; B[e * 3 + 1] = b.y; B[e * 3 + 2] = b.z; W[e * 2] = j / S * 54; W[e * 2 + 1] = dist / s / 1.1; } }
    for (const k of ['position', 'normal', 'uv']) g.attributes[k].needsUpdate = true; this.rings = rings;
  }
  wear(k) { this.visible = k > 0; if (k) this.material = cloth(k); }
  roll(x) { const i = this.seg * 6, all = this.rings - 1, n = Math.round(all * x); this.geometry.setDrawRange((all - n) * i, n * i); } // натянут от кисти вниз на долю x
}
// сколько ткани уйдёт: длина и обхват внизу и вверху, см
export const pattern = P => { SP.use(P); const L = P.count * (P.thick + P.gap); return {L, low: 2 * PI * SP.inR(SP.size(0)) * 1.08, top: 2 * PI * SP.inR(SP.size(P.count - 1)) * 1.08}; };
