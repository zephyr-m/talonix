// Рука-позвоночник. Единицы сцены — сантиметры. Всё строится из параметров P.
import * as T from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';
import * as EAGLE from './hand.js';
import {Sleeve} from './sleeve.js';
import {makeHand as calmHand} from './calm.js';

const $ = s => document.querySelector(s);
// последнее число перед единицей — эталон Зефира, 25.12.2026
const FORM = [
  ['taper', 'Сужение пальцев к кончику', 0, 65, 1, 36, ' %'],
  ['width', 'Ширина позвонка внизу', 6, 24, .5, 21, ' см'],
  ['end', 'Ширина позвонка у кисти', 5, 24, .5, 12, ' см'],
  ['thick', 'Толщина позвонка', 1, 8, .1, 4, ' см'],
  ['edge', 'Сужение позвонка к краю', 0, 70, 5, 70, ' %'],
  ['gap', 'Зазор', .3, 2.5, .1, 1, ' см'],
  ['count', 'Позвонков', 6, 48, 1, 35, ''],
  ['hole', 'Отверстие', 1, 5, .1, 5, ' см'],
];
// отдел — часть руки со своими тремя тросами; у каждого свой изгиб и направление
const NAMES = {1: ['Вся рука'], 2: ['Низ', 'Верх'], 3: ['Низ', 'Середина', 'Верх']}, INK = ['#6f757d', '#a9afb6', '#eceff1'], CYAN = '#00c8e6';
const MOVE = [];
for (let k = 0; k < 3; k++) MOVE.push(['b' + k, 'изгиб', 0, 270, 1, [62, 95, 88][k], '°', k], ['t' + k, 'куда гнётся', -180, 180, 1, [180, 0, 180][k], '°', k]);
['Палец 1', 'Палец 2', 'Палец 3', 'Палец 4'].forEach((n, k) => MOVE.push(['f' + k, n + ' согнут', 0, 100, 1, 22, ' %', -1])); // 0 — раскрыт, 50 — когти сошлись, 100 — сжат
MOVE.push(['w0', 'Кисть вперёд-назад', -50, 50, 1, 0, '°', -1], ['w1', 'Кисть вбок', -30, 30, 1, 0, '°', -1]);
const GRASP = {open: [0, 0, 0, 0], pinch: [50, 50, 50, 50], fist: [100, 100, 100, 100], rest: [26, 26, 26, 26]};
const POSES = {1: [160, 0], 2: [75, 180, 140, 0], 3: [62, 180, 95, 0, 88, 180]};
const P = {}, KEY = 'spine-arm-12';
const start = () => [...FORM, ...MOVE].forEach(r => P[r[0]] = r[5]);
start(); P.chop = 100 / 3; P.n = 3; P.tips = 1; P.paw = 0; // tips — тросы на кончиках треугольника
// настройки из прошлых версий студии тоже подходят: берём самую свежую, где размеры действительно меняли
P.size = 100; P.lock = 1; P.cloth = 1; /* рукав: 0 — без ткани, 1 — тёмный, 2 — светлый */ let EQ = null; // EQ — эталон: размеры, баланс которых держим
{ const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, all = ['spine-arm-11', 'spine-arm-10', 'spine-arm-9', 'spine-arm-8'].map(k => [k, read(k)]).filter(q => q[1]), own = q => FORM.some(r => Number.isFinite(q[1][r[0]]) && q[1][r[0]] != r[5]);
  const now = read(KEY), pick = now ? [KEY, now] : all.find(own) || all[0]; if (pick) { const [k, s] = pick; for (const n in s) if (n in P && n != 'chop' && Number.isFinite(s[n])) P[n] = s[n]; if (k == 'spine-arm-10' || k == 'spine-arm-9') P.paw = s.paw == 2 ? 1 : 0; }
  EQ = read('talonix-balance') || Object.fromEntries(FORM.map(r => [r[0], P[r[0]]])); EQ.taper ??= P.taper;
  if (!read('talonix-etalon')) { EQ = {}; FORM.forEach(r => { EQ[r[0]] = P[r[0]] = r[5]; }); P.size = 100; try { localStorage.setItem('talonix-etalon', '1'); } catch {} } } // один раз: продиктованный эталон важнее старых чисел в браузере
if (![1, 2, 3].includes(P.n)) P.n = 3; if (![0, 1].includes(P.paw)) P.paw = 0;
let cut = false, live = false, dirty = true, view = 'whole', fly = null;

/* ---------- сцена ---------- */
const cv = $('#c');
const R = new T.WebGLRenderer({canvas: cv, antialias: true, powerPreference: 'high-performance'});
R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; // тень пересчитываем, только когда рука шевельнулась
const S = new T.Scene(), BG = new T.Color('#2b2c2f');
S.background = BG; S.fog = new T.Fog(BG, 330, 620);
const cam = new T.PerspectiveCamera(32, 1, 1, 1200), ctl = new OrbitControls(cam, cv);
ctl.enableDamping = true; ctl.dampingFactor = .1; ctl.maxPolarAngle = 1.53; ctl.minDistance = 25; ctl.maxDistance = 420; ctl.enablePan = false;

{ // отражения: тёмная студия с тремя софтбоксами
  const e = new T.Scene(), box = (w, h, d, x, y, z, c) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({color: new T.Color(c, c, c * 1.03), side: T.BackSide})); m.position.set(x, y, z); e.add(m); return m; };
  box(20, 12, 20, 0, 4, 0, .13);
  const lamp = (w, h, x, y, z, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: new T.Color(i, i, i), side: T.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  lamp(9, 3, 0, 8.5, 1, 7); lamp(2.5, 7, -8.5, 3, 4, 5); lamp(2, 7, 8.5, 3, -3, 6); lamp(7, 1.5, 0, 3, -9, 3);
  const pm = new T.PMREMGenerator(R); S.environment = pm.fromScene(e, .02).texture; pm.dispose();
}
const key = new T.DirectionalLight('#fff', 2.1); key.position.set(-90, 210, 110); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, {left: -150, right: 150, top: 150, bottom: -150, near: 10, far: 500});
key.shadow.bias = -.0006; key.shadow.normalBias = .25; key.shadow.radius = 5; S.add(key);
const rim = new T.DirectionalLight('#dfe8ff', 1.3); rim.position.set(120, 90, -140); S.add(rim);
const floor = new T.Mesh(new T.CircleGeometry(640, 64), new T.MeshStandardMaterial({color: '#3b3d41', roughness: .62, envMapIntensity: .5}));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; S.add(floor);

