// Pokreti likova: hod i trk bez klizanja, slavlja, tuga, bijeg od jata i zamah torbom. Svaki pokret samo upiše položaj u niz brojeva,
// a Person ga stavi na kostur i prijelaze između pokreta razlije u petinu sekunde.
import { clamp, lerp } from "./config.js";
// mjesta u nizu: kukovi (pomak, kut), kralježnica, prsa, vrat, glava, stopala (x y z nagib okret), ruke (dlan i lakat od prsa), hvat, puška
export const I = { hp: 0, h: 3, sp: 6, ch: 9, nk: 12, hd: 15, fL: 18, fR: 23, aL: 28, aR: 34, gL: 40, gR: 41, w: 42, wf: 48 }, PN = 49;
const PI = Math.PI, TAU = PI * 2, S = Math.sin, C = Math.cos, st = (x, a, b) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, win = (x, a, b, c, d) => st(x, a, b) * (1 - st(x, c, d));
// držanje: f brzina koraka, lift dizanje noge, lean nagib, low čučanj, up uspravnost, tw protuzakret, toe stopala van, sway gegajući hod
const STYLE = {
  strijelac: { f: .94, lift: 1, lean: .35, low: 0, up: .1, tw: .45, toe: .16, sway: .5, bob: 1.1 }, zamkar: { f: 1.08, lift: .85, lean: 1.55, low: .055, up: -.02, tw: 1.1, toe: .04, sway: .8, bob: .8 },
  tehnicar: { f: 1, lift: 1.45, lean: .8, low: .01, up: .02, tw: 1.3, toe: .3, sway: 2, bob: 1.6 }, kaskader: { f: 1.12, lift: 1.3, lean: 1.1, low: .02, up: 0, tw: 1.5, toe: .35, sway: 1.1, bob: 2 }, sokolar: { f: .9, lift: 1.05, lean: .25, low: .01, up: .08, tw: .45, toe: .3, sway: 1.3, bob: 1.2 }, pekarica: { f: 1.22, lift: .7, lean: .45, low: 0, up: .05, tw: .9, toe: .28, sway: 2.3, bob: 1.7 }, ruza: { f: 1.15, lift: .7, lean: .5, low: 0, up: .03, tw: .7, toe: .2, sway: 1.6, bob: 1 },
}, DEF = { f: 1, lift: 1, lean: 1, low: 0, up: 0, tw: 1, toe: .1, sway: 1, bob: 1 };
const put = (P, i, ...a) => { for (let k = 0; k < a.length; k++) P[i + k] = a[k]; }, add = (P, i, ...a) => { for (let k = 0; k < a.length; k++) P[i + k] += a[k]; };
// udio vremena u kojem je stopalo na tlu, po brzini
const duty = v => v < 2.9 ? lerp(.62, .5, clamp((v - 1) / 1.9, 0, 1)) : v < 5.6 ? lerp(.5, .3, (v - 2.9) / 2.7) : lerp(.3, .21, clamp((v - 5.6) / 3.1, 0, 1));

