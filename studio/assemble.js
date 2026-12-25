// Сборка на глазах: основание → сердечник → шар в тело → позвонки → пальцы → кисть → тросы. Ось z вдоль руки.
import * as T from 'three';
import * as SP from './spine.js';
import {Sleeve} from './sleeve.js';
const PI = Math.PI, H = PI / 2, V = (x, y, z) => new T.Vector3(x, y, z), clamp = x => Math.min(1, Math.max(0, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, out = x => 1 - (1 - clamp(x)) ** 3;
export function make(c) {
  const P = {...c.P}, N = P.count, step = P.thick + P.gap, W = P.width, Z0 = W * .6, L = N * step, u = SP.unit; SP.use(P);
  const U = u(), g = new T.Group(); g.rotation.copy(c.arm.rotation); g.position.copy(c.arm.position); c.S.add(g);
  const own = [], add = (geo, mt, to = g) => { own.push(geo); const m = new T.Mesh(geo, mt); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const arc = (r, z, a, b, n = 14) => Array.from({length: n + 1}, (_, i) => { const t = a + (b - a) * i / n; return new T.Vector2(r * Math.sin(t), z + r * Math.cos(t)); }), lathe = p => { const q = [...p, p[0]].reverse(); return new T.LatheGeometry(q, 32).rotateX(H); };
  // основание
  const base = new T.Group(); g.add(base); add(SP.prism(SP.side0() * 1.75, W * .48, P.chop), c.dark, base); add(SP.prism(SP.side0() * 1.2, W * .12, P.chop), c.dark, base).position.z = W * .48;
  const capOf = (i, h) => { const d = SP.joint(i), up = h / 2 + P.gap / 2; return lathe([...arc(d.ball, up, Math.asin(d.hole / d.ball), Math.acos(-(P.gap / 2) / d.ball)), new T.Vector2(d.hole, h / 2)]); };
  add(capOf(0, 0), c.ball, base).position.z = Z0;
  // сердечник
  const rodR = Math.min(SP.joint(N - 1).hole * .5, .9 * W / 21), rod = add(new T.CylinderGeometry(rodR, rodR, 1, 20).rotateX(H).translate(0, 0, .5), c.steel); rod.position.z = W * .3; const rodL = Z0 + L + 1.2 * U - W * .3;
  // позвонки: тело и шар отдельно
  const bones = Array.from({length: N}, (_, i) => { const b = new T.Group(), d = SP.joint(i), h = P.thick, up = h / 2 + P.gap / 2, rs = d.ball + .04, pg = SP.plate(SP.size(i), h, d.rim, false), q = pg.groups; g.add(b);
    pg.clearGroups(); pg.addGroup(0, q[3].start, 0); pg.addGroup(q[3].start, q[3].count, 1); pg.addGroup(q[4].start, q[4].count, 2); add(pg, [c.graphite, c.dark, c.trim], b);
    add(lathe([new T.Vector2(d.hole, h / 2), new T.Vector2(d.rim, h / 2), new T.Vector2(d.rim, -h / 2), ...arc(rs, -up, Math.acos(P.gap / 2 / rs), Math.asin(d.hole / rs))]), c.graphite, b); b.cap = add(capOf(i, h), c.ball, b); b.home = Z0 + i * step + step / 2; return b; });
  // кисть
  const hand = c.hand(), whole = !hand.loose; hand.taper?.(P.taper); const cnt = whole ? 4 : hand.count; if (hand.set) hand.set(Array.from({length: cnt}, (_, k) => (hand.curl ?? c.curl)?.(k, 22) ?? [0, 0, 0]), [0, 0]); g.add(hand.tip); hand.tip.scale.setScalar(U);
  // тросы: на прямой руке каждый идёт по прямой
  const cords = [], endOf = k => Math.round(N * (k + 1) / P.n) - 1, tipR = s => s * (1 / Math.sqrt(3) - Math.sqrt(3) / 2 * P.chop / 100) - Math.min(s * .024, s * P.chop / 100 * .27) * .8;
  const cord = (r0, r1, f, o0, o1, to, k, mt, w) => { const at = (r, o, z) => V(r * Math.cos(f) - o * Math.sin(f), r * Math.sin(f) + o * Math.cos(f), z), a = at(r0, o0, W * .52), b = at(r1, o1, Z0 + (to + 1) * step), d = b.clone().sub(a), l = d.length(), m = add(new T.CylinderGeometry(w, w, 1, 7, 1).translate(0, .5, 0), mt); m.position.copy(a); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.k = k; m.l = l; cords.push(m); };
  const face = s => SP.inR(s) - SP.grooveR(s) * .9, cw = Math.min(W, P.end * 1.5) * .0115;
  for (let k = 0; k < P.n; k++) for (const f of SP.FACES) { const e = endOf(k), q = (k - (P.n - 1) / 2) * .028, a = SP.size(0), b = SP.size(e); cord(face(a), face(b), f, q * a, q * b, e, k, c.ink[k], cw); }
  if (P.tips) for (let j = 0; j < 3; j++) cord(tipR(SP.size(0)), tipR(SP.size(N - 1)), H + j * 2 * PI / 3, 0, 0, N - 1, P.n, c.rope, cw);
  const sleeve = P.cloth ? new Sleeve(48, 3) : null, q0 = new T.Quaternion(); if (sleeve) { g.add(sleeve); sleeve.wear(P.cloth); sleeve.fit(P, i => ({p: V(0, 0, bones[i].home), q: q0}), 1, V(0, 0, Z0)); own.push(sleeve.geometry); }
  const R0 = (L + W + 5 * U) / 2, side = V(W * 1.25, -W * .5, Z0 + W * .55), world = (x, y, z) => { g.updateMatrixWorld(true); return g.localToWorld(V(x, y, z)); }, DIR = V(.95, .34, .45);
  const wide = now => c.camTo(world(0, 0, R0), R0 * .98, DIR, now), sect = P.n == 3 ? ['нижний', 'средний', 'верхний'] : P.n == 2 ? ['нижний', 'верхний'] : ['единственный'];
  const STEPS = [
    {d: 1.6, say: () => 'Основание. Внутри встанут моторы.', cam: wide},
    {d: 1.6, say: () => 'Упругий сердечник. Он не даст суставам сложиться.', cam: wide},
    {d: 3, say: () => 'Циановый шар вклеивается в тело позвонка.', cam: () => c.camTo(world(side.x, side.y, side.z + W * .12), W * .78, V(.7, .55, .8))},
    {d: 11, say: x => { const n = Math.min(N, landed(x)); return `Позвонки нанизываются на сердечник: ${n} из ${N}.`; }, cam: wide},
    {d: whole ? 1.4 : 5, say: () => whole ? 'Кисть готова.' : 'Пальцы: на каждый по три фаланги и три шара.', cam: () => c.camTo(world(0, 0, handUp + 2 * U), U * 5.2, V(.8, .5, .7))},
    {d: 2, say: () => 'Кисть садится на верхний шар.', cam: wide},
    {d: P.n * 1.5 + (P.tips ? 1.5 : 0) + .5, say: x => { const k = Math.floor(x * (P.n + (P.tips ? 1 : 0)) * .999); return k < P.n ? `Тросы: ${sect[k]} отдел. Три троса доходят до его последнего позвонка.` : 'Чёрные тросы идут через всю руку.'; }, cam: wide},
    ...(sleeve ? [{d: 3.2, say: () => 'Рукав натягивается через кисть и закрывает позвоночник.', cam: wide}] : []),
    {d: 1, say: () => 'Тросы натянуты. Рука оживает.', cam: wide}];
  let s0 = 0; for (const s of STEPS) { s.at = s0; s0 += s.d; } const handUp = Z0 + L + 3.2 * U, WAIT = .055, one = 1 / (1 + (N - 1) * WAIT); // доля шага на один позвонок, следующий идёт внахлёст
  function landed(x) { return Math.max(0, Math.floor((x - one) / (one * WAIT) + 1.0001)); }
  const me = {t: 0, total: s0, play: true, now: -1};
  const x = i => clamp((me.t - STEPS[i].at) / STEPS[i].d), idx = () => { let i = STEPS.length - 1; while (i && me.t < STEPS[i].at) i--; return i; };
  function paint() {
    base.position.z = (1 - out(x(0) * 1.3)) * W * 1.2; base.scale.setScalar(Math.max(1e-4, out(x(0) * 1.6))); const r = ease(x(1) * 1.2); rod.visible = r > 0; rod.scale.z = Math.max(1e-4, r * rodL);
    const q2 = x(2), q3 = x(3);
    bones.forEach((b, i) => { const p = clamp((q3 - i * one * WAIT) / one), first = i == 0 && q2 > 0; b.visible = p > 0 || first; if (!b.visible) return; const top = Z0 + L + 2.4 * U + W * .2;
      if (first && q3 == 0) { b.position.copy(side); b.position.z += (1 - out(q2 * 4)) * W * .3; b.scale.setScalar(Math.max(1e-4, out(q2 * 5))); b.cap.position.z = (1 - ease((q2 - .3) / .5)) * W * .55; b.cap.visible = q2 > .12; return; }
      b.cap.visible = true; b.cap.position.z = 0; const fly = clamp(p / .35), drop = ease((p - .35) / .65), s = i == 0 ? side : V(W * 1.1, -W * .3, top), a = ease(fly); b.scale.setScalar(i == 0 ? 1 : Math.max(1e-4, out(fly * 1.5))); b.position.set(s.x * (1 - a), s.y * (1 - a), (s.z + (top - s.z) * out(fly)) * (1 - drop) + b.home * drop); });
    const q4 = x(4), q5 = x(5); hand.tip.visible = q4 > 0; if (q4 > 0) { hand.tip.scale.setScalar(U * Math.max(1e-4, out(q4 * 6))); hand.tip.position.set(0, 0, handUp + (Z0 + L - handUp) * ease(q5)); if (!whole) hand.loose([0, 1, 2].map(i => { const w = (q4 - .12 - i * .27) / .27; return w <= 0 ? null : (1 - ease(w)) * 1.05; })); }
    const q6 = x(6) * (P.n + (P.tips ? 1 : 0)) * 1.04; cords.forEach(m => { const w = ease(q6 - m.k); m.visible = w > 0; m.scale.y = Math.max(1e-4, w * m.l); }); if (sleeve) { const w = ease(x(7)); sleeve.visible = w > 0; hand.bare?.(w == 0); if (w > 0) sleeve.roll(w); }
  }
  const camera = now => { const i = idx(); if (i != me.now) { me.now = i; STEPS[i].cam(now); } };
  me.text = () => { const i = idx(); return `Шаг ${i + 1} из ${STEPS.length}. ${STEPS[i].say(x(i))}`; };
  me.step = dt => { if (me.play) me.t = Math.min(me.total, me.t + dt); camera(); paint(); };
  me.seek = t => { me.t = Math.min(me.total - .01, Math.max(0, t)); camera(); paint(); };
  me.go = d => { const i = idx(); me.play = false; const j = Math.min(STEPS.length - 1, Math.max(0, i + d)); me.seek(d > 0 && i == STEPS.length - 1 ? me.total : d > 0 && x(i) < .98 ? STEPS[i].at + STEPS[i].d - .005 : d < 0 && x(i) > .3 ? STEPS[i].at : STEPS[j].at + (d > 0 ? STEPS[j].d - .005 : 0)); };
  me.dispose = () => { c.S.remove(g); own.forEach(q => q.dispose()); hand.tip.traverse(o => o.geometry?.dispose()); };
  me.steps = STEPS; paint(); return me;
}