const mat = (color, roughness, metalness, o = {}) => new T.MeshPhysicalMaterial({color, roughness, metalness, ...o});
const graphite = mat('#4b5058', .34, .6), trim = mat('#7d848d', .3, .7), dark = mat('#1c1d20', .48, .25), rubber = mat('#0c0c0d', .72, 0), ink = INK.map(c => mat(c, .45, 0, {side: T.DoubleSide})), ball = mat(CYAN, .24, .1, {side: T.DoubleSide, clearcoat: 1, clearcoatRoughness: .08, emissive: '#00a7c4', emissiveIntensity: .42}), slices = ['#d2d5d9', '#7d828a'].map(c => mat(c, .85, 0, {side: T.DoubleSide, envMapIntensity: .7})),
  hot = ball, rope = mat('#08080a', .6, .1, {side: T.DoubleSide}), wireA = mat('#ff7a2f', .5, 0), wireB = mat('#5ec3ee', .5, 0), wireC = mat('#f2f2ee', .5, 0);

const SKINS = {calm: mat('#626a74', .36, .55), bone: mat('#4b5058', .32, .62, {clearcoat: .25, clearcoatRoughness: .3}), dark: mat('#2a2d32', .4, .5), steel: mat('#c3c9ce', .24, .9), pad: mat('#131416', .66, 0), ball, scale: mat('#7a828c', .3, .75, {clearcoat: .3, clearcoatRoughness: .25}), horn: mat('#17181b', .2, .35, {clearcoat: 1, clearcoatRoughness: .12}), tendon: mat('#aab1b8', .34, .85)};
const HANDS = [calmHand(SKINS), {...EAGLE.makeHand(SKINS), curl: EAGLE.curl, DISC: EAGLE.DISC, PIVOT: EAGLE.PIVOT, count: 4}]; let HAND = HANDS[P.paw]; // три пальца, орлиная
const SKIN = [graphite, graphite, graphite, dark, trim]; // скосы, длинные грани, грани-срезы, канавки, кромки
function sew() { // сшить куски по материалам: вместо сотен отдельных деталей меньше десятка
  shells.forEach(m => { arm.remove(m); m.geometry.dispose(); }); shells = [];
  const bag = new Map(), put = (mt, g, from, n, i) => { if (!n) return; if (!bag.has(mt)) bag.set(mt, []); bag.get(mt).push([g, from, n, i]); };
  plates.forEach((b, i) => b.bits.forEach(([g, m]) => { if (g.groups.length) { const k = m || SKIN; g.groups.forEach(q => put(k.length ? k[q.materialIndex] : k, g, q.start, q.count, i)); } else put(m, g, 0, g.attributes.position.count, i); }));
  for (const [m, list] of bag) {
    const n = list.reduce((s, l) => s + l[2], 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); let o = 0;
    for (const [g, from, c, i] of list) { pos.set(g.attributes.position.array.subarray(from * 3, (from + c) * 3), o * 3); nor.set(g.attributes.normal.array.subarray(from * 3, (from + c) * 3), o * 3); for (let k = o; k < o + c; k++) { si[k * 4] = i; sw[k * 4] = 255; } o += c; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true));
    const x = new T.SkinnedMesh(g, m); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; x.bind(bony, new T.Matrix4()); arm.add(x); shells.push(x);
  }
  R.shadowMap.needsUpdate = true;
}
/* ---------- профиль позвонка: треугольник со срезанными углами ---------- */
const TAU = Math.PI * 2, H = Math.PI / 2;
// вершина смотрит в +Y, грани — вниз и в стороны; троса ложатся в середины трёх граней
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
let fine = true; // мелкая сетка: для крупного плана и разреза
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
// Сустав: сверху шар, снизу лунка, выточенная прямо в теле позвонка. Центр лунки совпадает с центром шара соседа.
function core(d, h, gap, open) {
  const cap = [], body = [], up = h / 2 + gap / 2, rs = d.ball + .04, n = fine ? 18 : 7, arc = (to, r, z, a, b) => { for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; to.push([r * Math.sin(t), z + r * Math.cos(t)]); } };
  arc(cap, d.ball, up, Math.asin(d.hole / d.ball), Math.acos(-(gap / 2) / d.ball)); cap.push([d.hole, h / 2]);
  body.push([d.hole, h / 2], [d.rim, h / 2], [d.rim, -h / 2]); arc(body, rs, -up, Math.acos(gap / 2 / rs), Math.asin(d.hole / rs));
  const out = [];
  for (const [pts, skin, face] of [[cap, ball, ball], [body, graphite, null]]) {
    const g = new T.LatheGeometry([...pts, pts[0]].map(p => new T.Vector2(...p)).reverse(), fine ? 44 : 26, 0, open ? Math.PI : TAU); g.rotateX(H); out.push([g, skin]);
    if (open) for (const w of [1, -1]) { // срез: две половины сечения
      const f = new T.ShapeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p)))), p = f.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, -.01, w * p.getX(i), p.getY(i)); f.computeVertexNormals(); out.push([f, face]); }
  }
  return out;
}