export function locomotion(P, o, s, dt, t) {
  const y = STYLE[o.kind] || DEF, m = o.m ??= { u: Math.random(), v: 0, vs: 0, lx: 0, lz: 1, yaw: null, om: 0, air: 0, at: 0, sq: 0, sv: 0 }, sp = Math.hypot(s.vx || 0, s.vz || 0), k = 1 - Math.exp(-16 * dt), L = o.legL, R = o.R;
  m.v = lerp(m.v, sp, k); m.vs = lerp(m.vs, sp, 1 - Math.exp(-4 * dt)); if (sp > .25) { m.lx = lerp(m.lx, s.vx / sp, k); m.lz = lerp(m.lz, s.vz / sp, k); }
  const ya = o.group.rotation.y; if (m.yaw !== null && dt > 0) { const d = Math.atan2(S(ya - m.yaw), C(ya - m.yaw)); m.om = lerp(m.om, clamp(d / dt, -5, 5), 1 - Math.exp(-7 * dt)); } m.yaw = ya;
  // skok i doskok: opruga u koljenima
  if (s.air) m.at += dt; else { if (m.at > .12) m.sv -= Math.min(3.4, 1 + m.at * 2.6); m.at = 0; } m.air = lerp(m.air, s.air ? 1 : 0, 1 - Math.exp(-(s.air ? 11 : 20) * dt)); for (let n = Math.ceil(dt / .012), h = dt / (n || 1), i = 0; i < n; i++) { m.sv += (-210 * m.sq - 19 * m.sv) * h; m.sq += m.sv * h; } m.sq = Math.max(-.24, m.sq);
  const v = m.v, r = st(v, 2.6, 5.6), go = clamp(v / 1.4, 0, 1), du = duty(v), Am = lerp(.4, .55, r) * L, f = Math.max(lerp(.85, 1.3, r) * y.f, v * du / (2 * Am)), A = v * du / f / 2; if (v > .15) m.u = (m.u + f * dt * (1 - m.air * .6)) % 1; o.f = f;
  const u = m.u, mid = Math.cos(2 * TAU * (u - du / 2)), sw = C(TAU * (u - du * .3)), turn = clamp(-m.om * v * .011, -.2, .2), acc = clamp((v - m.vs) * .05, -.16, .16) * m.lz, lean = m.lz * (.03 * go + .15 * r * y.lean) + acc, side = -m.lx * r * .07 + turn, air = m.air;
  put(P, I.hp, S(TAU * (u - du / 2)) * -.014 * y.sway * go + S(t * .55) * .012 * (1 - go), -.016 - y.low * (1 + r * .5) - .04 * r - A * A / L * .32 + mid * lerp(.014, -.042, r) * y.bob * go + m.sq + S(t * 1.9) * .003 * (1 - go), 0);
  put(P, I.h, lean * .6 + y.low * .8, -sw * .15 * go * m.lz * y.tw, side + S(TAU * (u - du / 2)) * .035 * y.sway * go); put(P, I.sp, lean * .8 + y.low * 1.4 - y.up * .5 - m.sq * .9, sw * .13 * go * m.lz * y.tw, side * .3); put(P, I.ch, lean * .7 + y.low - y.up * .6 - m.sq * .8, sw * .15 * go * m.lz * y.tw, -side * .2); put(P, I.nk, -lean * .9 - y.low * 1.6 + y.up * .3, 0, -side * .6); put(P, I.hd, -lean * .9 + y.up * .3 - m.sq * .7, -sw * .06 * go, -side * .5);
  for (const [i, sg, x, a0] of [[I.fL, 0, R.foot_L, .2], [I.fR, .5, R.foot_R, -.24]]) {
    const w = (u + sg) % 1; let q, up = 0, pit = 0, fw = 0; if (w < du) { const e = w / du, h = st(e, .55, 1) * lerp(.5, .85, r) * go * Math.max(0, m.lz * .7 + .3); q = A * (1 - 2 * e); pit = h - (1 - st(e, 0, .18)) * .22 * go * (1 - r) * m.lz; up = S(h) * .15; fw = (1 - C(h)) * .15; }
    else { const e = (w - du) / (1 - du), z = e * e * (3 - 2 * e); q = lerp(-A, A, z); up = S(PI * Math.pow(e, .8)) * lerp(.06, .2, r) * y.lift * go + S(lerp(.5, .85, r)) * .15 * (1 - st(e, 0, .5)) * go; pit = lerp(lerp(.5, .95, r), -.22, st(e, .1, .85)) * go * m.lz; }
    const g = 1 - air; put(P, i, x.x * (1 + .12 * (1 - r)) + m.lx * q * g, x.y + up * g + air * (sg ? .17 : .3), x.z + m.lz * (q + fw - .03 * r) * g + air * a0, pit * g + air * .5, Math.sign(x.x) * y.toe * (1 - r * .5));
  }
  const arm = (i, x, ph) => { const a = S(TAU * (u + ph)), b = Math.max(0, r); put(P, i, x * lerp(.27, .2, b), lerp(-.2, .02, b) + Math.abs(a) * .05 * b, .06 + a * lerp(.17, .27, b) * go + b * .1, x * .8, -.35, -1); }; arm(I.aL, 1, .5 + .2); arm(I.aR, -1, .2);
  P[I.gL] = P[I.gR] = o.weapon ? 1 : 0; P[I.wf] = 0; put(P, I.w, 0, 0, 0, 0, 0, 0);
  // Steve svako malo pogleda u svoju napravu
  if (o.kind === "tehnicar" && !s.aim) { const q = win((t * .23 + .3) % 1, 0, .06, .4, .48); add(P, I.hd, .42 * q, -.3 * q, 0); add(P, I.nk, .18 * q, -.12 * q, 0); }
}
// puška na leđima, pištolj za pojasom
function stow(P, o) { P[I.gL] = P[I.gR] = 0; P[I.wf] = 1; if (o.kind === "pekarica") put(P, I.w, -.33, -.42, -.02, PI / 2 - .15, 0, .1); else if (o.weapon?.userData.pistol) put(P, I.w, -.17, -.3, .05, PI / 2, 0, 0); else put(P, I.w, .03, -.02, -.2, -PI / 2, 0, .55); }
const hand = (P, S1, x, y, z, px = 0, py = -1, pz = -.4) => put(P, S1 === "L" ? I.aL : I.aR, x, y, z, px || (S1 === "L" ? .7 : -.7), py, pz);
function stand(P, o, dy = 0) { for (const [i, k] of [[I.fL, "foot_L"], [I.fR, "foot_R"]]) { const x = o.R[k]; put(P, i, x.x * 1.15, x.y, x.z, 0, Math.sign(x.x) * .15); } put(P, I.hp, 0, -.02 + dy, 0); for (let i = I.h; i < I.fL; i++) P[i] = 0; }

