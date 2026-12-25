// Геометрия позвонка: те же формулы, что в студии руки. Размеры берутся из переданных настроек P.
import * as T from 'three';
let P = null; const fine = false; export const use = p => { P = p; };
const TAU = Math.PI * 2, H = Math.PI / 2;
const FACES = [-H, -H + TAU / 3, -H + 2 * TAU / 3];
function corners(side, chop) {
  const r = side / Math.sqrt(3), v = [0, 1, 2].map(i => new T.Vector2(r * Math.cos(H + i * TAU / 3), r * Math.sin(H + i * TAU / 3))), out = [];
  const c = Math.max(.004, chop / 100);
  v.forEach((a, i) => { out.push(a.clone().lerp(v[(i + 2) % 3], c), a.clone().lerp(v[(i + 1) % 3], c)); });
  return out;
}
const TIPS = [H, H + TAU / 3, H + 2 * TAU / 3], extra = () => P.tips ? 3 : 0;
const tipR = side => side * (1 / Math.sqrt(3) - Math.sqrt(3) / 2 * Math.max(.004, P.chop / 100)); // от центра до среза угла
const tipW = side => Math.min(side * .024, side * P.chop / 100 * .27); // полуширина канавки на срезе
const inR = side => side / (2 * Math.sqrt(3));
const grooveR = side => side * .03, grooveW = side => side * [0, .03, .031, .044][P.n]; // глубина и полуширина канавки
function outline(side, chop, groove) { // обход против часовой, углы слегка скруглены, в гранях канавки
  const c = corners(side, chop), pts = [], put = (tag, p) => { p.tag = tag; pts.push(p); }, f = Math.min(side * .014, side * Math.max(.004, chop / 100) * .4), n = c.length;
  for (let i = 0; i < n; i++) {
    const a = c[(i + n - 1) % n], b = c[i], d = c[(i + 1) % n], p = b.clone().add(a.clone().sub(b).setLength(f)), q = b.clone().add(d.clone().sub(b).setLength(f));
    for (let K = fine ? 4 : 2, k = 0; k <= K; k++) { const t = k / K; put((k < K / 2) == (i % 2 == 1) ? 2 : 1, new T.Vector2((1 - t) ** 2 * p.x + 2 * t * (1 - t) * b.x + t * t * q.x, (1 - t) ** 2 * p.y + 2 * t * (1 - t) * b.y + t * t * q.y)); }
    if (groove && (i % 2 == 1 || (P.tips && P.chop >= 4))) { // после нечётного угла — длинная грань, после чётного — срез
      const long = i % 2 == 1, g = long ? grooveW(side) : tipW(side), gd = long ? grooveR(side) : tipW(side);
      const m = b.clone().add(d).multiplyScalar(.5), dir = d.clone().sub(b).normalize(), inn = m.clone().normalize().negate(), deep = gd * 1.15;
      put(3, m.clone().addScaledVector(dir, -g));
      for (let K = fine ? 10 : 5, k = 0; k <= K; k++) { const t = Math.PI * k / K; put(3, m.clone().addScaledVector(dir, -g * Math.cos(t)).addScaledVector(inn, deep + gd * Math.sin(t))); }
      put(long ? 1 : 2, m.clone().addScaledVector(dir, g));
    }
  }
  return pts;
}
function half(pts) { // часть контура справа от оси (x ≥ 0): разрез через вершину и нижнюю грань
  const out = [];
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if (a.x >= 0) out.push(a); if (a.x >= 0 != b.x >= 0) { const t = a.x / (a.x - b.x); const c = new T.Vector2(0, a.y + (b.y - a.y) * t); c.tag = a.tag; out.push(c); } });
  for (let i = out.length - 1; i >= 0; i--) if (out[i].distanceTo(out[(i + 1) % out.length]) < 1e-4) out.splice(i, 1); // двойные точки на оси
  let s = 0; out.forEach((p, i) => { if (p.x < 1e-6 && out[(i + out.length - 1) % out.length].x > 1e-6 && p.y > 0) s = i; });
  return [...out.slice(s), ...out.slice(0, s)]; // начинается сверху, на оси; кончается справа
}
const thin = () => P.thick * (1 - P.edge / 100), slack = () => (P.thick - thin()) / 2; // толщина у края и сколько снято с каждой стороны
function plate(side, h, hole, open, he = h * (1 - P.edge / 100)) { // у отверстия толщина h, у края he
  const full = outline(side, P.chop, true); let src = full;
  if (open) { const q = half(full), i = q.findIndex((p, k) => k && p.x < 1e-6); src = [...q.slice(i).filter((p, k, a) => p.x > 1e-6 || k == 0 || k == a.length - 1), q[0]]; }
  // углы контура по возрастанию, длинные куски дробим, чтобы скос ровно лёг на круглый воротник
  const pts = [], n0 = src.length; let last = open ? -H : Math.atan2(src[0].y, src[0].x);
  const turn = p => { let a = Math.atan2(p.y, p.x); while (a < last - Math.PI) a += TAU; while (a > last + Math.PI) a -= TAU; return a; };
  const first = last;
  for (let i = 0; i < n0 + (open ? 0 : 1); i++) {
    const b = src[i % n0], a = open && i == n0 - 1 ? H : !open && i == n0 ? first + TAU : i ? Math.max(last, turn(b)) : first, prev = pts[pts.length - 1];
    if (prev) { const m = Math.ceil((a - last) / (fine ? .12 : .22)); for (let k = 1; k < m; k++) pts.push({x: prev.x + (b.x - prev.x) * k / m, y: prev.y + (b.y - prev.y) * k / m, a: last + (a - last) * k / m, tag: prev.tag}); }
    pts.push({x: b.x, y: b.y, a, tag: b.tag}); last = a;
  }
  const bev = Math.min(.16, he * .16), f = 1 - bev / inR(side);
  const rings = [[0, h / 2], [f, he / 2], [1, he / 2 - bev], [1, bev - he / 2], [f, -he / 2], [0, -h / 2]];
  const N = pts.length - 1, cnt = [0, 0, 0, 0, 0], kind = (b, j) => b == 0 || b == 4 ? 0 : b == 2 ? pts[j].tag : 4;
  for (let b = 0; b < 5; b++) for (let j = 0; j < N; j++) cnt[kind(b, j)] += 6;
  if (open) cnt[4] += 24;
  const from = []; let all = 0; cnt.forEach(c => { from.push(all); all += c; });
  const P3 = new Float32Array(all * 3), N3 = new Float32Array(all * 3), head = from.slice();
  const put = (g, a, k, m, l) => { const o = head[g]++ * 3; P3[o] = a[k]; P3[o + 1] = a[k + 1]; P3[o + 2] = a[k + 2]; N3[o] = m[l]; N3[o + 1] = m[l + 1]; N3[o + 2] = m[l + 2]; };
  const lay = ([k, z]) => { const a = new Float32Array(pts.length * 3); pts.forEach((p, i) => { a[i * 3] = k ? p.x * k : hole * Math.cos(p.a); a[i * 3 + 1] = k ? p.y * k : hole * Math.sin(p.a); a[i * 3 + 2] = z; }); return a; };
  const L = rings.map(lay), F = new Float32Array(N * 3), M = new Float32Array(N * 6);
  for (let b = 0; b < 5; b++) {
    const A = L[b], B = L[b + 1];
    for (let j = 0; j < N; j++) { const i = j * 3, ux = B[i + 3] - A[i], uy = B[i + 4] - A[i + 1], uz = B[i + 5] - A[i + 2], vx = A[i + 3] - B[i], vy = A[i + 4] - B[i + 1], vz = A[i + 5] - B[i + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; F[i] = x / l; F[i + 1] = y / l; F[i + 2] = z / l; }
    for (let j = 0; j < N; j++) for (let e = 0; e < 2; e++) { // сглаживаем только почти ровные стыки
      let k = e ? j + 1 : j - 1; if (k < 0 || k >= N) k = open ? j : (k + N) % N; const i = j * 3, q = k * 3, o = j * 6 + e * 3, flat = F[i] * F[q] + F[i + 1] * F[q + 1] + F[i + 2] * F[q + 2] < .85 ? 0 : 1, x = F[i] + flat * F[q], y = F[i + 1] + flat * F[q + 1], z = F[i + 2] + flat * F[q + 2], l = Math.hypot(x, y, z) || 1; M[o] = x / l; M[o + 1] = y / l; M[o + 2] = z / l; }
    for (let j = 0; j < N; j++) { const g = kind(b, j), i = j * 3, l = j * 6, m = l + 3; put(g, A, i, M, l); put(g, B, i, M, l); put(g, B, i + 3, M, m); put(g, A, i, M, l); put(g, B, i + 3, M, m); put(g, A, i + 3, M, m); }
  }
  if (open) for (const [i, w] of [[N, 1], [0, -1]]) for (let k = 1; k < 5; k++) for (const t of w > 0 ? [0, k, k + 1] : [0, k + 1, k]) put(4, L[t], i * 3, [-1, 0, 0], 0); // торцы разреза
  const g = new T.BufferGeometry(); cnt.forEach((c, k) => g.addGroup(from[k], c, k));
  g.setAttribute('position', new T.BufferAttribute(P3, 3)); g.setAttribute('normal', new T.BufferAttribute(N3, 3)); return g;
}
function prism(side, h, chop) {
  const bev = Math.min(.3, h * .1), g = new T.ExtrudeGeometry(new T.Shape(outline(side, chop, false)), {depth: h - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 4});
  g.translate(0, 0, bev); return g;
}
const side0 = () => P.width / (1 - P.chop / 100);
const size = i => side0() * (1 + (P.end / P.width - 1) * i / Math.max(1, P.count - 1));
const holeOf = i => Math.min(P.hole / 2, inR(side0()) * .72) * size(i) / side0();
const joint = i => { // размеры шара: чтобы воротник не задел канавки тросов
  const s = size(i), room = inR(s) - grooveR(s) * 2.6, rim = Math.min(room, holeOf(i) * 1.5 + .35), b = rim * .9; return {rim, ball: b, hole: Math.min(holeOf(i), b * .82)};
};
function reach(side, dir) { let m = 0; for (const p of corners(side, P.chop)) m = Math.max(m, p.x * Math.cos(dir) + p.y * Math.sin(dir)); return m; }
function limit(dir, from, to) { // позвонки не должны коснуться внутренним краем: оставляем 2 мм
  const r = Math.max(size(from), size(to)) * reach(1, dir); // размер меняется по прямой, хватает краёв отдела
  const g = P.gap / 2 + slack(); let one = 2 * (Math.atan2(g, r) - Math.asin(Math.min(1, .1 / Math.hypot(g, r))));
  const m = Math.max(joint(from).rim, joint(to).rim), h = P.gap / 2; one = Math.min(one, 2 * (Math.atan2(h, m) - Math.asin(Math.min(1, .03 / Math.hypot(h, m))))); // ровная часть вокруг шара
  return Math.max(0, one); // на один сустав
}
const unit = () => P.end / 8.5 * 2.24; // лапа растёт вместе с верхним позвонком
export {plate, prism, size, joint, limit, thin, slack, inR, grooveR, unit, side0, FACES, H, TAU};