/* ---------- кинематика ---------- */
const arm = new T.Group(); arm.rotation.x = -H; S.add(arm); // ось руки — Z группы, вверх
let built = '', shells = [], bony = null, flats = [], plates = [], tip, strands = [], base, mark3;
// width — видимая ширина; side — сторона треугольника, из которого вырезан позвонок (срез 33 % — правильный гексагон)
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
const endOf = k => Math.round(P.count * (k + 1) / P.n) - 1; // последний позвонок отдела
const unit = () => P.end / 8.5 * 2.24; // лапа растёт вместе с верхним позвонком
let held = null; // при работе с шайбами углы кисти задаёт сама работа
const grasp = () => { HAND.taper?.(P.taper); return held ? HAND.set(held.a, held.w) : HAND.set(Array.from({length: HAND.count}, (_, k) => HAND.curl(k, P['f' + k])), [P.w0, P.w1]); };
const sleeve = new Sleeve(48, 3);
const dispose = o => o.traverse(m => m.geometry?.dispose());
function build() {
  const k = JSON.stringify([FORM.map(r => P[r[0]]), cut, P.n, P.tips]); if (k == built) return; built = k;
  tip = HAND.tip; arm.remove(tip, sleeve); dispose(arm); bony?.dispose(); shells = []; arm.clear(); plates = []; strands = [];
  const add = (g, m, to = arm) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; to.add(x); return x; };
  for (let i = 0; i < P.count; i++) {
    const d = joint(i), bone = new T.Bone(); arm.add(bone); plates.push(bone); fine = cut || i < 3;
    bone.bits = [[plate(size(i), P.thick, d.rim, cut), null]];
    core(d, P.thick, P.gap, cut).forEach(([g, m]) => bone.bits.push([g.toNonIndexed(), m || slices[i % 2]]));
  }
  fine = true; bony = new T.Skeleton(plates, plates.map(() => new T.Matrix4()));
  base = new T.Group(); arm.add(base);
  add(prism(side0() * 1.75, P.width * .48, P.chop), dark, base);
  const col = add(prism(side0() * 1.2, P.width * .12, P.chop), dark, base); col.position.z = P.width * .48;
  { // шар на основании и оранжевая кромка канала для крупного плана
    const d = joint(0), a0 = Math.asin(d.hole / d.ball), g = new T.SphereGeometry(d.ball, 48, 24, cut ? H : 0, cut ? Math.PI : TAU, a0, Math.acos(-(P.gap / 2) / d.ball) - a0);
    g.rotateX(H); add(g, ball).position.z = P.width * .6 + P.gap / 2;
    const m = joint(2); mark3 = add(new T.TorusGeometry(m.hole + .05, .11, 12, 64), hot, plates[2]); mark3.position.z = P.thick / 2 + P.gap / 2 + Math.sqrt(m.ball ** 2 - m.hole ** 2);
  }
  arm.add(tip, sleeve); tip.scale.setScalar(unit());
  for (let k = 0; k < 3 * P.n; k++) strands.push(add(new T.BufferGeometry(), ink[k / 3 | 0]));
  for (let k = 0; k < extra(); k++) strands.push(add(new T.BufferGeometry(), rope));
  for (let k = 0; k < 3; k++) strands.push(add(new T.BufferGeometry(), [wireA, wireB, wireC][k]));
  flats = [...Array.from({length: P.n}, (_, k) => straight(endOf(k))), straight(P.count - 1, true)];
  sew();
}
const SEG = 8, RING = Array.from({length: SEG}, (_, k) => [Math.cos(k * TAU / SEG), Math.sin(k * TAU / SEG)]), ax = new T.Vector3(), ay = new T.Vector3();
function tube(g, pts, qs, r) { // кольца стоят по торцам позвонков, поэтому каркас кривой считать не нужно
  const n = pts.length, need = n * SEG * 3; let p = g.attributes.position;
  if (!p || p.array.length != need) {
    g.dispose(); g.setAttribute('position', p = new T.BufferAttribute(new Float32Array(need), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(need), 3));
    const ix = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < SEG; k++) { const a = i * SEG + k, b = i * SEG + (k + 1) % SEG; ix.push(a, b, a + SEG, b, b + SEG, a + SEG); }
    for (let k = 1; k < SEG - 1; k++) ix.push(0, k + 1, k, (n - 1) * SEG, (n - 1) * SEG + k, (n - 1) * SEG + k + 1); g.setIndex(ix);
  }
  const m = g.attributes.normal, A = p.array, B = m.array; let o = 0;
  for (let i = 0; i < n; i++) { const q = qs[Math.min(i, qs.length - 1)], c = pts[i]; ax.set(1, 0, 0).applyQuaternion(q); ay.set(0, 1, 0).applyQuaternion(q);
    for (const [u, v] of RING) { const x = ax.x * u + ay.x * v, y = ax.y * u + ay.y * v, z = ax.z * u + ay.z * v; B[o] = x; B[o + 1] = y; B[o + 2] = z; A[o] = c.x + x * r; A[o + 1] = c.y + y * r; A[o + 2] = c.z + z * r; o += 3; } }
  p.needsUpdate = m.needsUpdate = true;
}
let jam = false, told = 0;
const V = (x, y, z) => new T.Vector3(x, y, z);
function pose() {
  if (asm) stopAsm();
  build();
  const rad = Math.PI / 180, q = new T.Quaternion(), p = V(0, 0, P.width * .6), up = d => p.add(V(0, 0, d).applyQuaternion(q));
  let stuck = -1, tight = 999;
  const parts = Array.from({length: P.n}, (_, k) => {
    const from = k ? endOf(k - 1) + 1 : 0, to = endOf(k), n = to - from + 1, dir = P['t' + k] * rad - H, max = limit(dir, from, to) * n, want = P['b' + k] * rad;
    if (want > max + .01) stuck = k; tight = Math.min(tight, max);
    return {to, hs: new T.Quaternion().setFromAxisAngle(V(-Math.sin(dir), Math.cos(dir), 0), Math.min(want, max) / n / 2)};
  });
  const ropes = Array.from({length: 3 * P.n + extra()}, () => []), wires = [[], [], []], turns = [];
  const mark = (i, last) => { // точки тросов на торце позвонка
    const side = size(i), hole = holeOf(i); turns.push(q.clone());
    for (let k = 0; k < P.n; k++) if (i <= parts[k].to) FACES.forEach((f, j) => { const a = inR(side) - grooveR(side) * .9, o = (k - (P.n - 1) / 2) * side * .028;
      ropes[k * 3 + j].push(V(a * Math.cos(f) - o * Math.sin(f), a * Math.sin(f) + o * Math.cos(f), 0).applyQuaternion(q).add(p)); });
    if (P.tips) TIPS.forEach((f, j) => { const a = tipR(side) - tipW(side) * .8; ropes[3 * P.n + j].push(V(a * Math.cos(f), a * Math.sin(f), 0).applyQuaternion(q).add(p)); });
    [0, 1, 2].forEach(k => { const c = hole * .42, t = k * TAU / 3 + .5; wires[k].push(V((cut ? Math.abs(c * Math.cos(t)) * .6 : c * Math.cos(t)), c * Math.sin(t), 0).applyQuaternion(q).add(p)); });
  };
  mark(0);
  for (let i = 0, k = 0; i < P.count; i++) {
    if (i > parts[k].to) k++;
    up(P.gap / 2); q.multiply(parts[k].hs).multiply(parts[k].hs); up(P.gap / 2 + slack());
    mark(i);
    up(thin() / 2); plates[i].position.copy(p); plates[i].quaternion.copy(q); up(thin() / 2);
    mark(i); up(slack());
  }
  const lens = ropes.map(l => l.reduce((s, a, i) => i ? s + a.distanceTo(l[i - 1]) : 0, 0));
  tip.position.copy(p); tip.quaternion.copy(q);
  const solo = view == 'bone' && !cut; // крупный план: только три нижних позвонка
  plates.forEach((o, i) => o.scale.setScalar(!solo || i < 3 ? 1 : 1e-5)); tip.visible = !solo; if (mark3) mark3.visible = solo;
  if (solo) wires.length = 0;
  if (solo) ropes.forEach(l => { l.length = 7; const a = l[6], b = l[5]; l.push(a.clone().add(a.clone().sub(b).setLength(P.gap * .7))); });
  grasp(); arm.updateWorldMatrix(true, false); tip.updateMatrixWorld(true);
  const low = Math.min(...plates.map(o => o.position.z)) < size(P.count) * .3 || (!job && Math.min(...HAND.spots().map(v => v.y)) < .8);
  [...ropes, ...wires].forEach((pts, k) => { const w = k >= ropes.length; strands[k].frustumCulled = false; if (!w || (cut && !solo)) tube(strands[k].geometry, pts, turns, w ? holeOf(P.count - 1) * .2 : Math.min(P.width, P.end * 1.5) * (P.n == 1 ? .016 : .0115)); });
  const worn = !cut && !solo ? P.cloth : 0; strands.forEach((s, k) => s.visible = !worn && (k < ropes.length || (cut && !solo))); shells.forEach(m => { m.visible = !worn; }); sleeve.wear(worn); HAND.bare?.(!worn); if (worn) sleeve.fit(P, i => ({p: plates[i].position, q: plates[i].quaternion}), 1, V(0, 0, P.width * .6));
  jam = stuck >= 0; dirty = true; R.shadowMap.needsUpdate = true;
  const now = performance.now(); if ((job || live) && now - told < 160) return; told = now;
  // ход: насколько трос короче или длиннее, чем у прямой руки
  const num = r => Math.abs(r) < .5 ? '0' : (r > 0 ? '+' : '−') + Math.abs(Math.round(r));
  $('#len').textContent = (P.count * (P.thick + P.gap) / 100).toFixed(2).replace('.', ',') + ' м';
  $('#mot').textContent = ropes.length;
  $('#run').innerHTML = parts.map((a, k) => { const flat = flats[k]; return `<span><i style="background:${INK[k]}"></i>${lens.slice(k * 3, k * 3 + 3).map(l => num((l - flat) * 10)).join(' / ')}</span>`; }).join('') + (P.tips ? `<span><i style="background:#000"></i>${lens.slice(-3).map(l => num((l - flats[P.n]) * 10)).join(' / ')}</span>` : '');
  $('#arm').textContent = P.tips ? 'Чёрные идут через всю руку, от основания до кисти.' : '';
  const n = $('#note'); n.classList.toggle('hot', stuck >= 0 || low);
  n.textContent = stuck >= 0 ? `${NAMES[P.n][stuck]}: позвонки упёрлись, сильнее не согнуть. Увеличь зазор.` : low ? 'Рука упирается в стол: убавь изгиб.' : '';
}
function straight(to, tips) { // длина троса у прямой руки с тем же сужением
  let l = 0, a = null; const pt = (z, s) => { const b = [tips ? tipR(s) - tipW(s) * .8 : inR(s) - grooveR(s) * .9, z]; if (a) l += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; };
  let z = 0; pt(0, size(0)); for (let i = 0; i <= to; i++) { z += P.gap + slack(); pt(z, size(i)); z += thin(); pt(z, size(i)); z += slack(); } return l;
}