export function sadness(P, o, s, dt, t) { const q = S(t * 1.1); stand(P, o, -.03); stow(P, o); put(P, I.h, 0, q * .05, q * .02); put(P, I.sp, .26, 0, 0); put(P, I.ch, .34 + S(t * 1.6) * .02, 0, -q * .03); put(P, I.nk, .32, 0, 0); put(P, I.hd, .42, S(t * 1.4) * .22, 0); hand(P, "L", .22, -.32, .16, .5, -.2, -1); hand(P, "R", -.22, -.32, .16, -.5, -.2, -1); const k = win((t * .35) % 1, .1, .2, .35, .5); P[I.fR + 2] += k * .16; P[I.fR + 1] += k * .04; }
// jato napada: ruke preko glave, sagnut, trči u cik-cak
export function mobbed(P, o, s, dt, t) { stow(P, o); const a = S(t * 17), b = S(t * 13 + 1); add(P, I.hp, 0, -.09, 0); add(P, I.sp, .1, a * .14, b * .1); add(P, I.ch, .14, b * .2, a * .1); add(P, I.nk, .22, 0, 0); add(P, I.hd, .1, a * .3, b * .12); hand(P, "L", .11 + a * .06, .47 + b * .05, -.02, 1, .1, .5); hand(P, "R", -.11 + b * .06, .47 + a * .05, -.05, -1, .1, .5); }
// proklizavanje: stoji na petama, noge bježe naprijed, tijelo se naginje unatrag, a ruke mašu kao propeleri
export function skid(P, o, s, dt, t) {
  const a = S(t * 24), b = C(t * 24), L = o.R.foot_L, F = o.R.foot_R; stand(P, o, -.12); stow(P, o); put(P, I.h, -.2, a * .1, b * .1); add(P, I.hp, 0, 0, -.12); put(P, I.sp, -.12, 0, a * .1); put(P, I.ch, -.1 + b * .08, a * .2, -a * .12); put(P, I.nk, .16, 0, 0); put(P, I.hd, .22, a * .12, b * .1);
  put(P, I.fL, L.x * 1.5, L.y + .03, L.z + .42 + a * .05, -.42, .25); put(P, I.fR, F.x * 1.5, F.y + .03, F.z + .2 + b * .05, -.36, -.25); hand(P, "L", .5 + b * .08, .2 + a * .36, .06 + b * .3, 1, .1, -.3); hand(P, "R", -.5 + a * .08, .2 + b * .36, .06 - a * .3, -1, .1, -.3);
}
export function wave(P, o, s, dt, t) { hand(P, "L", .36 + S(t * 9) * .1, .56, .1, .9, -.6, 0); add(P, I.ch, 0, 0, -.06 + S(t * 4.5) * .03); add(P, I.hd, 0, S(t * .7) * .3, .08); }
// „Disco”: pljesak iznad glave uz mali poskok
export function clap(P, o, s, dt, t) { stow(P, o); const c = .5 + .5 * C(t * 21), h = Math.abs(S(t * 10.5)); add(P, I.hp, 0, .05 * h - .03, 0); add(P, I.ch, -.08, 0, 0); add(P, I.hd, -.2, 0, 0); const w = .035 + .2 * (1 - c); hand(P, "L", w, .62, .16, 1, .1, .1); hand(P, "R", -w, .62, .16, -1, .1, .1); }
// cupkanje u mjestu: b je otkucaj, k koliko jako
export function groove(P, o, b, k) { const a = S(b * Math.PI), h = Math.abs(C(b * Math.PI)); add(P, I.hp, a * .05 * k, -.035 * h * k, 0); add(P, I.h, 0, 0, a * .07 * k); add(P, I.sp, 0, 0, -a * .09 * k); add(P, I.ch, .04 * h * k, 0, a * .06 * k); add(P, I.hd, .14 * h * k, 0, a * .1 * k); P[I.fL + 1] += Math.max(0, a) * .07 * k; P[I.fR + 1] += Math.max(0, -a) * .07 * k; }
// BOO!: nagne se naprijed, ruke visoko kao duh, prsti rašireni
export function boo(P, o, s, dt, t) { stow(P, o); const j = S(t * 34) * .02; add(P, I.hp, 0, -.05, .05); add(P, I.sp, .16, 0, 0); add(P, I.ch, .1, 0, j * 2); add(P, I.nk, -.12, 0, 0); add(P, I.hd, -.2, j * 3, 0); hand(P, "L", .34 + j, .5, .3, 1, .1, -.2); hand(P, "R", -.34 + j, .5, .3, -1, .1, -.2); }
// „Statues”: osam smiješnih poza; što dulje stoji, to se više njiše
const POZE = [
  (P, o) => { hand(P, "L", .66, .02, .02, .1, -1, -.1); hand(P, "R", -.66, .02, .02, -.1, -1, -.1); }, // slovo T
  (P, o) => { P[I.fR + 1] += .44; P[I.fR + 2] += .06; P[I.fR] *= .4; P[I.fR + 3] = .5; hand(P, "L", .13, .74, .05, 1, .1, -.1); hand(P, "R", -.13, .74, .05, -1, .1, -.1); add(P, I.hd, -.12, 0, .1); }, // flamingo
  (P, o) => { P[I.fL + 2] += .42; P[I.fL + 1] += .16; P[I.fL + 3] = -.35; P[I.fR + 2] -= .4; P[I.fR + 1] += .12; P[I.fR + 3] = .9; P[I.hp + 1] -= .07; add(P, I.sp, .16, .1, 0); add(P, I.ch, .12, .16, 0); hand(P, "L", .24, -.02, -.32, .8, -.2, -1); hand(P, "R", -.2, .12, .42, -.8, -.6, 0); add(P, I.hd, -.2, -.2, 0); }, // usred trka
  (P, o) => { put(P, I.h, 0, .2, .12); hand(P, "R", -.42, .78, .16, -1, 0, 0); hand(P, "L", .3, -.34, .04, 1, .1, -.5); P[I.fL] += .12; add(P, I.hd, -.22, -.5, 0); add(P, I.ch, -.1, -.12, .08); }, // disko
  (P, o) => { P[I.hp + 1] -= .07; hand(P, "L", .11, .33, .17, 1, -.5, .1); hand(P, "R", -.11, .33, .17, -1, -.5, .1); add(P, I.hd, -.16, 0, 0); P[I.fL + 4] = .5; P[I.fR + 4] = -.5; }, // ruke na obrazima
  (P, o) => { hand(P, "L", .17, .14, .62, .5, -1, 0); hand(P, "R", -.17, .06, .62, -.5, -1, 0); add(P, I.hd, .05, .1, .38); add(P, I.ch, .08, 0, .06); P[I.fR + 2] -= .2; }, // zombi
  (P, o) => { hand(P, "L", .4, .36, .04, 1, -.7, 0); hand(P, "R", -.4, .36, .04, -1, -.7, 0); add(P, I.ch, -.2, 0, 0); add(P, I.hd, -.05, .4, 0); P[I.fL] += .1; P[I.fR] -= .1; }, // snagator
  (P, o) => { P[I.fL + 1] += .3; P[I.fL + 2] -= .42; P[I.fL + 3] = 1.2; add(P, I.h, .34, 0, 0); add(P, I.sp, .16, 0, 0); hand(P, "L", .5, .3, .34, .6, -.8, 0); hand(P, "R", -.55, .1, -.2, -.6, -.8, 0); add(P, I.hd, -.45, 0, 0); }, // klizač na jednoj nozi
  (P, o, t) => { const f = Math.max(0, S(t * 13)), b = S(t * 6.5); P[I.hp + 1] += -.4 + f * .03; P[I.hp + 2] -= .1; for (const [i, s] of [[I.fL, 1], [I.fR, -1]]) { P[i] = s * .36; P[i + 1] += .02; P[i + 2] = .3; P[i + 3] = -.2; P[i + 4] = s * .7; } add(P, I.sp, .22, 0, 0); add(P, I.ch, .1, 0, S(t * 3.2) * .06); hand(P, "L", .2, .03 + f * .13, .1, 1, .15 + f * 1.1, -.15); hand(P, "R", -.2, .03 + f * .13, .1, -1, .15 + f * 1.1, -.15); add(P, I.nk, .12 + b * .14, 0, 0); add(P, I.hd, -.3 - b * .12, S(t * 1.9) * .5, 0); }, // kokoš na jajetu
  (P, o, t) => { P[I.hp + 1] -= .06; for (const [i, s] of [[I.fL, 1], [I.fR, -1]]) { P[i] += s * .17; P[i + 4] = s * .45; } add(P, I.sp, .12, 0, 0); add(P, I.ch, .06, 0, S(t * 1.7) * .02); const q = S(t * 21) * .012, w = S(t * 17 + 1) * .014; hand(P, "L", .47, -.27 + q, .15, 1, -.1, -.7); hand(P, "R", -.47, -.27 + w, .15, -1, -.1, -.7); add(P, I.nk, .06, 0, 0); add(P, I.hd, -.16, S(t * 1.3) * .04, 0); }, // spreman za potez
];
export function statue(P, o, s, dt, t) { stand(P, o); stow(P, o); POZE[(s.kip - 1) % POZE.length](P, o, t); if (s.kip > 8) return; const k = o.kw = Math.min(2.2, (o.kw || 0) + dt), a = .004 + .017 * k * k * .3, w = S(t * 11 + s.kip) * a, u = S(t * 7.3 + s.kip * 2) * a; add(P, I.h, u, 0, w); add(P, I.ch, 0, 0, -w * 1.6); add(P, I.hd, u, 0, -w); P[I.aL + 1] += w * 1.5; P[I.aR + 1] -= w * 1.5; }
export function stareAt(P, o, s, dt, t) { stand(P, o); const q = S(t * 2.6), b = S(t * 5.2); hand(P, "L", .3, -.3, .06, 1, .2, -.6); hand(P, "R", -.3, -.3, .06, -1, .2, -.6); put(P, I.h, .1, q * .1, 0); put(P, I.sp, .12, q * .1, 0); const y = s.hy || 0; put(P, I.ch, .1, q * .14 + y * .12, b * .02); put(P, I.nk, -.1, q * .2 + y * .4, 0); put(P, I.hd, -.04, q * .3 + y * .48, b * .05); P[I.fR + 1] += Math.max(0, S(t * 9)) * .05; }
// Teta Ruža zamahne iz cijelog tijela: k 0 zamah unatrag, 1 kraj udarca
// udarac nogom: noga se zamahne unatrag, sijevne naprijed i visoko, tijelo se nagne unatrag
export function kick(P, o, s) { const k = s.kck, w = st(k, 0, .4) * (1 - st(k, .5, .61)), h = st(k, .5, .66) * (1 - st(k, .84, 1)), L = o.R.foot_L, F = o.R.foot_R; stand(P, o, -.05 - w * .03); stow(P, o); put(P, I.h, w * .16 - h * .24, w * .4 - h * .35, 0); put(P, I.sp, w * .2 - h * .2, -w * .22 + h * .15, 0); put(P, I.ch, w * .12 - h * .08, -w * .35 + h * .4, 0); put(P, I.hd, .2, 0, 0); put(P, I.fL, L.x * .8, L.y + h * .05, .04, h * .35, .2); put(P, I.fR, F.x * .7, F.y + w * .36 + h * .66, -w * .58 + h * .74, w * 1 - h * .75, 0); hand(P, "L", .46, .06 + h * .1, lerp(.32, -.26, h), 1, -.6, -.3); hand(P, "R", -.46, .02 + h * .14, lerp(-.28, .36, h), -1, -.6, -.3); }
export function slap(P, o, s) { const k = s.slap, h = st(k, .25, .8), wd = st(k, 0, .2) * (1 - h); stand(P, o, -.05 - h * .06); put(P, I.hp, lerp(.05, -.04, h), P[I.hp + 1], lerp(-.08, .14, h)); put(P, I.h, lerp(-.06, .2, h), lerp(.75, -.7, h), 0); put(P, I.sp, lerp(-.12, .18, h), lerp(.35, -.3, h), -wd * .15); put(P, I.ch, lerp(-.16, .25, h), lerp(.5, -.5, h), lerp(-.2, .15, h)); put(P, I.nk, 0, lerp(-.5, .5, h), 0); put(P, I.hd, 0, lerp(-.8, .7, h), 0); put(P, I.fL, o.R.foot_L.x * 1.2, o.R.foot_L.y + S(clamp(k / .7, 0, 1) * PI) * .09, lerp(-.24, .34, h), wd * .4, .1); put(P, I.fR, o.R.foot_R.x * 1.2, o.R.foot_R.y + h * .06, -.12, h * .55, -.4); hand(P, "L", lerp(.5, .12, h), lerp(.42, .02, h) + S(h * PI) * .1, lerp(-.14, .5, h), 1, -.3, -.4); hand(P, "R", -.36, lerp(-.05, .12, h), lerp(.3, -.22, h)); }