/* ---------- работа: переложить шайбы из стопки в стопку и обратно ---------- */
const desk = new T.Group(); desk.rotation.x = -H; desk.visible = false; S.add(desk);
const PUCK = {r: 4.4, h: 2.4, n: 5}, AZ = [-40, 40]; // стопки стоят слева и справа от рабочего направления
const pucks = Array.from({length: PUCK.n}, (_, i) => {
  const g = new T.LatheGeometry([[0, -1], [.9, -1], [1, -.8], [1, .8], [.9, 1], [0, 1]].map(p => new T.Vector2(p[0] * PUCK.r, p[1] * PUCK.h / 2)), 48); g.rotateX(H);
  const m = new T.Mesh(g, [ball, ink[2], graphite][i % 3]); m.castShadow = m.receiveShadow = true; desk.add(m); return m; });
const mats2 = AZ.map(() => { const m = new T.Mesh(new T.CylinderGeometry(7.4, 7.6, .5, 64), dark); m.rotation.x = H; m.receiveShadow = true; desk.add(m); return m; });
let job = null;
const hold = () => { const a = HAND.DISC.wrist * Math.PI / 180, y = HAND.DISC.at[0], z = HAND.DISC.at[1] + .52, u = unit(); return V(0, (y * Math.cos(a) - z * Math.sin(a)) * u, (y * Math.sin(a) + z * Math.cos(a) + HAND.PIVOT) * u); }; // где шайба относительно фланца
const mix = g => ({a: HAND.DISC.shut.map((f, k) => f.map((v, j) => v + (HAND.DISC.open[k][j] - v) * g)), w: [HAND.DISC.wrist, 0]});
const spot = (az, z) => { const d = az * Math.PI / 180 - H; return V(Math.cos(d) * job.far, Math.sin(d) * job.far, z); };
function fk(b) { // конец руки в плоскости изгиба: вылет и высота
  let x = 0, z = P.width * .6, a = 0; const go = d => { x += d * Math.sin(a); z += d * Math.cos(a); };
  for (let i = 0, k = 0; i < P.count; i++) { if (i > endOf(k)) k++; go(P.gap / 2); a += b[k] / (endOf(k) - (k ? endOf(k - 1) : -1)); go(P.gap / 2 + P.thick); }
  return [x, z];
}
function ik(x, z) { // три изгиба в сумме дают 180°, значит фланец смотрит вниз; два остальных находим методом Ньютона
  const b = job.b;
  for (let n = 0; n < 12; n++) {
    const full = (u, v) => fk([u, v, Math.PI - u - v]), f = full(b[0], b[1]), ex = x - f[0], ez = z - f[1]; if (Math.hypot(ex, ez) < .01) return true;
    const h = 1e-4, u = full(b[0] + h, b[1]), v = full(b[0], b[1] + h), a = (u[0] - f[0]) / h, c = (u[1] - f[1]) / h, d = (v[0] - f[0]) / h, e = (v[1] - f[1]) / h, det = a * e - d * c;
    if (Math.abs(det) < 1e-6) return false;
    const s = Math.min(1, .35 / Math.max(1e-6, Math.hypot((ex * e - ez * d) / det, (a * ez - c * ex) / det)));
    b[0] += s * (ex * e - ez * d) / det; b[1] += s * (a * ez - c * ex) / det;
  }
  return false;
}
function startJob() {
  setLive(false); glide = null; if (cut) { cut = false; $('#cut').setAttribute('aria-pressed', false); }
  P.n = 3; mode();
  const L = P.count * (P.thick + P.gap), k = unit() / 2.24; PUCK.h = 2.4 * k; pucks.forEach(m => m.scale.setScalar(k)); mats2.forEach(m => m.scale.set(k, 1, k)); // шайбы растут вместе с кистью
  job = {far: L * .63, hang: hold(), b: [.4, 1.05], piles: [pucks.map((_, i) => i), []], from: 0, held: -1, q: [], t: 0, az: AZ[0], z: 0, g: 1, count: 0};
  job.z = top(); held = mix(1); desk.visible = true; $('#job').setAttribute('aria-pressed', true);
  AZ.forEach((a, k) => mats2[k].position.copy(spot(a, .25))); settle(); step(0); look('job');
}
function stopJob(still) { if (!job) return; job = held = null; pose(); desk.visible = false; $('#job').setAttribute('aria-pressed', false); if (view == 'job') { if (still) view = 'whole'; else look('whole'); } }
const top = () => .5 + PUCK.h * (PUCK.n + 1.4) + job.hang.z, level = i => .5 + PUCK.h * (i + .5);
function settle() { job.piles.forEach((l, k) => l.forEach((id, i) => { pucks[id].position.copy(spot(AZ[k], level(i))); pucks[id].quaternion.identity(); })); }
function plan() { // один перенос: подойти, взять, поднять, перенести, поставить
  if (!job.piles[job.from].length) job.from = 1 - job.from;
  const a = job.from, c = 1 - a, src = job.piles[a], dst = job.piles[c], id = src[src.length - 1], hang = job.hang.z, hi = top();
  job.q = [{az: AZ[a], z: hi, g: 1, d: Math.abs(job.az - AZ[a]) / 75 + .05}, {z: level(src.length - 1) + hang, d: .75}, {g: 0, d: .5, end() { src.pop(); job.held = id; }}, {z: hi, d: .7},
    {az: AZ[c], d: 1.5}, {z: level(dst.length) + hang, d: .75}, {g: 1, d: .4, start() { job.held = -1; dst.push(id); settle(); job.count++; }}, {z: hi, d: .6}];
}
function step(dt) {
  if (!job.q.length) plan();
  const s = job.q[0]; if (!s.was) { s.start?.(); s.was = {az: job.az, z: job.z, g: job.g}; job.t = 0; }
  job.t += dt; const x = Math.min(1, job.t / s.d), e = x * x * (3 - 2 * x);
  for (const k of ['az', 'z', 'g']) if (k in s) job[k] = s.was[k] + (s[k] - s.was[k]) * e;
  if (x == 1) { s.end?.(); job.q.shift(); }
  // кисть откинута в запястье, поэтому шайба не под фланцем, а сбоку: ищем, куда поставить сам фланец
  const goal = spot(job.az, 0); let far = job.far, az = job.az; for (let i = 0; i < 6; i++) { const d = az * Math.PI / 180 - H, o = job.hang.clone().applyAxisAngle(V(-Math.sin(d), Math.cos(d), 0), Math.PI), x = goal.x - o.x, y = goal.y - o.y; far = Math.hypot(x, y); az = (Math.atan2(y, x) + H) * 180 / Math.PI; }
  const ok = ik(far, job.z), b = [job.b[0], job.b[1], Math.PI - job.b[0] - job.b[1]];
  b.forEach((v, k) => { P['b' + k] = Math.abs(v) * 180 / Math.PI; let t = az + (v < 0 ? 180 : 0); P['t' + k] = t > 180 ? t - 360 : t; });
  held = mix(job.g); tell(); pose();
  if (job.held >= 0) { const m = pucks[job.held]; m.quaternion.copy(tip.quaternion); m.position.copy(job.hang.clone().applyQuaternion(tip.quaternion).add(tip.position)); }
  if (!ok || jam) { const n = $('#note'); n.classList.add('hot'); n.textContent = 'С такими размерами рука не достаёт до стопки. Верни размеры кнопкой «Сбросить».'; }
}

/* ---------- камера ---------- */
function look(k, now) {
  if (job && k == 'whole') k = 'job';
  const was = view; view = k; if (was != k && (was == 'bone' || k == 'bone')) pose(); document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v == (k == 'job' ? 'whole' : k)));
  arm.updateMatrixWorld(true); const asp = cam.aspect, to = V(0, 0, 0), from = V(0, 0, 0);
  const fit = r => r / Math.sin(cam.fov * Math.PI / 360) / Math.min(1, asp * 1.02);
  if (k == 'bone') { const i = Math.min(plates.length - 1, 2); plates[i].getWorldPosition(to); from.set(cut ? -.95 : .55, cut ? .4 : .8, cut ? .35 : .8).normalize().multiplyScalar(fit(P.width * .78)).add(to); }
  else if (k == 'grip') { const e = HAND.palm.matrixWorld.elements, x = V(e[0], e[1], e[2]).normalize(), n = V(-e[4], -e[5], -e[6]).normalize(); to.set(0, .1, P.paw ? 3.3 : 2.6).applyMatrix4(HAND.palm.matrixWorld); from.copy(x).multiplyScalar(.85).addScaledVector(n, -.55).add(V(0, .3, 0)).normalize().multiplyScalar(fit(unit() * (P.paw ? 5.2 : 5))).add(to); }
  else if (k == 'job') { const L = P.count * (P.thick + P.gap); to.set(0, L * .2, L * .3); from.set(.85, .5, .8).normalize().multiplyScalar(fit(L * .5)).add(to); }
  else if (live) { const L = P.count * (P.thick + P.gap) + unit() * 9; to.set(0, L * .5, 0); from.set(...(k == 'top' ? [.02, 1, .05] : [.95, .3, .3])).normalize().multiplyScalar(fit(L * .62)).add(to); } // рука качается: кадр с запасом
  else { const b = new T.Box3(); b.expandByObject(base); HAND.spots().forEach(v => b.expandByPoint(v)); plates.forEach((o, i) => { o.getWorldPosition(from); const e = size(i) * .4; b.expandByPoint(from.clone().addScalar(e)); b.expandByPoint(from.addScalar(-e)); }); const s = b.getBoundingSphere(new T.Sphere()); to.copy(s.center);
    const d = P['t' + (P.n - 1)] * Math.PI / 180 - H, c = Math.cos(d), n = -Math.sin(d), m = cut ? -.92 : .92; // смотрим поперёк изгиба
    from.set(...(k == 'top' ? [.02, 1, .05] : cut ? [m, .3, .55] : [n * m + c * .5, .3, -c * m + n * .5])).normalize().multiplyScalar(fit(s.radius * .94)).add(to); }
  from.y = Math.max(from.y, 4);
  if (now || matchMedia('(prefers-reduced-motion:reduce)').matches) { cam.position.copy(from); ctl.target.copy(to); ctl.update(); dirty = true; }
  else fly = {a: cam.position.clone(), b: from, c: ctl.target.clone(), d: to, t: performance.now()};
}
ctl.addEventListener('start', () => { fly = null; });
ctl.addEventListener('change', () => { dirty = true; });
let sharp = Math.min(devicePixelRatio, 2), slow = 0, seen = 0, prev = 0;
function pace(t) { // рука движется, а кадры редкие: чуть убавляем чёткость, пока не станет плавно
  const d = t - prev; prev = t; if (d > 200) return; slow += d; if (++seen < 24) return;
  const avg = slow / seen; slow = seen = 0; if (avg < 21) return;
  if (sharp > 1) { sharp = Math.max(1, sharp * .8); R.setPixelRatio(sharp); R.setSize(cv.clientWidth, cv.clientHeight, false); }
  else if (key.shadow.mapSize.x > 1024) { key.shadow.mapSize.set(1024, 1024); key.shadow.map?.dispose(); key.shadow.map = null; R.shadowMap.needsUpdate = true; }
}
function resize() { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; R.setPixelRatio(sharp); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); look(view, true); }
new ResizeObserver(resize).observe($('#stage'));