// ---------------- slavlja: oko tri sekunde, pa kratko skakanje i opet ----------------
const LEN = 3.3, LOOP = 5.2;
function cheer(P, o, T, t) { const b = Math.abs(S(t * 6.6)), a = S(t * 6.6); stand(P, o, b * .1 - .05); stow(P, o); for (const i of [I.fL, I.fR]) { P[i + 1] += b * .09; P[i + 3] = b * .4; } put(P, I.h, 0, a * .12, 0); put(P, I.sp, -.05, 0, a * .06); put(P, I.ch, -.12, 0, a * .08); put(P, I.hd, -.18, a * .1, 0); hand(P, "L", .36 + a * .05, .5 + b * .1, .06, .8, -.7, 0); hand(P, "R", -.36 + a * .05, .5 + b * .1, .06, -.8, -.7, 0); }
const DANCE = {
  // Buck: puhne u cijev, ponosno krene i zapne o vlastitu nogu
  strijelac(P, o, T, t, cue) {
    stand(P, o); const up = st(T, 0, .28), blow = win(T, .45, .62, .95, 1.1), proud = win(T, 1.05, 1.25, 1.75, 1.85), trip = win(T, 1.78, 1.98, 2.35, 2.75), fix = st(T, 2.7, 2.95), mar = win(T, 1.2, 1.3, 1.75, 1.85);
    P[I.gR] = 1; P[I.gL] = 1 - st(T, 1, 1.2); P[I.wf] = 1; const ow = trip; put(P, I.w, lerp(-.1, -.2, proud) - ow * .1, lerp(-.26 - win(T, .3, .5, 1, 1.15) * .33, -.2, proud) + ow * .2, .3 - blow * .02 + ow * .12, lerp(-1.36, -1.5, proud) + ow * 1.2, .06 - blow * .08, lerp(.05, .1, proud) + ow * .5);
    put(P, I.ch, -.1 * up + blow * .18 - proud * .2 + trip * .5 - fix * .06, blow * -.05 + S(T * 9) * .06 * mar, 0); put(P, I.sp, -.04 + blow * .08 - proud * .08 + trip * .42, 0, 0); put(P, I.nk, blow * .2 - proud * .1 - trip * .3, 0, 0); put(P, I.hd, blow * .16 - proud * .2 - trip * .35, -blow * .1 + win(T, 2.55, 2.65, 2.8, 2.9) * .7 - win(T, 2.85, 2.95, 3.1, 3.25) * .7, 0);
    put(P, I.hp, 0, -.02 - trip * .16 + mar * Math.abs(S(T * 9)) * .02, trip * .22); P[I.h] = trip * .35; const a = S(T * 9 + .6) * mar; P[I.fL + 1] += Math.max(0, a) * .2; P[I.fL + 2] += Math.max(0, a) * .12; P[I.fR + 1] += Math.max(0, -a) * .2; P[I.fR + 2] += Math.max(0, -a) * .12;
    P[I.fR + 1] += trip * .16; P[I.fR + 2] -= trip * .3; P[I.fR] += trip * .14; P[I.fR + 3] = trip * 1.1; P[I.fL + 2] += trip * .3; const fl = S(T * 26) * trip; hand(P, "L", lerp(.3, .44, proud + trip) , lerp(-.22, .1, trip) + fl * .22, lerp(.05, .34, trip), .9, -.4, -.5); const cap = win(T, 2.7, 2.9, 3.1, 3.3); if (cap > 0) hand(P, "L", lerp(.3, .14, cap), lerp(-.2, .52, cap), lerp(.1, .1, cap), 1, -.2, .2);
    cue("puh", T > .7); cue("spot", T > 1.92);
  },
  // Zora: laso od mreže iznad glave, baci ga i ulovi samu sebe
  zamkar(P, o, T, t, cue) {
    stand(P, o); stow(P, o); const sp = win(T, .1, .3, 1.5, 1.65), a = T * 13, thr = win(T, 1.5, 1.7, 1.85, 2), net = st(T, 2, 2.15), wr = net * (1 - st(T, 3.05, 3.3)); o.las = { a, k: T < 2 ? st(T, 0, .3) : 0, y: T < 1.55 ? 0 : S(clamp((T - 1.55) / .5, 0, 1) * PI) * .9, net: wr };
    put(P, I.hp, S(a) * .05 * sp, -.03 + Math.abs(S(T * 6.5)) * .03 * sp - wr * .1, 0); put(P, I.h, 0, S(a - .6) * .18 * sp + S(T * 21) * .12 * wr, C(a) * .06 * sp); put(P, I.sp, -.05 * sp + wr * .15, 0, C(a) * .06 * sp + S(T * 19) * .1 * wr); put(P, I.ch, -.12 * sp - thr * .2 + wr * .16, S(a) * .12 * sp + S(T * 23) * .2 * wr, 0); put(P, I.hd, -.2 * sp - thr * .5 + wr * .2, S(T * 17) * .35 * wr, 0);
    hand(P, "R", -.2 + S(a) * .13 * sp - thr * .1, lerp(-.2, .56, Math.max(sp, thr)), .06 + C(a) * .13 * sp + thr * .25, -1, -.4, 0); hand(P, "L", .3, -.18 + sp * .1, .12 + S(T * 6.5) * .06, .9, -.3, -.8); if (wr > 0) { hand(P, "R", lerp(P[I.aR], -.17 + S(T * 24) * .05, wr), lerp(P[I.aR + 1], -.02 + S(T * 20) * .07, wr), lerp(P[I.aR + 2], .24, wr)); hand(P, "L", lerp(P[I.aL], .17 + S(T * 22) * .05, wr), lerp(P[I.aL + 1], -.02 - S(T * 20) * .07, wr), lerp(P[I.aL + 2], .24, wr)); }
    P[I.fR + 1] += Math.max(0, S(T * 20)) * .07 * wr; P[I.fL + 1] += Math.max(0, -S(T * 20)) * .07 * wr; cue("laso", T > .15); cue("ulov", T > 2.02);
  },
  // Betty: pljesne brašnjavim rukama, oblak joj sjedne na lice, pa kihne iz sve snage
  pekarica(P, o, T, t, cue) {
    stand(P, o); stow(P, o); const hop = win(T, 0, .08, .85, .95), b = Math.abs(S(T * 7.2)) * hop, clap = T < 1 ? .5 + .5 * C(T * 14.4) : 1 - st(T, 1, 1.12) + win(T, 1.12, 1.16, 1.2, 1.4), ah = win(T, 1.45, 2.05, 2.1, 2.18), wig = S(T * 30) * ah, ch = win(T, 2.1, 2.2, 2.45, 2.8), end = st(T, 2.8, 3);
    put(P, I.hp, S(T * 7.2) * .05 * hop, -.03 + b * .07 - ch * .16, ah * -.05 + ch * .08); put(P, I.h, ah * -.08 + ch * .3, 0, S(T * 7.2) * .08 * hop); put(P, I.sp, ah * -.16 + ch * .4, 0, S(T * 7.2) * -.1 * hop); put(P, I.ch, ah * -.3 + ch * .42 - .05, 0, S(T * 7.2) * .1 * hop); put(P, I.nk, ah * -.25 + ch * .1, 0, 0); put(P, I.hd, ah * -.35 + ch * .35 + win(T, 1.15, 1.25, 1.4, 1.5) * -.15, wig * .06 + win(T, 2.85, 2.95, 3.1, 3.25) * S(T * 24) * .35, S(T * 7.2) * .12 * hop);
    const w = lerp(.05, .3, 1 - clap) * (1 - ah) + ah * .2, y = lerp(.12, .2, hop) + ah * .15; hand(P, "L", lerp(w, .16, ch), y - ch * .02, .36 - ah * .1 - ch * .12); hand(P, "R", lerp(-w, -.16, ch), y - ch * .02, .36 - ah * .1 - ch * .12); if (end > 0) { hand(P, "L", lerp(P[I.aL], .3, end), lerp(P[I.aL + 1], -.05, end), lerp(P[I.aL + 2], .12, end)); hand(P, "R", lerp(P[I.aR], -.3, end), lerp(P[I.aR + 1], -.05, end), lerp(P[I.aR + 2], .12, end)); }
    for (const [i, s] of [[I.fL, 1], [I.fR, -1]]) { P[i + 1] += Math.max(0, S(T * 7.2) * s) * .13 * hop; if (ch > .3) { P[i + 1] += ch * .06; P[i + 3] = ch * .5; } }
    for (let i = 0; i < 2; i++) cue("pljes" + i, T > .43 + i * .435, "pljes"); cue("oblak", T > 1.16); cue("kih", T > 2.12);
  },
  // Hank: digne rukavicu, zvizne i ponosno čeka. Gary stigne s krive strane
  // Rocco: skok s rukama u zrak, doskok "superjunaka" na šaku, pa pokaže mišiće
  kaskader(P, o, T, t, cue) {
    const pre = win(T, .08, .22, .28, .36), air = S(clamp((T - .32) / .62, 0, 1) * PI), dn = win(T, .94, 1.06, 1.85, 2.05), fx = st(T, 2.05, 2.3), pump = fx * S(T * 14) * .04, tw = fx * S(T * 6.5);
    stand(P, o, -.02); stow(P, o); put(P, I.hp, 0, -.02 + air * .45 - dn * .4 - pre * .2, dn * .05); for (const i of [I.fL, I.fR]) P[i + 1] += air * .43; P[I.fL + 2] += dn * .3 + air * .1; P[I.fR + 2] -= dn * .34;
    put(P, I.h, 0, tw * .12, 0); put(P, I.sp, dn * .35 - air * .15 + pre * .2, tw * .15, 0); put(P, I.ch, dn * .3 - air * .22 - fx * .12 + pre * .15, tw * .25, 0); put(P, I.nk, 0, 0, 0); put(P, I.hd, -dn * .5 - fx * .1 - air * .1, tw * -.25, 0);
    if (fx > 0) { hand(P, "L", .44, .4 + pump, .02, 1, .1, .4); hand(P, "R", -.44, .4 - pump, .02, -1, .1, .4); } else { hand(P, "L", lerp(.3 + air * .08, .14, dn), lerp(-.22 + air * .85 - pre * .1, -.6, dn), lerp(.08, .26, dn), 1, .1, .4); hand(P, "R", -(.3 + air * .08) - dn * .26, lerp(-.22 + air * .85 - pre * .1, .34, dn), .06 - dn * .22, -1, .1, .4); }
    cue("skok", T > .3); cue("spot", T > 1.02);
  },
  sokolar(P, o, T, t, cue) {
    stand(P, o); stow(P, o); const up = win(T, 0, .3, 1.72, 1.8), wh = win(T, .3, .42, .8, .95), wait = win(T, .95, 1.1, 1.6, 1.7), look = win(T, 1.5, 1.6, 1.74, 1.8), duck = win(T, 1.74, 1.88, 2.5, 2.75), end = st(T, 2.7, 2.95), a = S(T * 25) * duck;
    put(P, I.hp, 0, -.02 - duck * .3, -duck * .1); put(P, I.h, duck * .3, look * .5, 0); put(P, I.sp, -.08 * up + duck * .45, look * .3 + a * .1, 0); put(P, I.ch, -.16 * up + duck * .3 - wh * .06, look * .3 - up * .12, a * .06); put(P, I.nk, -.06 * up, look * .4, 0); put(P, I.hd, -.22 * wait - .1 * up + duck * .25, look * .8 + wait * S(T * 5) * .25 - end * S(T * 17) * .22, 0);
    P[I.fR + 3] = -Math.max(0, S(T * 17)) * .35 * wait; for (const i of [I.fL, I.fR]) P[i + 1] += duck * .02; hand(P, "L", lerp(.3, .5, up), lerp(-.25, .22, up), lerp(.1, .34, up), 1, -.3, -.3); hand(P, "R", lerp(-.28, -.05, wh), lerp(-.24, .16, wh) + wait * -.02, lerp(.1, .2, wh), -1, -.3, -.2);
    if (duck > 0) { hand(P, "L", lerp(P[I.aL], .13 + a * .05, duck), lerp(P[I.aL + 1], .44, duck), lerp(P[I.aL + 2], .06, duck), 1, .1, .5); hand(P, "R", lerp(P[I.aR], -.13 + a * .05, duck), lerp(P[I.aR + 1], .44, duck), lerp(P[I.aR + 2], .04, duck), -1, .1, .5); }
    if (end > 0) hand(P, "R", lerp(P[I.aR], -.15, end), lerp(P[I.aR + 1], .37, end), lerp(P[I.aR + 2], .16, end), -1, .1, -.1); cue("zvizduk", T > .42); cue("honk", T > 1.5); cue("perje", T > 1.84); cue("ugriz", T > 1.84, "ujed");
  },
  // Steve: robot, svaki pokret stane; antena iskri
  tehnicar(P, o, T, t, cue) {
    stand(P, o); stow(P, o); const n = Math.floor(T / .27), k = st((T / .27) % 1, 0, .38), Q = [[1, -1, .5, 0], [1, 1, .5, .1], [-1, 1, -.5, 0], [-1, -1, -.5, .1], [1, -1, 0, .06], [-1, 1, 0, 0], [1, 1, .7, .1], [-1, -1, -.7, .1]], A0 = Q[(n + 7) % 8], B0 = Q[n % 8], q = A0.map((x, i) => lerp(x, B0[i], k)), jit = (1 - k) * S(T * 90) * .012;
    put(P, I.hp, q[2] * .06, -.03 - q[3], 0); put(P, I.h, 0, q[2] * .25, 0); put(P, I.sp, 0, q[2] * .35, q[0] * .05); put(P, I.ch, -.05, q[2] * .5 + jit, -q[0] * .06); put(P, I.nk, 0, 0, 0); put(P, I.hd, 0, -q[2] * 1.3 + jit * 2, q[1] * .16);
    hand(P, "L", .38, q[0] > 0 ? lerp(0, .3, q[0]) : lerp(0, -.26, -q[0]), .2 + jit, 1, .0, -.1); hand(P, "R", -.38, q[1] > 0 ? lerp(0, .3, q[1]) : lerp(0, -.26, -q[1]), .2 - jit, -1, .0, -.1); P[I.fL + 1] += Math.max(0, q[2]) * .1; P[I.fR + 1] += Math.max(0, -q[2]) * .1;
    for (let i = 0; i < 6; i++) cue("iskra" + i, T > .25 + i * .5, "iskra");
  },
};
export function celebrate(P, o, s, dt, t) {
  o.ct = (o.ct || 0) + dt; const n = Math.floor(o.ct / LOOP), T = o.ct - n * LOOP; if (o.cn !== n) { o.cn = n; o.cd = {}; } o.las = null; const D = DANCE[o.kind]; if (!D || T > LEN) return cheer(P, o, T, t);
  D(P, o, T, t, (k, on, c) => { if (on && !o.cd[k]) { o.cd[k] = 1; o.constructor.cue?.(o, c || k); } });
}