/* ---------- панель ---------- */
const fmt = (v, u) => String(+v.toFixed(u == '°' || u == ' %' && v > 1 ? 0 : 1)).replace('.', ',').replace('-', '−') + u;
const row = r => `<label for="${r[0]}"><span>${r[7] >= 0 ? `<b id="${r[0]}-n"></b> ` : ''}${r[1]}</span><output id="${r[0]}-o" for="${r[0]}"></output><input type="range" id="${r[0]}" min="${r[2]}" max="${r[3]}" step="${r[4]}"></label>`;
$('#form').innerHTML = FORM.map(row).join(''); $('#move').innerHTML = MOVE.map(row).join('');
const tab = k => { if (asm && k != 'build') stopAsm(); document.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t == k)); document.querySelectorAll('[data-pane]').forEach(d => d.hidden = d.dataset.pane != k); $('#panel').scrollTop = 0; show(); };
document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => tab(b.dataset.t));
const show = () => [...FORM, ...MOVE].forEach(r => { if (r[7] >= 0) { $('#' + r[0]).parentNode.hidden = r[7] >= P.n; $(`#${r[0]}-n`).textContent = (NAMES[P.n][r[7]] || '') + ':'; } $('#' + r[0]).value = P[r[0]]; $(`#${r[0]}-o`).textContent = fmt(P[r[0]], r[6]); }) || show0();
const show0 = () => { $('#size').value = P.size; $('#size-o').textContent = Math.round(P.size) + ' %, ' + Math.round(P.count * (P.thick + P.gap)) + ' см'; const l = Math.round(P.count * (P.thick + P.gap)); $('#long').value = l; $('#long-o').textContent = l + ' см'; if (!$('[data-pane=build]').hidden) count(); };
// сборка на глазах: показ идёт в той же сцене, настоящая рука на это время спрятана
let asm = null, asmMod = null; const asmSay = () => { const on = !!asm; $('#asm-go').textContent = !on ? 'Показать сборку' : asm.play ? 'Пауза' : 'Дальше'; $('#asm-bar').hidden = !on; document.body.toggleAttribute('data-asm', on); $('#asm-cap').hidden = $('#asm-say').hidden = false; $('#asm-cap').hidden = !on; $('#asm-say').hidden = on; const say = on ? asm.text() : ''; if ($('#asm-cap').textContent != say) $('#asm-cap').textContent = say; if (on) $('#asm-t').value = asm.t / asm.total * 1000; };
function stopAsm() { asm.dispose(); asm = null; arm.visible = true; dirty = true; R.shadowMap.needsUpdate = true; asmSay(); }
async function startAsm() { asmMod ??= import('./assemble.js'); const m = await asmMod; if (asm) return; stopJob(true); setLive(false); glide = squeeze = null; if (cut) { cut = false; $('#cut').setAttribute('aria-pressed', false); } if (view != 'whole') look('whole', true); pose();
  asm = m.make({S, P, arm, graphite, trim, dark, ball, ink, rope, steel: SKINS.steel, hand: () => P.paw ? EAGLE.makeHand(SKINS) : calmHand(SKINS), camTo(to, r, dir, now) { const asp = cam.aspect, from = dir.clone().normalize().multiplyScalar(r / Math.sin(cam.fov * Math.PI / 360) / Math.min(1, asp * 1.02)).add(to); from.y = Math.max(from.y, 4); if (now) { cam.position.copy(from); ctl.target.copy(to); } else fly = {a: cam.position.clone(), b: from, c: ctl.target.clone(), d: to, t: performance.now()}; }}); arm.visible = false; asmSay(); const a = $('#panel'); a.scrollTo({top: $('#asm-go').getBoundingClientRect().top - a.getBoundingClientRect().top + a.scrollTop - 14, behavior: 'smooth'}); }
$('#asm-go').onclick = () => { if (asm) { asm.play = !asm.play; asmSay(); } else startAsm(); };
$('#asm-prev').onclick = () => { asm?.go(-1); asmSay(); }; $('#asm-next').onclick = () => { asm?.go(1); asmSay(); }; $('#asm-t').addEventListener('input', e => { if (asm) { asm.play = false; asm.seek(e.target.value / 1000 * asm.total); asmSay(); } });
let bill = null; const count = async () => { bill ??= import('./build.js'); (await bill).draw(P); };
let shown = 0; const tell = all => { const n = performance.now(); if (!all && (n - shown < 160 || $('[data-pane=move]').hidden)) return; shown = n; show(); };
const save = () => { if (job) return; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch {} };
let busy = false; const later = () => { if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; pose(); }); };
const LENGTHS = ['width', 'end', 'thick', 'gap', 'hole'], keepEq = () => { try { localStorage.setItem('talonix-balance', JSON.stringify(EQ)); } catch {} };
const grow = f => { f = Math.min(250 / P.size, Math.max(30 / P.size, f)); LENGTHS.forEach(k => { P[k] *= f; }); P.size *= f; }; // всё вместе, ручные поправки сохраняются
[...FORM, ...MOVE].forEach(r => $('#' + r[0]).addEventListener('input', e => {
  const k = r[0], v = +e.target.value; if (P.lock && LENGTHS.includes(k)) grow(v / P[k]); else if (P.lock && k == 'count') { const f = P.count / v; P.thick *= f; P.gap *= f; P.count = v; } else P[k] = v; // больше позвонков — каждый тоньше, рука той же длины
  setLive(false); glide = fly = squeeze = null; stopJob(true); show(); later(); save(); if (P.lock && LENGTHS.includes(k)) refit(); if (k == 'taper' && view != 'grip') look('grip'); }));
$('#size').addEventListener('input', e => { grow(+e.target.value / P.size); setLive(false); glide = fly = squeeze = null; stopJob(true); show(); later(); save(); refit(); }); 
// длина отдельно от остального: число позвонков, ширина и отверстие те же, тянутся только толщина и зазор
$('#long').addEventListener('input', e => { const f = +e.target.value / (P.count * (P.thick + P.gap)); P.thick *= f; P.gap *= f; setLive(false); glide = fly = squeeze = null; stopJob(true); show(); later(); save(); refit(); }); let settle0 = 0; const refit = () => { clearTimeout(settle0); settle0 = setTimeout(() => look(view), 250); };
const lock = v => { P.lock = v ? 1 : 0; $('#lock').setAttribute('aria-pressed', !!v); $('#lockSay').textContent = v ? 'Двигаешь один размер, остальные идут следом.' : 'Ручная правка: ползунок меняет только себя.'; };
$('#lock').onclick = () => { lock(!P.lock); save(); }; $('#eqBack').onclick = () => { stopJob(true); LENGTHS.forEach(k => { P[k] = EQ[k] * P.size / 100; }); P.count = EQ.count; P.edge = EQ.edge; P.taper = EQ.taper; show(); pose(); save(); look(view); };
$('#eqKeep').onclick = () => { EQ = Object.fromEntries(FORM.map(r => [r[0], P[r[0]]])); P.size = 100; keepEq(); show(); save(); $('#lockSay').textContent = 'Запомнила: теперь это эталон.'; };
// палец: листаешь вверх-вниз — ползунок не трогается; ведёшь вбок — значение едет от того места, где было
document.querySelectorAll('#panel label').forEach(l => {
  const e = l.querySelector('input'); let g = null;
  l.addEventListener('pointerdown', p => { if (getComputedStyle(e).pointerEvents == 'none') g = {x: p.clientX, y: p.clientY, v: +e.value, on: false}; });
  l.addEventListener('pointermove', p => { if (!g) return; const dx = p.clientX - g.x, dy = p.clientY - g.y;
    if (!g.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g = null; return; } if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.5) return; g.on = true; g.x = p.clientX; l.setPointerCapture(p.pointerId); l.classList.add('drag'); return; }
    const was = e.value; e.value = g.v + dx / (e.clientWidth - 16) * (e.max - e.min); if (e.value != was) e.dispatchEvent(new Event('input', {bubbles: true})); });
  const end = () => { g = null; l.classList.remove('drag'); }; l.addEventListener('pointerup', end); l.addEventListener('pointercancel', end);
});
function setLive(v) { live = v; $('#live').setAttribute('aria-pressed', v); dirty = true; if (!v) save(); }
$('#live').onclick = () => { stopJob(); glide = null; setLive(!live); if (view == 'whole' || view == 'top') look(view); };
$('#job').onclick = () => job ? stopJob() : startJob();
$('#tips').onclick = () => { P.tips = P.tips ? 0 : 1; $('#tips').setAttribute('aria-pressed', !!P.tips); save(); pose(); };
$('#tips').setAttribute('aria-pressed', !!P.tips);
const dress = k => { P.cloth = k; document.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c == k)); };
document.querySelectorAll('[data-c]').forEach(b => b.onclick = async () => { dress(+b.dataset.c); if (!job) save(); const m = document.body.dataset.mode; if (room[m]) (await room[m]).dress(P.cloth); else if (view == 'bone' || cut) { cut = false; $('#cut').setAttribute('aria-pressed', false); look('whole'); } pose(); if (!$('[data-pane=build]').hidden) count(); });
$('#cut').onclick = () => { stopJob(); cut = !cut; $('#cut').setAttribute('aria-pressed', cut); pose(); look(cut && view == 'whole' ? 'bone' : view); };
let squeeze = null; // лапа едет к жесту
let glide = null; // плавный переход к позе
function parts(n) { setLive(false); stopJob(); P.n = n; const to = {}; POSES[n].forEach((v, i) => to[(i % 2 ? 't' : 'b') + (i >> 1)] = v);
  Object.keys(to).forEach(k => { P[k] = k[0] == 't' ? to[k] : 0; }); glide = {to, t: performance.now()}; mode(); show(); pose(); look('whole'); }
const mode = () => document.querySelectorAll('[data-n]').forEach(b => b.setAttribute('aria-pressed', b.dataset.n == P.n));
document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => parts(+b.dataset.n));
$('#reset').onclick = () => { start(); FORM.forEach(r => { P[r[0]] = EQ[r[0]]; }); P.size = 100; setLive(false); cut = false; $('#cut').setAttribute('aria-pressed', false); parts(P.n); };
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { if (asm) stopAsm(); look(b.dataset.v); });
const paw = k => { P.paw = k; arm.remove(tip); HAND = HANDS[k]; tip = HAND.tip; arm.add(tip); tip.scale.setScalar(unit()); $('#f3').parentNode.hidden = HAND.count < 4; $('#taper').parentNode.hidden = k > 0; document.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p == k)); if (job) { job.hang = hold(); held = mix(job.g); } pose(); };
document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { stopJob(true); paw(+b.dataset.p); save(); look('grip'); });
document.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { stopJob(true); setLive(false); squeeze = {from: [0, 1, 2, 3].map(k => P['f' + k]), to: GRASP[b.dataset.g], t: performance.now()}; look('grip'); });

/* ---------- кадр ---------- */
let t0 = 0, phase = 0;
function frame(t) {
  if (ROOMS[document.body.dataset.mode]) { t0 = t; prev = 0; if (!window.__stop) requestAnimationFrame(frame); return; }
  const dt = Math.max(0, Math.min(.05, (t - t0) / 1000)); t0 = t;
  if (live) { phase += dt; for (let k = 0; k < P.n; k++) { const a = POSES[P.n]; P['b' + k] = a[k * 2] * (.72 + .28 * Math.sin(phase * .8 + k * 1.7)); P['t' + k] = ((a[k * 2 + 1] + 45 * Math.sin(phase * .5 + k) + 540) % 360) - 180; } for (let k = 0; k < 4; k++) P['f' + k] = 30 + 28 * Math.sin(phase * 1.5 - k * .55); P.w0 = 22 * Math.sin(phase * .9); P.w1 = 14 * Math.sin(phase * .7 + 1); tell(); pose(); }
  if (asm) { asm.step(dt); dirty = true; R.shadowMap.needsUpdate = true; if (asm.t >= asm.total && asm.play) { const to = {}; for (let k = 0; k < P.n; k++) { to['b' + k] = P['b' + k]; P['b' + k] = 0; } stopAsm(); pose(); glide = {to, t}; look('whole'); } else asmSay(); }
  if (job) step(dt);
  if (glide) { const x = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : Math.min(1, (t - glide.t) / 1100), e = x * x * (3 - 2 * x); for (const k in glide.to) if (k[0] == 'b') P[k] = x == 1 ? glide.to[k] : glide.to[k] * e; tell(x == 1); pose(); if (x == 1) { glide = null; save(); look(view); } }
  if (squeeze) { const q = squeeze, u = Math.min(1, (t - q.t) / 900), e = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }; for (let k = 0; k < 4; k++) { const late = false, first = false, x = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : late ? e(u * 2 - 1) : first ? e(u * 2) : e(u); P['f' + k] = Math.round((q.from[k] + (q.to[k] - q.from[k]) * x) * 10) / 10; } tell(u == 1); pose(); if (u == 1) { squeeze = null; save(); } }
  if (fly) { const k = Math.min(1, (t - fly.t) / 650), e = 1 - (1 - k) ** 3; cam.position.lerpVectors(fly.a, fly.b, e); ctl.target.lerpVectors(fly.c, fly.d, e); dirty = true; if (k == 1) fly = null; }
  ctl.update();
  if (dirty) { dirty = false; if (!window.__skip) R.render(S, cam); pace(t); } else prev = 0;
  if (!window.__stop) requestAnimationFrame(frame);
}
document.querySelector('[data-p]').parentNode.after($('#taper').parentNode); // сужение — сразу под выбором кисти
if (![0, 1, 2].includes(P.cloth)) P.cloth = 1; dress(P.cloth); mode(); show(); lock(P.lock); keepEq(); paw(P.paw); resize(); window.__ok = 1; window.__a = {P, pose, look, frame, startJob, get job() { return job; }, get asm() { return asm; }, get jam() { return jam; }, info: () => R.info.render}; if (!window.__stop) requestAnimationFrame(frame);

/* ---------- вторая вкладка: руки на спине ---------- */
const ROOMS = {back: () => import('./back.js'), walk: () => import('./walk.js')}, room = {}; const modeTo = async m => { document.body.dataset.mode = m; document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m == m)); if (asm) stopAsm(); if (m != 'arm') { stopJob(true); setLive(false); } for (const k in room) if (k != m) (await room[k]).close(); if (ROOMS[m]) { room[m] ??= ROOMS[m](); const r = await room[m]; if (document.body.dataset.mode == m) r.open(P); } else { resize(); dirty = true; } };
document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => modeTo(b.dataset.m));
