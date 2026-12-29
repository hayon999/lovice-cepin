// Runde (v6). U svakom trenutku događa se samo jedna stvar:
//   card  kartica: tko je golub i što radiš
//   hide  golub je u jatu i mora pojesti tri zlatne mrvice; svaka ga udeblja, a svi vide gdje je pojedena
//   race  jato odleti, ostane samo on i mora do tete Ruže; tko ga zadnji pogodi, uđe u njega
//   res   tko je dostavio, koliko tko ima i tko je sljedeći golub
// Svaka mrvica je jedno srce (S.hp): svaki pogodak uzme jedno, a tko uzme zadnje, uđe u goluba. Pokradeni igrač ispadne iz goluba kao svoj lovac.
import * as W from "./world.js";
import { TYPES, RND, RIV, RACE, SWAP, BOO, TIME, WIND, SHOT_GAP, SHOT_R, RUN, TOP, RIDE, BONK, HOT, clamp, lerp, damp, wrap } from "./config.js";
import { Game, COMMON_N, BR, EYE, commonAt, setQ, arenas, next4, route, rlen, raceAim, raceCoins, stepHunter, findPath, wetAt, stepBird, flush, birdFloor, floorAt, flat, hitBox, inBoo, setTimeout2 as later, r1, seen } from "./sim.js";

const O = {}, bot0 = () => ({ n: 0, path: [], next: 0, see: 0, mag: 99, cool: 0, ax: 0, ay: 0, cds: {}, rt: Math.random() * .3 });
const hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// koliko je golub debeo (0 do 3): u jatu po mrvici, u zraku po srcima koja su mu ostala
export const fatOf = S => !S.v6 ? 0 : S.ph === "race" || S.ph === "res" ? clamp((S.hp - 1) * 1.4, 0, 3) : clamp(S.eat || 0, 0, 3);
// vožnja s jatom: c je [sredina trga x, visina tla, z, polumjer]
export const rideOf = c => ({ t: RIDE.s, T: RIDE.s, x: c[0], y: c[1], z: c[2], r: c[3] });
// poneki golub u jatu je bucmast i sam od sebe, da debljina ne bude siguran dokaz
const mpOf = s => s > RND.mp ? 0 : s <= 9 ? 2 : 3;
// visina goluba na nečijoj glavi; velike glave su i više
export const topY = S => TOP.y + (S.tw === "glave" ? .62 : 0);
export const chub = i => i % 9 === 4 ? 1 : i % 9 === 7 ? .55 : 0, chubOf = (S, i) => S.tw === "debeli" ? 1 + i % 3 : chub(i);
// brzina goluba u potjeri: svaka mrvica usporava, a novčići na putu ubrzavaju
export const pace = (S, cs) => (1 - RND.fat * fatOf(S)) * (1 + RND.cs * clamp(cs || 0, 0, 1));
// skupina koja upravo trči prema mrvici u smjeru yaw; tko ide s njom, trči i on
export const runWith = (S, p, yaw) => { for (const f of S.fan) { if (S.t < f.t || S.t > f.u) continue; const d = hyp(f, p); if (d > 1 && d < 12 && Math.abs(wrap(Math.atan2(-(f.x - p.x), -(f.z - p.z)) - yaw)) < .9) return f; } return null; };

// iznenađenja: noc noć, glave velike glave, debeli cijelo jato je debelo, stuc golub štuca, dupli pismo vrijedi dvostruko, mjesec visoki skokovi, div golub u letu naraste
export const SUR_AT = 3, SUR = ["glave", "div", "krumpir", "noc", "stuc", "debeli"]; // u Letters i Longest pigeon: jedna najavljena runda iznenađenja po meču, tek kad igrači znaju igru
// golub bomba: krug iz kojeg se ne može, guranje hicem i koliko je puta do praska još otkucalo (isto za sve igrače i u isječku)
export const ringIn = (p, c, m = .6) => { if (!c) return; const x = p.x - c.x, z = p.z - c.z, d = Math.hypot(x, z), r = c.r - m; if (d > r) { p.x = c.x + x / d * r; p.z = c.z + z / d * r; } };
export const knock = (p, dt) => { const q = p.kb; if (!q) return; const x = p.x + q.x * dt, z = p.z + q.z * dt; if (!hitBox(x, p.y - .3, z, .8)) { p.x = x; p.z = z; } p.sp = Math.min(p.sp || 0, 3); if ((q.t -= dt) <= 0) p.kb = null; };
export const hotV = S => HOT.v * (1 + .32 * clamp((S.t - S.hot.go - 2.5) / 4, 0, 1));
export const tickOf = s => 20.9 * Math.log(1 + .368 * clamp(s, 0, 14)) + Math.max(0, s - 14) / .8;
export const TWIST_IDS = ["noc", "glave", "debeli", "stuc", "dupli", "mjesec", "div", "krumpir"], TW_EV = { noc: ["noc"], mjesec: ["mjesec"] };

export class Rounds extends Game {
  first() {
    const S = this.S, A = W.QUARTERS.flatMap((_, q) => arenas(q).map((c, a) => [q, a])).filter(([q, a]) => next4(q, a).length > 1);
    Object.assign(S, { v6: 1, carry: 1, ev: [], skillAt: 1e9, cooAt: 1e9, round: 0, ph: "", pe: 0, hp: 1, eat: 0, cr: [], red: null, slow: null, res: null, lh: "", nk: 0, crown: this.opt.crown || null, party: this.opt.party || 0, lg: this.opt.lg || 0 }); const k = this.k = clamp(this.opt.lv ?? .3, 0, 1.2); /* vještina računala: razmak i točnost hitaca, oko za krivog goluba, izmicanje */ [S.q, S.ar] = this.opt.at || A[this.R() * A.length | 0]; this.used = [S.q + "." + S.ar];
    for (const id in S.players) S.players[id].lr = 0; const e = this.emit; this.emit = () => { }; this.begin(); this.emit = e; // prvu karticu main nacrta iz stanja
  }
  hunters() { return Object.keys(this.P).filter(i => i !== this.pid); }
  seat(pl) { return Object.keys(this.S.players).find(i => this.S.players[i].pl === pl); }

  // ---------------- 1. kartica ----------------
  begin(sw = null) {
    const S = this.S, t = S.t, b = this.bird(), c = arenas(S.q)[S.ar], L = this.hunters(), H = {}; if (this.opt.party) { const q = S.res?.tw?.[S.res.pk ?? this.R() * 3 | 0] || this.draw3(1)[0]; this.tbag = this.tbag.filter(x => x !== q); S.tw = (typeof window !== "undefined" && window.__tw) || q; if (S.tw === "krumpir") this.hotD = 1; } else S.tw = this.sur(S.round + 1); const pot = S.tw === "krumpir", T = pot ? HOT.card[(this.opt.exp || 0) > 0 ? 1 : 0] : (this.cardT ?? RND.card[(S.round ? 2 : 0) + ((this.opt.exp || 0) > 0 ? 1 : 0)]) + (S.tw && !S.res?.tw ? .7 : 0); S.ev = TW_EV[S.tw] || [];
    Object.assign(S, { ph: "card", wait: T, pe: r1(t + T), roundT: 0, q0: -1, ar0: -1, away: {}, po: {}, fan: [], sh: {}, gad: [], slip: [], boo: null, sus: null, fin: null, alarm: null, red: null, slow: null, hp: 1, eat: 0, nk: 0, lh: "", reveal: 0, safe: 0, out: 0, k: 0, hg: 0, fd: 0, hat: null, hot: null, mp: S.mode === "vrijeme" ? mpOf(S.goal - (S.players[this.pid].vr || 0)) : 0 }); S.round++; setQ(S); this.rh = {}; S.players[this.pid].hid = (S.players[this.pid].hid || 0) + (pot ? 0 : 1); /* bomba nije skrivanje, pa mu red za skrivanje ostaje */
    this.bw = this.nom = this.ring = null; this.hatT = t + T + 1.2; b.low = 1; this.poops.length = 0; this.camp = {}; this.mc = {}; this.wr = {}; this.hc = []; this.et = 0; S.circ = { x: c.x, y: c.y, z: c.z, r: SWAP.r, u: 1e9, al: 1 };
    this.edge(c, L.length).forEach((p, k) => { const id = L[k], h = this.P[id]; H[id] = [p[0], r1(p[1] + .05), p[2], r1(Math.atan2(p[0] - c.x, p[2] - c.z))]; Object.assign(h, { x: H[id][0], y: H[id][1], z: H[id][2], yaw: H[id][3], pitch: 0, vx: 0, vy: 0, vz: 0, ground: true, launch: null, ride: null, soft: 0, drop: 0, fall: 0, up: 0, mob: 0, stun: 0, rush: 0, aim: 0 }); if (this.br[id]) this.br[id] = bot0(); S.players[id].cd = {}; });
    Object.assign(b, { x: c.x, z: c.z, stun: 0, turbo: 0, cs: 0 }); this.possess(b); for (const i in S.away) S.away[i].b = t + 200; if (this.br[this.pid]) this.br[this.pid] = bot0(); if (pot) S.cr = []; else this.crumbs(c, b); S.players[this.pid].lr = S.round; S.done = S.players[this.pid].pis;
    this.emit({ k: "kartica", n: S.round, sw, H, b: [r1(b.x), r1(b.y), r1(b.z), r1(b.yaw)], q: S.q, ar: S.ar, cr: S.cr, s: T, circ: S.circ, away: S.away, tw: S.tw, ev: S.ev, mp: S.mp }); this.hicT = t + T + 3 + this.R() * 2;
  }
  // vreća iznenađenja za Party: n različitih, a nijedno se ne ponovi dok sva ne prođu
  draw3(n) { const S = this.S, m = Math.max(...Object.values(S.players).map(p => p.pis || 0)), bad = x => x === "dupli" && m + 2 >= S.need || x === "krumpir" && (m + 1 >= S.need || !S.round); this.tbag = (this.tbag || []).filter(x => !bad(x)); if (this.tbag.length < n) { const o = this.tbag, L = TWIST_IDS.filter(x => !o.includes(x) && x !== S.tw && !bad(x)); for (let i = L.length - 1; i > 0; i--) { const j = this.R() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } this.tbag = [...L, ...o]; } const q = this.tbag.slice(-n); if (n > 1 && !this.hotD && !bad("krumpir") && !q.includes("krumpir")) q[this.R() * n | 0] = "krumpir"; /* dok ju nisu odigrali, bomba je uvijek u ponudi */ return q; }
  // iznenađenje u rundi n: tek kad igrači znaju igru, u 3., 5., 7… rundi, svaki put drugo
  sur(n) { const S = this.S, q = this.opt.sur && n >= SUR_AT && (n - SUR_AT) % 2 === 0 ? SUR[(SUR.indexOf(this.opt.sur) + (n - SUR_AT) / 2 + SUR.length) % SUR.length] : ""; return q === "krumpir" && (S.mode === "vrijeme" || Math.max(...Object.values(S.players).map(p => p.pis || 0)) + 1 >= S.need) ? "div" : q; }
  // tri zlatne mrvice, svaka na svojoj strani trga; najbliža je par koraka od goluba
  crumbs(c, b, near = 4.5) {
    const S = this.S; let best = null, top = -1e9;
    for (let k = 0; k < 40 && top < -1; k++) {
      const L = []; for (let j = 0; j < 40 && L.length < RND.need; j++) { const a = this.R() * 6.283, d = 2 + this.R() * 8, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = birdFloor({ x, y: 1.5, z }); if (y < -1 || y > 1.4 || L.some(p => Math.hypot(p.x - x, p.z - z) < RND.gap - k * .06) || !flat(x, z, 1.1, y) || hitBox(x, y + .02, z)) continue; L.push({ x: r1(x), y: r1(y), z: r1(z), e: 0 }); }
      if (L.length < RND.need) continue; const v = -Math.abs(Math.min(...L.map(p => hyp(p, b))) - near); if (v > top) { top = v; best = L; }
    }
    S.cr = best || c.H.slice(0, RND.need).map(h => ({ x: r1(h.x), y: h.y, z: r1(h.z), e: 0 }));
  }

  // ---------------- 2. traženje ----------------
  // tko je na korak do pobjede u Longest pigeon, nema se više gdje skriti: odmah leti, a što mu manje nedostaje, to ima manje srca
  open6() { const S = this.S, t = S.t; S.ph = "hide"; this.hT = t; this.fl = null; S.hg = r1(t + RND.growl[0]); S.pe = r1(t + (this.hideT ?? RND.hide)); this.ft = t + RND.fan[0]; if (S.tw === "krumpir") return this.hot0(); for (const id in S.players) S.players[id].cd.boo = r1(t + .5); if (S.mp) { S.hp = S.mp; return this.chase("mp"); } this.emit({ k: "trazi", s: r1(S.pe - t), hg: S.hg, cb: .5 }); }
  // skupina iz jata potrči prema jednoj od preostalih mrvica: zaklon za igračeva goluba
  group(ci) {
    const S = this.S, t = S.t, L = S.cr.map((q, i) => ({ q, i })).filter(e => !e.q.e), pick = ci !== undefined ? L.find(e => e.i === ci) : L.filter(e => L.length < 2 || e.i !== this.gi)[this.R() * Math.max(1, L.length - (L.length > 1 && L.some(e => e.i === this.gi) ? 1 : 0)) | 0]; if (!pick) return null; const { q, i } = pick; this.gi = i; const H = [], o = {};
    for (let j = 0; j < COMMON_N; j++) { if (S.away[j] || S.fan.some(f => f.n.includes(j)) || commonAt(j, t, S.away, o) !== 0 || Math.abs(o.y - q.y) > .5) continue; const d = hyp(o, q); if (d > 1.2 && d < 15 && this.way(o, q.x, q.z)) H.push([d + this.R() * 6, j]); }
    const n = RND.grp[0] + (this.R() * (RND.grp[1] - RND.grp[0] + 1) | 0), f = { x: q.x, y: q.y, z: q.z, t: r1(t), u: r1(t + lerp(RND.stay[0], RND.stay[1], this.R())), w: .25, n: H.sort((a, b) => a[0] - b[0]).slice(0, n).map(h => h[1]), c: i }; if (f.n.length < 2) return null; S.fan.push(f); this.emit({ k: "trka", f }); return f;
  }
  hide(b, dt) {
    const S = this.S, t = S.t; if (S.fan.length) S.fan = S.fan.filter(f => t < f.u + 9);
    if (S.tw === "stuc" && t > this.hicT) { this.hicT = t + 3.4 + this.R() * 2.4; this.emit({ k: "stuc", x: r1(b.x), y: r1(b.y), z: r1(b.z) }); }
    // gladan golub: tko dugo ne pojede mrvicu, njemu zakruli trbuh i svi ga čuju
    if (t > S.hg && !this.full && !S.les) { S.hg = r1(t + RND.growl[2]); this.coo = (this.coo || 0) + 1; this.emit({ k: "stuc", v: 2, id: this.pid, hg: S.hg, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); }
    if (S.hat) this.head(b); if (S.ph !== "hide") return; this.fool(b, dt);
    if (S.sus && t > S.sus.u && !this.ring) S.sus = null; if (this.ring && t > this.ring.t) this.clue(b);
    if (t > this.ft) { this.ft = t + lerp(RND.fan[1], RND.fan[2], this.R()); this.group(); }
    if (this.bw && t > this.bw.u) this.busted(b);
    if (this.full) { if (t >= S.pe) { this.full = 0; this.chase("burp"); } return; }
    if (t >= S.pe) return this.chase("time"); this.nibble(b, dt);
  }
  // koliko su lovci bili blizu a da ga nisu prepoznali: otkrije se tek na kartici nakon runde
  fo(pl) { return (this.fl ??= {})[pl] ??= { s: 0, n: 0, d: 9, h: 0, k: 0 }; }
  fool(b, dt) {
    const S = this.S; if (S.les || (this.fT = (this.fT || 0) + dt) < .1) return; const e = this.fT; this.fT = 0;
    for (const id of this.hunters()) {
      const h = this.P[id], x = b.x - h.x, z = b.z - h.z, d = Math.hypot(x, z); if (d > 14 || h.mob > 0 || h.launch || S.hat?.id === id || Math.abs(b.y - h.y) > 2.5) continue; const f = this.fo(S.players[id].pl); if (d < 2.4) { f.n += e; f.d = Math.min(f.d, d); }
      if (d > 1.2 && Math.abs(wrap(Math.atan2(-x, -z) - h.yaw)) < .04 + .3 / d && W.sees({ x: h.x, y: h.y + EYE, z: h.z }, b)) f.s += e;
    }
  }
  tale(how, by) { const S = this.S, q = S.hat; if (q) this.fo(S.players[q.id].pl).h += S.t - q.t; this.tl = { p: S.players[this.pid].pl, by: how === "hit" ? S.players[by]?.pl : 0, s: S.t - this.hT, f: this.fl || {} }; this.fl = null; }
  facts() {
    const T = this.tl, o = {}, L = []; this.tl = null; if (!T) return;
    for (const p of Object.values(this.S.players)) { const f = T.f[p.pl]; if (p.pl === T.p) continue; if (p.pl === T.by) { o[p.pl] = ["f", r1(T.s)]; continue; } if (!f) continue; const c = f.h >= 1.5 ? ["h", f.h, 4 + f.h * .2] : f.s >= 1.2 ? ["s", f.s, 1 + f.s * .5] : f.n >= .7 ? ["n", Math.max(.5, f.d), 1 + f.n * .3] : f.k > 1 ? ["k", f.k] : null; if (!c) continue; o[p.pl] = [c[0], r1(c[1])]; if (c[2]) L.push([c[2], c[0], r1(c[1]), p.pl]); }
    L.sort((a, b) => b[0] - a[0]); if (L[0]) o[T.p] = L[0].slice(1); return { p: T.p, o };
  }
  // golub na mrvici: pojede je, udeblja se, a svi vide gdje je nestala
  nibble(b, dt) {
    const S = this.S, t = S.t, i = b.act && b.perched === 1 ? S.cr.findIndex(q => !q.e && hyp(q, b) < RND.eat[0] && Math.abs(q.y + BR - b.y) < .8) : -1; if (i < 0) { this.et = 0; return; } if ((this.et += dt) < RND.eat[1]) return; this.et = 0;
    this.gain(S.cr[i], i); }
  gain(q, i) {
    const S = this.S, t = S.t, P = S.players[this.pid]; if (i >= 0) q.e = r1(t); S.eat++; S.hp = S.eat; S.hg = S.fd = r1(t + RND.growl[1]); P.njam = (P.njam || 0) + 1; if (i >= 0) for (const f of S.fan) if (f.c === i) f.u = r1(Math.min(f.u, t + .5 + this.R() * .9)); if (i >= 0) this.nom = { t, x: q.x, z: q.z };
    this.emit({ k: "njam", id: this.pid, i, n: S.eat, hp: S.hp, hg: S.hg, x: q.x, y: q.y, z: q.z, hd: S.hat?.id }); if (S.eat >= RND.need) { this.full = 1; S.pe = r1(t + .5); }
  }
  // ---- golub na lovčevoj glavi ----
  // smije skočiti na glavu lovcu koji mu priđe: svake dvije sekunde jedno srce, a vide ga svi osim onoga tko ga nosi. BOO! tog lovca ga istjera, a ostali ga mogu skinuti hicem
  mount(id) {
    const S = this.S, t = S.t, b = this.bird(), h = this.P[id], bot = this.br[this.pid]; if (S.ph !== "hide" || S.wait || S.les && S.les.n !== "head" || S.hat || this.full || t < this.hatT || !h || id === this.pid || !b.perched || h.fall > 0 || h.mob > 0 || h.launch || !h.ground || hyp(h, b) > TOP.r + (bot ? 0 : TOP.lag) || Math.abs(h.y + BR - b.y) > 1.6 && b.perched !== 3) return;
    S.hat = { id, t: r1(t), n: 0 }; S.sus = null; this.bw = null; if (this.ring) this.ring.in = 0; this.et = 0; const P = S.players[id], B = this.br[id]; P.sesir = (P.sesir || 0) + 1; if (B) { B.bo = Math.max(B.bo || 0, t + 2 + this.R() * 4.5); if (B.tg?.me) B.tg = B.wu = null; } this.head(b); this.emit({ k: "glava", id, x: r1(b.x), y: r1(b.y), z: r1(b.z) });
  }
  head(b) {
    const S = this.S, t = S.t, q = S.hat, h = this.P[q.id]; if (!h || h.fall > 0 || h.mob > 0 || h.launch) return this.off("pad"); Object.assign(b, { x: h.x, y: h.y + topY(S), z: h.z, yaw: h.yaw, perched: 3, act: 1, sp: 0, vx: 0, vy: 0, vz: 0, lift: 0, pitch: 0, bank: 0 });
    if (t - q.t > TOP.eat * (q.n + 1) && !this.full) { S.hat = { ...q, n: q.n + 1 }; this.gain({ x: r1(b.x), y: r1(b.y), z: r1(b.z) }, -1); }
  }
  // siđe s glave na tlo iza lovca i opet je jedan od golubova
  off(how) {
    const S = this.S, t = S.t, q = S.hat, b = this.bird(), h = this.P[q.id], y0 = Math.max(0, floorAt(h.x, h.z, h.y)); let p = null; for (const d of [1.5, 1, 2]) for (const a of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, 3.1]) { const x = h.x + Math.sin(h.yaw + a) * d, z = h.z + Math.cos(h.yaw + a) * d, y = birdFloor({ x, y: h.y + 1, z }); if (p || Math.abs(y - y0) > .5 || hitBox(x, y + .02, z) || S.circ && Math.hypot(x - S.circ.x, z - S.circ.z) > S.circ.r - .8) continue; p = { x: r1(x), y: r1(y + BR), z: r1(z) }; } p ??= { x: r1(h.x), y: r1(y0 + BR), z: r1(h.z) };
    this.fo(S.players[q.id].pl).h += t - q.t; S.hat = null; this.hatT = t + TOP.cd; Object.assign(b, p, { perched: 1, act: 1, sp: 0, vx: 0, vy: 0, vz: 0 }); this.emit({ k: "glavakraj", id: q.id, s: r1(t - q.t), how, ...p });
  }
  boo(id) {
    const S = this.S, t = S.t, me = S.players[id], p = this.P[id], b = this.bird(); if (S.ph !== "hide" || S.wait || me.role === "golub" || t < (me.cd.boo || 0) - .2 || p.fall > 0 || p.mob > 0 || p.launch) return;
    for (const k in S.players) S.players[k].cd.boo = Math.max(S.players[k].cd.boo || 0, r1(t + (k === id ? BOO.cd : BOO.all))); me.boo = (me.boo || 0) + 1; if (S.hat?.id === id) { me.nasao = (me.nasao || 0) + 1; this.emit({ k: "boo", id, x: r1(p.x), y: r1(p.y), z: r1(p.z), t: r1(t + BOO.w), n: 0, m: 0, in: 0, hd: 1 }); return this.chase("head", id); } const N = S.boo = { x: r1(p.x), y: r1(p.y), z: r1(p.z), t: r1(t + BOO.w), r: BOO.r, o: id }, L = []; for (let i = 0; i < COMMON_N; i++) if (commonAt(i, t, S.away, O) === 0 && inBoo(N, O)) L.push(i); const n = L.length, old = S.sus && t < S.sus.u ? S.sus.L : null; if (old) S.sus = { ...S.sus, u: r1(t + 1.7) };
    const f = { x: b.x, y: b.y - BR, z: b.z }, inn = b.act && b.perched === 1 && inBoo(N, f); this.bw = inn ? { u: t + BOO.win + hyp(b, p) * BOO.v + (this.br[this.pid] ? 0 : .15), id } : null; const far = hyp(b, p); this.ring = { t: t + (inn ? BOO.win + far * BOO.v + .15 : .75), id, in: inn ? 1 : 0, L, old, x: N.x, y: N.y, z: N.z, w: inn ? 0 : far < BOO.r ? 3 : far < RND.warm ? 2 : 1 }; this.emit({ k: "boo", id, x: N.x, y: N.y, z: N.z, t: N.t, n, m: 0, in: inn ? 1 : 0 });
  }
  // što je BOO! otkrio: ili nije među njima, ili je jedan od ovih. Dok nad njima stoje upitnici, svaki novi BOO! ih prorijedi
  clue(b) {
    const S = this.S, t = S.t, N = this.ring, o = N.old, L = N.in ? o ? N.L.filter(i => o.includes(i)) : N.L : o ? o.filter(i => !N.L.includes(i)) : null; this.ring = null; if (N.w) this.hc.push({ x: N.x, z: N.z, t, w: N.w }); const at = { w: N.w, x: N.x, y: N.y, z: N.z }; if (S.hat) { S.sus = null; this.emit({ k: "krug", id: N.id, in: 0, sus: null, o: 0, ...at, w: N.w || 3 }); return; } if (L && !L.length) { this.bw = { id: N.id }; return this.busted(b, 1); }
    S.sus = L ? { t: r1(t), u: r1(t + RND.ring), L } : null; const P = S.players[N.id]; if (N.in && P) P.trag = (P.trag || 0) + 1; this.emit({ k: "krug", id: N.id, in: N.in, sus: S.sus, o: o ? 1 : 0, ...at });
  }
  // slaže li se mjesto q sa svime što su BOO!-i dosad rekli (golub se u međuvremenu smio i pomaknuti)
  fits(q) { const t = this.S.t; for (const c of this.hc) { const a = t - c.t; if (a > 7) continue; const d = hyp(q, c), s = .8 + a * 1.4; if (c.w === 1 ? d < RND.warm - s : d > (c.w === 3 ? BOO.r : RND.warm) + s || c.w === 2 && d < BOO.r - s) return false; } return true; }
  // nije poskočio na vrijeme: nad njim stoji crveni uskličnik
  busted(b, one = 0) { const S = this.S, t = S.t, id = this.bw.id; this.bw = this.ring = null; if (S.ph !== "hide") return; S.sus = null; S.red = { t: r1(t), u: r1(t + RND.red) }; const P = S.players[id]; if (P && P.role !== "golub") P.nasao = (P.nasao || 0) + 1; this.emit({ k: "odao", id, one, x: r1(b.x), y: r1(b.y), z: r1(b.z), s: RND.red }); }
  // pogođen je običan golub: odleti, a jato napadne strijelca; dvaput u istoj rundi ga i odnese
  wrongBird(id, i) {
    const S = this.S, t = S.t, o = {}; if (S.ph !== "hide" || !(i >= 0 && i < COMMON_N) || commonAt(i, t, S.away, o) === 2) return; S.away[i] = { a: t, b: t + 90, k: 1 }; S.players[id].krivo++; this.fo(S.players[id].pl).k++; this.emit({ k: "krivi", id, x: r1(o.x), y: r1(o.y + .3), z: r1(o.z) }); this.scatter(o.x, o.z, 1.7, 0, 1);
    if (t < (this.pun[id] || 0)) return; this.pun[id] = t + 5; const n = this.wr[id] = (this.wr[id] || 0) + 1; if (n % 2) return this.mobOn(id);
    later(this, .35, () => { const h = this.P[id]; if (S.end || S.ph !== "hide" || !h || h.launch || h.ride) return; const c = arenas(S.q)[S.ar], C = [r1(c.x), r1(floorAt(h.x, h.z, h.y + .3)), r1(c.z), SWAP.r + 1]; if (this.br[id]) { h.ride = rideOf(C); h.mob = RIDE.s; h.fall = 0; } this.emit({ k: "nosi", id, x: h.x, y: h.y, z: h.z, s: RIDE.s, c: C }); });
  }

  // jato ga je ispustilo: tko je ispod njega padne, a skriveni golub je otkriven
  dropOn(id, x, y, z) {
    const S = this.S, t = S.t, b = this.bird(), P = S.players[id]; if (!P || P.role === "golub" || S.end || S.wait || S.ph !== "hide" && S.ph !== "race") return; let n = 0, hd = 0;
    for (const o of this.hunters()) { const h = this.P[o]; if (o === id || h.ride || h.launch || Math.hypot(h.x - x, h.z - z) > RIDE.r || Math.abs(h.y - y) > 2.2) continue; const dx = h.x - x, dz = h.z - z, l = Math.hypot(dx, dz) || 1; if (S.hat?.id === o) hd = 1; if (this.trip(o, "skok", 1, 1, dx / l * 4, 4, dz / l * 4, id, true)) { this.fell[o] = t + 1 + BONK.imm; P.bonk = (P.bonk || 0) + 1; n++; } }
    this.emit({ k: "tres", id, x: r1(x), y: r1(y), z: r1(z), n }); if (S.ph === "hide" && b.act && (hd || b.perched === 1 && Math.hypot(b.x - x, b.z - z) < RIDE.r)) { this.jmp = 1; this.steal(id, "skok"); this.jmp = 0; }
  }

  // ---------------- 3. potjera ----------------
  // jato odleti na idući trg, gdje čeka teta Ruža, a golub ostane sam. how: burp (pojeo je sve), time (isteklo vrijeme), hit (pogođen u jatu)
  leave6(b) {
    const S = this.S, t = S.t, U = this.used.slice(-3), all = (d0, d1) => W.QUARTERS.flatMap((_, q) => arenas(q).map((c, a) => ({ q, a, D: Math.hypot(c.x - b.x, c.z - b.z) }))).filter(k => k.D > d0 && k.D < d1); let L = next4(S.q, S.ar); if (!L.length) L = all(34, 90); if (!L.length) L = all(20, 400).sort((x, y) => x.D - y.D).slice(0, 3);
    const G = L.map(k => { const c = arenas(k.q)[k.a]; return { ...k, l: rlen(route(b.x, b.z, c.x, c.z)), old: U.includes(k.q + "." + k.a) }; }), ok = G.filter(k => !k.old && k.l >= RACE.d[0] + 6 && k.l < RACE.d[1] + 8), N = ok.length ? ok[this.R() * ok.length | 0] : G.sort((x, y) => Math.abs(x.l - 65) + x.old * 30 - Math.abs(y.l - 65) - y.old * 30)[0];
    b.low = 0; this.ring = null; S.q0 = S.q; S.ar0 = S.ar; S.q = N.q; S.ar = N.a; S.qt = r1(t); S.away = {}; S.fan = []; S.boo = S.sus = S.circ = S.red = null; this.bw = null; this.camp = {}; this.used.push(N.q + "." + N.a); setQ(S); for (const id in this.P) if (this.br[id] && !this.P[id].ride) this.P[id].mob = 0; this.kr = clamp(this.k * (.5 + this.R()), 0, 1.25); /* neka potjera je lakša, neka teža */
    const r = this.roseAt(arenas(N.q)[N.a]), P = route(b.x, b.z, r.x, r.z), l = rlen(P), T = r1(l / RACE.v[1] * RACE.time[0] + RACE.time[1]); S.ph = "race"; S.roundT = 0; S.fin = { c: 1, x: r.x, y: r.y, z: r.z, t: r1(t), u: r1(t + T), h: 0, n: 0, g: 0, P: P.map(q => [r1(q[0]), r1(q[1])]) }; S.pe = S.fin.u; S.reveal = t + .3; if (S.tw === "div") S.ev = ["div"];
    return { q: S.q, q0: S.q0, qt: S.qt, ar: S.ar, ar0: S.ar0, F: S.fin };
  }
  fly(b, k = 1) { const F = this.S.fin; if (!this.br[this.pid]) return; flush(b); b.yaw = Math.atan2(-(F.P[1][0] - b.x), -(F.P[1][1] - b.z)); b.en = 100; b.cs = 0; if (k) b.turbo = .5; }
  chase(how, by) { const S = this.S, t = S.t, b = this.bird(), q = S.hat; if (S.ph !== "hide") return; if (how !== "mp") this.tale(how, by); S.hat = null; const go = this.leave6(b); if (S.tw === "div") S.hp += 2; S.safe = r1(t + RND.air[0]); S.slow = { k: RND.slow[0], u: r1(t + RND.slow[1]) }; this.fly(b, 0); this.emit({ k: "utrka", how, by, id: this.pid, x: r1(b.x), y: r1(b.y), z: r1(b.z), ...go, s: r1(S.fin.u - t), sf: S.safe, hp: S.hp, nk: S.nk, slow: S.slow, hd: q?.id, hs: q ? r1(t - q.t) : 0, jp: this.jmp || 0 }); }
  race6(b) {
    const S = this.S, F = S.fin, t = S.t; S.reveal = t + .3;
    raceCoins(F).forEach(([x, y, z], i) => { if (F.g & 1 << i || Math.hypot(b.x - x, b.z - z) > 2.4 || b.perched) return; F.g |= 1 << i; b.cs = Math.min(1, (b.cs || 0) + RND.coin); S.players[this.pid].coins++; this.emit({ k: "novcic", id: this.pid, i, g: F.g, x: r1(x), y, z: r1(z) }); });
    if (Math.hypot(b.x - F.x, b.z - F.z) < RACE.r && b.y < F.y + 4.5) return this.deliver(); if (t > F.u) this.result("kasno");
  }
  // svaki pogodak skine sloj; zadnji ukrade tijelo
  steal(by, how) {
    const S = this.S, t = S.t, P = S.players[by], b = this.bird(); if (S.hot && S.ph === "race") return this.shove(by); if (S.ph === "res" && P && !S.end && by !== this.pid) { if (t > (this.bkT || 0)) { this.bkT = t + .16; this.emit({ k: "bok", id: by, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); } return false; } if (S.end || S.wait || !P || by === this.pid || t < S.safe || S.ph !== "hide" && S.ph !== "race") return false; P.hits++; S.lh = P.pl; this.rh[P.pl] = (this.rh[P.pl] || 0) + 1;
    if (S.ph === "hide" ? !S.les || S.eat > 0 : S.hp > 1) { /* pogodak u jatu samo ga otkrije, tijelo se uzima u letu; u lekciji odmah */ if (S.ph === "race") S.hp--; S.nk = S.hp === 1 ? 1 : 0; P.perje = (P.perje || 0) + 1; if (S.ph === "race") S.safe = r1(t + RACE.gap); if (this.br[this.pid]) b.turbo = Math.max(b.turbo || 0, .5); this.emit({ k: "perje", id: by, hp: S.hp, nk: S.nk, x: r1(b.x), y: r1(b.y), z: r1(b.z), s: RACE.gap }); if (S.ph === "hide") this.chase("hit", by); return true; }
    const at = { x: r1(b.x), y: r1(b.y), z: r1(b.z) }, e = this.take(by, 1); P.ukrao = (P.ukrao || 0) + 1; S.hp = RND.body; S.nk = 0; let go = null, ran = 0; if (S.ph === "hide") go = this.leave6(b); else { const x = S.fin.x, z = S.fin.z; this.handover(b); ran = S.fin.x !== x || S.fin.z !== z ? 1 : 0; S.pe = S.fin.u; }
    S.safe = r1(t + RND.air[1]); S.slow = { k: RND.slow[0], u: r1(t + RND.slow[1] * 1.25) }; this.fly(b); this.emit({ k: "zamjena", how: "pogodak", ...e, ...at, go, ran, F: S.fin, hp: S.hp, sf: S.safe, slow: S.slow }); return true;
  }
  // teta Ruža pobjegne od svake krađe u blizini; ako u ulici nema mjesta za nju, ode na neki od susjednih trgova
  handover(b) {
    const S = this.S, t = S.t, n = S.fin.n; if (n >= RACE.max) S.fin = { ...S.fin, n: 0 }; const n0 = S.fin.n; super.handover(b); const F = S.fin, l = rlen(F.P); if (F.n > n0 || l >= RACE.near) return; let best = null;
    W.QUARTERS.forEach((_, q) => arenas(q).forEach((c, a) => { const D = Math.hypot(c.x - b.x, c.z - b.z); if (D < 20 || D > 95) return; const r = this.roseAt(c), P = route(b.x, b.z, r.x, r.z), L = rlen(P), v = Math.abs(L - 42) + (P.ok ? 0 : 60); if (L >= RACE.near && (!best || v < best.v)) best = { v, r, P, L }; }));
    if (best) { const { r, P, L } = best; Object.assign(F, { fx: F.x, fz: F.z, x: r.x, y: r.y, z: r.z, rt: r1(t + 1.7), n: F.n + 1, P: P.map(q => [r1(q[0]), r1(q[1])]), g: 0 }); F.u = r1(Math.max(F.u, t + SWAP.air + L / RACE.v[1] * 1.35 + 2)); }
  }
  // igrač B iz sjedala id preuzme goluba, a A ispadne iz njega kao svoj lovac
  take(id, hit) {
    const S = this.S, t = S.t, g = this.pid, A = S.players[g], B = S.players[id], b = this.bird(), h = this.P[id], ox = r1(h.x), oy = r1(h.y), oz = r1(h.z), an = B.name, bn = A.name; S.players[g] = B; S.players[id] = A; B.role = "golub"; A.role = A.my; A.cd = {}; B.cd = {}; S.sw++; S.done = B.pis; B.lr = S.round; b.stun = 0; b.cs = 0; const rv = hit === 1 && A.rob?.[B.pl] ? 1 : 0; if (hit === 1) { B.rob ??= {}; B.rob[A.pl] = (B.rob[A.pl] || 0) + 1; }
    for (const q of [g, id]) if (S.players[q].bot) this.br[q] = bot0(); else delete this.br[q]; this.fell[id] = t + SWAP.dizzy + 1; this.pun[id] = 0; this.mc[id] = null; this.cc = t + 2;
    if (hit) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), f = [1, .5, 0].find(k => !hitBox(b.x + s * k, Math.max(.05, b.y - .4), b.z + c * k)) ?? 0; Object.assign(h, { x: r1(b.x + s * f), y: r1(Math.max(floorAt(b.x, b.z, b.y) + .02, b.y - .4)), z: r1(b.z + c * f), yaw: b.yaw, pitch: 0, vx: s * 2, vz: c * 2, vy: 4, ground: false, launch: null, ride: null, soft: 0, drop: 0, mob: 0, up: 0, rush: 0, stun: 0, fall: hit > 1 ? HOT.dz : SWAP.dizzy, fk: 2, aim: 0 }); }
    return { a: g, b: id, an, bn, hk: B.my, rv, rn: B.rob?.[A.pl] || 0, n: S.sw, ox, oy, oz, hx: h.x, hy: h.y, hz: h.z, hw: r1(h.yaw) };
  }

  // ---------------- golub bomba ----------------
  // jato odleti, a golub ostane na trgu i otkucava. Koga dotakne, u toga prijeđe; kad pukne, pismo dobije onaj tko ju je zadnji predao
  hot0() {
    const S = this.S, t = S.t, b = this.bird(), c = arenas(S.q)[S.ar], { F, ...go } = this.leave6(b); S.fin = null; S.hat = null; S.hp = 1; S.nk = 0; S.safe = 0; S.pe = r1(t + HOT.max + 9); S.circ = { x: c.x, y: c.y, z: c.z, r: HOT.R, u: 1e9, al: 1 }; this.kbT = 0; b.kb = null;
    S.hot = { u: r1(t + lerp(HOT.t[0], HOT.t[1], this.R())), t0: r1(t), go: r1(t + HOT.st), by: "", iu: 0, n: 0 }; if (this.br[this.pid]) { flush(b); b.en = 100; } this.emit({ k: "vruce", id: this.pid, x: r1(b.x), y: r1(b.y), z: r1(b.z), ...go, hot: S.hot, circ: S.circ, pe: S.pe });
  }
  hot6(b) {
    const S = this.S, t = S.t, Q = S.hot; S.reveal = t + .3; if (t >= Q.u) return this.boom(); if (t < Q.go) return;
    for (const id of this.hunters()) { const h = this.P[id]; if (h.launch || S.players[id].pl === Q.by && t < Q.iu || Math.hypot(h.x - b.x, h.z - b.z) > HOT.r || Math.abs(h.y + .9 - b.y) > 1.8) continue; return this.pass(id); }
  }
  // tko ju preda, ispadne iz goluba i ima trenutak za bijeg
  pass(id) {
    const S = this.S, t = S.t, Q = S.hot, b = this.bird(), A = S.players[this.pid], at = { x: r1(b.x), y: r1(b.y), z: r1(b.z) }, e = this.take(id, 2); A.uvalio = (A.uvalio || 0) + 1; this.kbT = t + HOT.go; b.kb = null; b.turbo = 0;
    S.hot = { ...Q, n: Q.n + 1, p: 0, by: A.pl, iu: r1(t + HOT.imm), go: r1(t + HOT.go), u: r1(Math.min(Q.t0 + HOT.max, Math.max(Q.u, t + HOT.add))) }; this.emit({ k: "zamjena", how: "bomba", ...e, ...at, hot: S.hot });
  }
  // hitac ju samo odgurne
  shove(by) { const S = this.S, t = S.t, b = this.bird(), h = this.P[by]; if (!h || by === this.pid || t < (this.kbT || 0)) return false; this.kbT = t + HOT.kg; const x = b.x - h.x, z = b.z - h.z, l = Math.hypot(x, z) || 1, v = HOT.kb[0] * Math.max(.3, 1 - .35 * (S.hot.p || 0)); S.hot.p = (S.hot.p || 0) + 1; if (this.br[this.pid]) b.kb = { x: x / l * v, z: z / l * v, t: HOT.kb[1] }; S.players[by].hits++; this.emit({ k: "odbij", id: by, x: r1(b.x), y: r1(b.y), z: r1(b.z), vx: r1(x / l * v), vz: r1(z / l * v) }); return true; }
  boom() {
    const S = this.S, t = S.t, Q = S.hot, b = this.bird(), P = S.players[this.pid], w = Object.values(S.players).find(p => p.pl === Q.by && p !== P), at = { x: r1(b.x), y: r1(b.y), z: r1(b.z) }; P.puk = (P.puk || 0) + 1; if (w) w.pis = Math.min(S.need, w.pis + 1); S.hot = S.circ = null; S.nk = 2;
    this.emit({ k: "bum", hot: 1, id: this.pid, ...at, w: w ? w.pl : "", n: w ? w.pis : 0 }); for (const o of this.hunters()) { const h = this.P[o], x = h.x - b.x, z = h.z - b.z, l = Math.hypot(x, z) || 1; if (l < HOT.w && !h.launch && !(h.mob > 0)) this.trip(o, "prasak", 1.1, 1, x / l * 5, 5.5, z / l * 5, null, true); } this.result("bum", w ? w.pl : "");
  }
  // bježi od bombe: od svih strana uzme onu koja ga vodi najdalje od nje, a da ne zapne i ostane u krugu
  flee(p, B, b) {
    const S = this.S, c = S.circ, R = Math.random; B.rp = S.t + .26 + R() * .24; let top = -1e9, g = null; const bx = b.x + (b.vx || 0) * .35, bz = b.z + (b.vz || 0) * .35, l = 5.5;
    for (let i = 0; i < 16; i++) { const a = i * .3927 + R() * .3, s = Math.sin(a), k = Math.cos(a), x = p.x + s * l, z = p.z + k * l; if (Math.hypot(x - c.x, z - c.z) > c.r - 1 || hitBox(x, p.y + .3, z) || wetAt(x, z) || W.ray(p.x, p.y + .9, p.z, s, 0, k, l) < l - .2) continue; const m = Math.min(Math.hypot(x - bx, z - bz), Math.hypot(p.x + s * 2 - bx, p.z + k * 2 - bz) + 2.5), v = Math.min(m, 13) + R() * lerp(4, 1.2, this.k) + (B.fa !== undefined ? Math.cos(a - B.fa) * 1.2 : 0); if (v > top) { top = v; g = [x, z, a]; } }
    B.path = g ? [g] : []; B.fa = g?.[2];
  }
  // golub bomba kojim upravlja računalo: juri najbližega tko ju nije upravo predao
  hotBird(p, dt, B, I) {
    const S = this.S, t = S.t, Q = S.hot, R = Math.random, k = this.k; if (p.perched) flush(p);
    if (!(t < B.hu) || !this.P[B.hq] || S.players[B.hq]?.role === "golub") { B.hu = t + lerp(1.7, .8, Math.min(1, k)); const L = this.hunters().filter(id => !(S.players[id].pl === Q.by && t < Q.iu)).map(id => [hyp(this.P[id], p) + R() * 5 + (this.P[id].launch ? 30 : 0), id]).sort((a, b) => a[0] - b[0]); B.hq = L[0]?.[1]; B.hw = (R() - .5) * lerp(.9, .25, k); }
    const h = this.P[B.hq]; if (h) { const d = hyp(h, p), m = Math.min(.5, d / 16) * Math.min(1, k + .2); let x = h.x + (h.vx || 0) * m, z = h.z + (h.vz || 0) * m; if ((B.wl = (B.wl || 0) - dt) < 0) { B.wl = .3; const D = Math.hypot(x - p.x, z - p.z) || 1; B.via = W.ray(p.x, p.y, p.z, (x - p.x) / D, 0, (z - p.z) / D, D) < D - 1 ? findPath(p.x, p.z, h.x, h.z) : null; } if (B.via?.length) { while (B.via.length > 1 && Math.hypot(B.via[0][0] - p.x, B.via[0][1] - p.z) < 2) B.via.shift(); [x, z] = B.via[0]; }
      const slow = t < Q.go ? 1 : 0; I.yaw = Math.atan2(-(x - p.x), -(z - p.z)) + Math.sin(t * 2.6) * lerp(.4, .1, k) + (B.hw || 0) * (d > 5 ? 1 : .3); I.pitch = clamp(((d < 7 ? h.y : Math.max(0, birdFloor(p))) + 1.35 - p.y) * .45, -.5, .5); I.fwd = !slow; I.brake = !!slow; if (!slow && d < 9 && d > 2.5 && t > (B.da ??= t + .8)) { B.da = t + RND.dash[1] + R() * lerp(2.5, .6, k); p.turbo = .4; this.emit({ k: "nalet", id: this.pid, x: r1(p.x), y: r1(p.y), z: r1(p.z) }); } }
    p.cs = 0; p.hk = hotV(S) * lerp(.88, 1, Math.min(1, k)); p.en = 100; stepBird(p, I, dt, S.ev); knock(p, dt); ringIn(p, S.circ);
  }

  // ---------------- 4. rezultat ----------------
  deliver() { const S = this.S, me = S.players[this.pid], tm = S.mode === "vrijeme", F = S.fin; me.pis = Math.min(S.need, me.pis + (S.tw === "dupli" ? 2 : 1)); S.done = me.pis; if (tm) me.vr = Math.min(S.goal, me.vr + TIME.rose); this.emit({ k: "dostava", id: this.pid, n: me.pis, v: r1(me.vr || 0), x: F.x, y: F.y, z: F.z }); if (tm ? me.vr >= S.goal : me.pis >= S.need) return this.finish("golub", this.pid); this.result("dostava"); }
  // tko je sljedeći: svi se skrivaju jednako često, a među onima koji su na redu ide onaj s najviše pogodaka u ovoj rundi
  pick() {
    const S = this.S, P = S.players, L = this.hunters().map(id => P[id]), h = p => this.rh[p.pl] || 0, m = Math.min(...L.map(p => p.hid || 0)), me = P[this.pid]; /* ukrao je tijelo i dostavio, a jedini se još nije skrivao: sad je njegov red */ if ((me.hid || 0) < m) return { pl: me.pl, why: me.hid ? "wait" : "first" }; const C = L.filter(p => (p.hid || 0) === m).sort((a, b) => h(b) - h(a) || (a.vr || 0) - (b.vr || 0) || a.pis - b.pis || this.R() - .5), q = C[0];
    return { pl: q.pl, why: h(q) && C.length > 1 && h(q) > h(C[1]) ? "hit" : m ? "wait" : "first" };
  }
  result(how, w) {
    const S = this.S, t = S.t, b = this.bird(), F = S.fin || { x: r1(b.x), y: r1(Math.max(0, floorAt(b.x, b.z, b.y))), z: r1(b.z) }, pa = this.opt.party, ok = how === "dostava", lap = ok ? 1 : 0, T = this.resT ?? (pa ? RND.pick[(this.opt.exp || 0) > 3 ? 1 : 0] : RND.lap[lap ? 0 : 1]), nx = this.pick(), a = Math.atan2(b.x - F.x, b.z - F.z); S.ph = "res"; S.wait = 0; S.pe = r1(t + T); S.slow = null; S.safe = 1e9; if (S.tw === "div" && !lap) S.ev = []; S.res = { how, id: S.players[this.pid].pl, nx: nx.pl, why: nx.why, sp: !pa && this.sur(S.round + 1) ? 1 : 0, f: this.facts(), lap, w }; /* Party: tko je zadnji, bira iznenađenje za iduću rundu */ if (pa) { const L = Object.values(S.players).sort((x, y) => x.pis - y.pis || (x.bot ? 1 : 0) - (y.bot ? 1 : 0) || (x.vr || 0) - (y.vr || 0) || this.R() - .5); S.res.tw = this.draw3(3); S.res.ch = L[0].pl; S.res.t0 = r1(t + 2.8); this.pkT = t + 1.2 + this.R() * 1.2; }
    if (!lap) { if (ok) Object.assign(b, { x: F.x + Math.sin(a) * 1.5, z: F.z + Math.cos(a) * 1.5, yaw: a }); b.y = Math.max(0, birdFloor({ x: b.x, y: b.y, z: b.z })) + BR; Object.assign(b, { perched: 1, act: 0, sp: 0, vx: 0, vy: 0, vz: 0, turbo: 0, lift: 0, pitch: 0, bank: 0 }); }
    this.emit({ k: "rezultat", ...S.res, s: T, b: lap ? null : [r1(b.x), r1(b.y), r1(b.z), r1(b.yaw)], x: F.x, y: F.y, z: F.z });
  }
  // igrač pl je odabrao: karta se zadrži još trenutak da svi vide što ih čeka
  choose(i) { const S = this.S, t = S.t, r = S.res; if (S.ph !== "res" || !r?.tw?.[i] || r.pk !== undefined) return; S.res = { ...r, pk: i }; S.pe = r1(Math.max(r.t0 ?? 0, Math.min(S.pe, t + RND.pick[2]))); if (S.wait) S.wait = S.pe - t; this.emit({ k: "bira", pl: r.ch, i, s: r1(S.pe - t) }); }
  turn() { const S = this.S, id = this.seat(S.res.nx); let sw = null; if (id !== this.pid) sw = this.take(id, 0); this.begin(sw); }

  // ---------------- korak ----------------
  update(dt) {
    const S = this.S; if (S.end) { S.t += dt; return; } setQ(S); S.t += dt; S.wait = Math.max(0, S.wait - dt); if (!S.wait) S.roundT += dt; const t = S.t, b = this.bird(), me = S.players[this.pid], on = !S.wait && (S.ph === "hide" || S.ph === "race"); b.hv = S.fin?.c ? 1 : 0;
    for (const id in this.br) if (id === this.pid) this.birdBot(b, dt); else { const h = this.P[id]; if (h.ride) this.rideBot(id, dt); else if (S.ph === "race" && !S.wait) this.chaseBot(id, dt); else if (S.ph === "res" && !S.wait) this.lapBot(id, dt); else this.seekBot(id, dt); if (h.drop) { h.drop = 0; this.dropOn(id, h.x, h.y, h.z); } }
    if (S.slow && t > S.slow.u) S.slow = null; if (S.red && t > S.red.u) S.red = null;
    if (on) { me.gt += dt; if (S.mode === "vrijeme") { if ((S.ph === "race" || S.mp || t < S.fd) && this.score(me, dt)) return; } else me.vr = me.gt; }
    if (S.ph === "card") { if (!S.wait) this.open6(); } else if (S.ph === "hide") this.hide(b, dt); else if (S.ph === "race") { if (S.hot) this.hot6(b); else { this.race6(b); if (S.ph === "race" && !S.end) { this.trips(); this.handbag(dt); } } } else if (S.ph === "res") { if (S.res.tw && S.res.pk === undefined && t > this.pkT) { const q = S.players[this.seat(S.res.ch)]; if (!q || q.bot) { const i = S.res.tw.indexOf("krumpir"); this.choose(i >= 0 && this.R() < .55 ? i : this.R() * 3 | 0); } } if (t >= S.pe) return this.turn(); }
    if (S.end) return; this.poopStep(dt); for (const i in S.away) if (t > S.away[i].b) delete S.away[i];
  }
  act(id, a) {
    const S = this.S, t = S.t; if (!S.players[id] || S.end || /^(alat|kupi|podvala|skill)$/.test(a.a)) return; if (a.a === "tres") { if (Number.isFinite(a.x + a.y + a.z) && Math.hypot(a.x - this.P[id].x, a.z - this.P[id].z) < 5) this.dropOn(id, a.x, a.y, a.z); return; } if (a.a === "izmet") { if (S.hot || S.ph !== "race" && !(S.ph === "res" && S.res?.lap)) return; super.act(id, a); if (S.ph === "res" && this.pt > t + .9) this.pt = t + .3; return; } if (a.a === "nalet") { if (id === this.pid && S.ph === "race" && t > (this.dsh || 0)) { const b = this.bird(); this.dsh = t + RND.dash[1] - .4; this.emit({ k: "nalet", id, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); } return; }
    if (a.a === "bira") { if (S.players[id].pl === S.res?.ch) this.choose(a.i); return; }
    if (a.a === "glava") { if (id === this.pid && S.ph === "hide") S.hat ? this.off("sam") : this.mount(a.id); return; }
    if (a.a === "mik") { S.players[id].mic = a.on ? 1 : 0; return; } // Loud mode: igra pravim glasom
    // golub koji igra glasom nije uspio šutjeti: COO! iznad njega vide svi
    if (a.a === "coo") { const b = this.bird(); if (id === this.pid && S.ph === "hide" && !S.wait && b.act && b.perched === 1 && t > (this.cooT || 0)) { this.cooT = t + 2; this.coo = (this.coo || 0) + 1; S.players[id].coo = (S.players[id].coo || 0) + 1; this.emit({ k: "stuc", v: 1, id, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); } return; }
    if (a.a === "poskok") { const b = this.bird(); if (id === this.pid && S.ph === "hide" && b.act && b.perched === 1 && t > (this.hopT || 0)) { this.bw = null; this.hopT = t + .55; S.players[id].hop = (S.players[id].hop || 0) + 1; this.emit({ k: "poskok", x: b.x, y: b.y, z: b.z }); } return; }
    super.act(id, a);
  }

  // ---------------- bot lovac u traženju ----------------
  // zna samo ono što vidi i čovjek: gdje je nestala mrvica, tko nije poskočio i tko je deblji od ostalih
  seekBot(id, dt) {
    const S = this.S, p = this.P[id], B = this.br[id], t = S.t, R = Math.random, b = this.bird(), c = arenas(S.q)[S.ar], still = { f: 0, r: 0, yaw: p.yaw }; p.q = 0; p.aim = 0; if (S.ph !== "hide" || S.wait || p.fall > 0 || p.launch || p.mob > 0) { if (p.mob > 0 || p.fall > 0 || p.launch) B.tg = B.wu = B.lk = B.go = null, B.nx = t + .7; stepHunter(p, still, dt, S.ev); return; }
    const cold = this.hc.some(c => t - c.t < 7) && Math.min(1, .55 * lerp(RIV.eye[0], RIV.eye[1], this.k)) > (B.hw ??= R()); const at = q => q.me ? { x: b.x, y: b.y - BR, z: b.z } : commonAt(q.i, t, S.away, O) === 0 ? { x: O.x, y: O.y, z: O.z } : null, near = (x, z, r, f) => { const L = []; for (let i = 0; i < COMMON_N; i++) if (commonAt(i, t, S.away, O) === 0 && Math.hypot(O.x - x, O.z - z) < r) L.push({ i, w: 1 + chub(i) * f }); if (!S.hat && Math.hypot(b.x - x, b.z - z) < r) L.push({ me: 1, w: 1 + S.eat * f }); return L; }, draw = L => { let s = 0; for (const q of L) s += q.w; s *= R(); return L.find(q => (s -= q.w) <= 0) || L.at(-1); }, K = lerp(RIV.eye[0], RIV.eye[1], this.k);
    // golub sjedi nekome na glavi: ostali ga nakon nekog vremena primijete, a onaj tko ga nosi nikad
    if (S.hat) { if (S.hat.id === id) { if (B.tg?.me) B.tg = B.wu = null; } else { if (B.ht !== S.hat.t) { B.ht = S.hat.t; B.hs = t + lerp(TOP.bot[0], TOP.bot[1], Math.min(1, this.k)) * (.7 + R() * .6); } if (t > B.hs && !B.wu && !B.tg?.hd && hyp(p, b) < 30 && seen({ x: p.x, y: p.y + EYE, z: p.z }, b)) B.tg = { me: 1, hd: 1, t0: t, u: t + 5, ok: .75 }; } } else if (B.tg?.hd) B.tg = null;
    if (this.nom && B.nom !== this.nom && t > this.nom.t + .5 + B.rt) { B.nom = this.nom; if (hyp(p, this.nom) < 18 && R() < .8 * K) { const L = near(this.nom.x, this.nom.z, 2.7, .55); if (L.length) B.tg = { ...draw(L), t0: t + .3 + R() * .7, u: t + 4, ok: .8 }; } }
    if (S.tw === "stuc" && this.hicT !== B.hic) { if (B.hic && hyp(p, b) < 14 && R() < .3 * K) B.tg = { me: 1, t0: t + .5 + R() * .6, u: t + 3.4, ok: .8 }; B.hic = this.hicT; }
    if ((this.coo || 0) !== (B.coo ?? this.coo ?? 0) && hyp(p, b) < 26 && R() < .6 * K) B.tg = { me: 1, t0: t + .4 + R() * .6, u: t + 3.4, ok: .9 }; B.coo = this.coo || 0;
    if (S.sus && B.sus !== S.sus.t && t > S.sus.t + B.rt) { B.sus = S.sus.t; const n = S.sus.L.length + 1; if (!B.tg && hyp(p, b) < 22 && R() < (n < 4 ? .9 : n < 7 ? .4 : .16) * K) { const L = S.sus.L.filter(i => commonAt(i, t, S.away, O) === 0).map(i => ({ i, w: 1 + chub(i) * .8 })); L.push({ me: 1, w: 1 + S.eat * .8 }); B.tg = { ...draw(L), t0: t + .3 + R() * .8, u: t + 4, ok: .8 }; } if (R() < .45 * K) B.bo = Math.min(B.bo ?? 1e9, t + .5 + R() * 1.6); }
    if (S.red && B.red !== S.red.t && t > S.red.t + .15 + B.rt) { B.red = S.red.t; if (hyp(p, b) < BOO.r + 7 && R() < .7 * K) B.tg = { me: 1, t0: t, u: t + 3, ok: 1 }; }
    if (!B.tg && !B.lk && t > (B.nx || 0)) { let L = near(p.x, p.z, 11, 0); if (cold) { const M = L.filter(q => this.fits(at(q) || p)); if (M.length) L = M; } if (L.length) { const q = L[R() * L.length | 0], f = q.me ? S.eat : chub(q.i); B.lk = { ...q, u: t + .6 + R() * .8, p: lerp([.02, .14, .34, .5][Math.floor(f)], [.14, .34, .5, .5][Math.floor(f)], f % 1) * K }; } else B.nx = t + .5; }
    if (B.lk && t > B.lk.u) { const q = B.lk; B.lk = null; B.nx = t + .5 + R() * 1.1; if (R() < q.p) B.tg = { i: q.i, me: q.me, t0: t + .2, u: t + 4, ok: .75 }; }
    if (B.tg && t > B.tg.u && !B.wu) B.tg = null; let q = B.tg && at(B.tg); if (B.tg && !q) B.tg = B.wu = null;
    // kamo: u šetnji oko preostalih mrvica, a s metom na oku bliže njoj
    if (!B.go || t > B.gu || Math.hypot(B.go.x - p.x, B.go.z - p.z) < .8) { const L = S.cr.filter(e => !e.e), e = L[R() * L.length | 0] || c; for (let k = 0; k < 12; k++) { const a = R() * 6.283, d = 3.5 + R() * 4.5, x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d; if (Math.hypot(x - c.x, z - c.z) < SWAP.r + 1 && !hitBox(x, .3, z) && (!cold || k > 8 || this.fits({ x, z })) && W.ray(p.x, p.y + .9, p.z, (x - p.x) / Math.hypot(x - p.x, z - p.z), 0, (z - p.z) / Math.hypot(x - p.x, z - p.z), Math.hypot(x - p.x, z - p.z)) >= Math.hypot(x - p.x, z - p.z) - .2) { B.go = { x, z }; break; } } B.go ??= { x: c.x, z: c.z }; B.gu = t + 2.5 + R() * 3.5; B.sp = .45 + R() * .35; }
    const lk = B.lk && at(B.lk), face = q || lk, eye = { x: p.x, y: p.y + EYE, z: p.z }, far = q ? hyp(q, p) : 0, gx = q && far > 9 ? q.x : B.go.x, gz = q && far > 9 ? q.z : B.go.z, mv = Math.atan2(-(gx - p.x), -(gz - p.z)); let yaw = face ? Math.atan2(-(face.x - eye.x), -(face.z - eye.z)) : mv, pitch = face ? Math.atan2(face.y + .35 - eye.y, Math.max(1, hyp(face, eye))) : -.12;
    if (B.wu?.l) { yaw = Math.atan2(-(B.wu.l.x - eye.x), -(B.wu.l.z - eye.z)); pitch = Math.atan2(B.wu.l.y + .35 - eye.y, Math.max(1, hyp(B.wu.l, eye))); } p.yaw = wrap(p.yaw + wrap(yaw - p.yaw) * damp(6, dt)); p.pitch = lerp(p.pitch || 0, pitch, damp(6, dt)); p.q = B.lk ? 1 : 0; p.aim = B.wu ? 1 : 0;
    const f = B.wu || lk && !q ? 0 : q && far <= 9 ? 0 : (B.sp || .6), df = wrap(mv - p.yaw), x0 = p.x, z0 = p.z; stepHunter(p, { yaw: p.yaw, f: f * Math.cos(df), r: -f * Math.sin(df), sprint: false, aim: 0, jump: B.jp > 0 }, dt, S.ev); B.jp = Math.max(0, (B.jp || 0) - dt); if (f && Math.hypot(p.x - x0, p.z - z0) < f * dt) { if ((B.st = (B.st || 0) + dt) > .5) { B.st = 0; B.gu = 0; B.jp = .3; } } else B.st = 0;
    // BOO! kad je među njima
    if (t > (B.bo ??= t + 1.5 + R() * 4) && !B.wu && t > (S.players[id].cd.boo || 0)) { const n = near(p.x, p.z, BOO.r * .75, 0).length; B.bo = t + (n > 3 ? 5.5 + R() * 5 : .8); if (n > 3) this.act(id, { a: "boo" }); }
    // nanišani, pa opali: tko se u međuvremenu makne za metar, izbjegne metak
    if (q && !B.wu && t > B.tg.t0 && far < 15 && Math.abs(wrap(yaw - p.yaw)) < .25 && t > (this.wn || 0) && t > (B.cl || 0)) { const d = lerp(WIND[0], WIND[1], R()); B.wu = { t: t + d, l: null }; this.wn = t + .45; this.emit({ k: "cilja", id, d: r1(d), x: r1(p.x), y: r1(p.y + EYE), z: r1(p.z), f: B.tg.me ? 0 : 1 }); }
    if (B.wu && !B.wu.l && t > B.wu.t - .3 && q) B.wu.l = { ...q }; if (B.wu && t >= B.wu.t) { const l = B.wu.l || q, T = B.tg; B.wu = null; B.tg = null; B.nx = t + 1 + R() * 1.4; B.cl = t + SHOT_GAP[0] * .7; if (!l || !q) return; const X = l.x - eye.x, Y = l.y + .35 - eye.y, Z = l.z - eye.z, D = Math.hypot(X, Y, Z), hit = hyp(l, q) < .75 && R() < T.ok; const j = hit ? 0 : .05 * (R() < .5 ? 1 : -1), d = [X / D + j, Y / D, Z / D - j]; this.emit({ k: "pucanj", id, w: S.players[id].role, o: [r1(eye.x + d[0] * .7), r1(eye.y - .1), r1(eye.z + d[2] * .7)], d }); if (hit) later(this, D / TYPES[S.players[id].role].weapon.speed, () => { if (S.end || S.ph !== "hide") return; T.me ? this.hurt(id, "metak") : this.wrongBird(id, T.i); }); }
  }

  // ---------------- bot lovac u potjeri ----------------
  // trči pred goluba, digne pušku (golub to vidi), nanišani i opali; vještina mu skraćuje pripremu i smanjuje rasap
  chaseBot(id, dt) {
    const S = this.S, p = this.P[id], B = this.br[id], role = S.players[id].role, w = TYPES[role].weapon, b = this.bird(), t = S.t, R = Math.random, k = this.kr ?? this.k, F = S.fin, q = v => lerp(v[0], v[1], k), e = { x: p.x, y: p.y + EYE, z: p.z }, to = (x, z) => Math.atan2(-(x - p.x), -(z - p.z)); p.q = 0; p.aim = 0; p.nv = S.hot ? 1 : 0;
    if (p.fall > 0 || p.mob > 0 || p.launch) { B.wu = null; B.see = 0; stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev); return; }
    const D = Math.hypot(b.x - e.x, b.y - e.y, b.z - e.z); if ((B.dl = (B.dl ?? R() * .1) - dt) < 0) { B.dl = .12; B.vis = D < 70 && W.sees(e, b); } B.see = B.vis ? (B.see || 0) + dt : Math.max(0, (B.see || 0) - dt * 2);
    if (t > (B.rp || 0) && S.hot) this.flee(p, B, b); else if (t > (B.rp || 0)) { B.rp = t + .45 + R() * .35; const dF = hyp(F, b) || 1, m = Math.min(1, clamp(D / 9, 0, 2.2) * q(RIV.lead) * 8 / dF), x = b.x + (F.x - b.x) * m, z = b.z + (F.z - b.z) * m, A = findPath(p.x, p.z, x, z); B.path = A.length ? A : [[x, z]]; }
    while (B.path.length && Math.hypot(B.path[0][0] - p.x, B.path[0][1] - p.z) < 1.5) B.path.shift(); const mv = B.path.length ? to(...B.path[0]) : p.yaw; let f = B.path.length ? 1 : 0;
    // nišan: kamo će golub stići dok metak leti; malo prije hica se zaključa, pa ga nagli zaokret izbjegne
    const tt = D / w.speed, L = q(RIV.lock), g = B.wu?.l || { x: b.x + (b.vx || 0) * (tt + (B.wu ? L : 0)), y: b.y + (b.vy || 0) * tt, z: b.z + (b.vz || 0) * (tt + (B.wu ? L : 0)) }, look = B.wu || B.vis && !S.hot, yaw = look ? to(g.x, g.z) : mv, pitch = look ? Math.atan2(g.y - e.y, Math.hypot(g.x - e.x, g.z - e.z)) : 0;
    p.yaw = wrap(p.yaw + wrap(yaw - p.yaw) * damp(9, dt)); p.pitch = lerp(p.pitch || 0, pitch, damp(9, dt)); if (B.wu) { p.aim = 1; f *= q(RIV.move); }
    if (f && p.y < 1.2 && [1.3, 2.4].some(d => wetAt(p.x - Math.sin(mv) * d, p.z - Math.cos(mv) * d))) { f = 0; B.path = []; B.rp = Math.min(B.rp, t + .3); }
    const df = wrap(mv - p.yaw), x0 = p.x, z0 = p.z; B.jp = Math.max(0, (B.jp || 0) - dt); stepHunter(p, { yaw: p.yaw, f: f * Math.cos(df), r: -f * Math.sin(df) + (B.jp ? B.sd : 0), sprint: !B.wu, aim: p.aim, jump: B.jp > 0 }, dt, S.ev); if (S.hot) ringIn(p, S.circ);
    if (!p.fall && !p.launch && p.y < .6 && (wetAt(p.x + .6, p.z) || wetAt(p.x - .6, p.z)) && !(wetAt(x0 + .6, z0) || wetAt(x0 - .6, z0))) { p.x = x0; p.z = z0; p.vx = p.vz = 0; } if (p.high) { p.high = 0; this.act(id, { a: "pao" }); } if (p.fall || p.mob > 0) return;
    if (f && Math.hypot(p.x - x0, p.z - z0) < 1.2 * dt) { if ((B.st = (B.st || 0) + dt) > .45) { B.st = 0; B.jp = .4; B.sd = R() < .5 ? .8 : -.8; B.rp = 0; } } else B.st = 0;
    if (!B.wu && (!S.hot || D > 7.5 && !(S.players[id].pl === S.hot.by && t < S.hot.iu)) && B.see > q(RIV.see) && D < Math.min(36, w.range * .8) && t > (B.cl || 0) && t > (this.wn || 0) && Math.abs(wrap(yaw - p.yaw)) < .3) { const d = Math.max(lerp(WIND[0], WIND[1], R()) * q(RIV.wind), S.safe - t); B.wu = { t: t + d, l: null }; this.wn = t + q(RIV.turn); this.emit({ k: "cilja", id, d: r1(d), x: r1(p.x), y: r1(p.y + EYE), z: r1(p.z), f: 0 }); }
    if (B.wu && !B.wu.l && t > B.wu.t - L) { const h = L + tt; B.wu.l = { x: b.x + (b.vx || 0) * h, y: b.y + (b.vy || 0) * h, z: b.z + (b.vz || 0) * h }; B.wu.see = W.sees(e, b); }
    if (B.wu && t >= B.wu.t) {
      const l = B.wu.l, see = B.wu.see; B.wu = null; B.cl = t + q(RIV.gap) * (.8 + R() * .4); if (!l || !see) return; const g3 = () => (R() + R() + R() - 1.5) * 1.15, r = Math.hypot(l.x - e.x, l.y - e.y, l.z - e.z), n = (.3 + r * .011) * q(RIV.miss), X = l.x + g3() * n - e.x, Y = l.y + g3() * n - e.y, Z = l.z + g3() * n - e.z, h = Math.hypot(X, Y, Z) || 1, d = [X / h, Y / h, Z / h];
      this.emit({ k: "pucanj", id, w: role, o: [r1(e.x + d[0] * .7), r1(e.y - .1), r1(e.z + d[2] * .7)], d }); const rad = SHOT_R * (S.ev.includes("div") ? 1.8 : 1) + (w.pellets > 1 ? .25 : 0) + (w.fat ? .3 : 0);
      later(this, h / w.speed, () => { if (S.end || S.ph !== "race") return; const c = this.bird(), s = clamp((c.x - e.x) * d[0] + (c.y - e.y) * d[1] + (c.z - e.z) * d[2], 0, w.range); if (Math.hypot(e.x + d[0] * s - c.x, e.y + d[1] * s - c.y, e.z + d[2] * s - c.z) < rad && id !== this.pid) this.hurt(id, "metak"); else c.scare = S.t; });
    }
  }

  // jato nosi računalo: naciljaju nekoga ispod sebe i skoče mu na glavu, ili samo negdje siđu
  rideBot(id, dt) {
    const S = this.S, p = this.P[id], B = this.br[id], R = Math.random, q = p.ride; if (B.rd !== q) { B.rd = q; const L = this.hunters().filter(o => o !== id && !this.P[o].ride && hyp(this.P[o], q) < q.r); B.rt2 = R() < .6 ? L[R() * L.length | 0] : null; B.ra = R() * 6.283; B.rs = q.T * (.4 + R() * .4); }
    const h = B.rt2 && this.P[B.rt2], g = h || { x: q.x + Math.cos(B.ra) * 8, z: q.z + Math.sin(B.ra) * 8 }, d = hyp(g, p), yaw = Math.atan2(-(g.x - p.x), -(g.z - p.z)), el = q.T - q.t; p.yaw = wrap(p.yaw + wrap(yaw - p.yaw) * damp(7, dt)); stepHunter(p, { yaw, f: clamp(d / 3, .16, 1), r: 0, drop: el > 1 && (h ? d < 1.1 : el > B.rs && d < 2) }, dt, S.ev);
  }
  // dok pobjednik leti i bombardira, lovci bježe; ako je golub zakasnio, potrče mu se smijati
  lapBot(id, dt) {
    const S = this.S, p = this.P[id], B = this.br[id], b = this.bird(), t = S.t, R = Math.random; p.q = p.aim = 0; if (p.fall > 0 || p.mob > 0 || p.launch) return stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev);
    if (!(t < B.lu)) { B.lu = t + .45 + R() * .6; B.lg = null; const D = hyp(p, b), run = S.res.lap ? D < 13 : D < 2.5; for (let k = 0; k < 10 && !B.lg; k++) { const a = (run ? Math.atan2(p.x - b.x, p.z - b.z) : Math.atan2(b.x - p.x, b.z - p.z)) + (R() - .5) * (1.2 + k * .5), l = 4 + R() * 3, x = p.x + Math.sin(a) * l, z = p.z + Math.cos(a) * l; if (hitBox(x, p.y + .3, z) || wetAt(x, z) || W.ray(p.x, p.y + .9, p.z, Math.sin(a), 0, Math.cos(a), l) < l - .2) continue; B.lg = { x, z, s: run }; } }
    const g = B.lg, d = g ? hyp(g, p) : 0, yaw = g ? Math.atan2(-(g.x - p.x), -(g.z - p.z)) : p.yaw; p.yaw = wrap(p.yaw + wrap(yaw - p.yaw) * damp(9, dt)); p.pitch = 0; stepHunter(p, { yaw: p.yaw, f: d > .6 ? 1 : 0, r: 0, sprint: !!g?.s, aim: 0, jump: R() < dt * .7 }, dt, S.ev);
  }
  // pobjednički let: iznad najbližeg lovca pa na idućeg, i gađa ih
  lapBird(p, dt, B, I) {
    const S = this.S, t = S.t, R = Math.random; if (p.perched) flush(p); if (!B.lt || t > B.lu || !this.P[B.lt]) { const L = this.hunters().map(id => [hyp(this.P[id], p) - (S.players[id].bot ? 0 : 4) + R() * 5, id]).sort((a, b) => a[0] - b[0]); B.lt = L[0]?.[1]; B.lu = t + 1.3; } const h = this.P[B.lt], d = h ? hyp(h, p) : 99, g = h && d < 30 ? h : S.fin;
    I.yaw = Math.atan2(-(g.x + (g.vx || 0) * .4 - p.x), -(g.z + (g.vz || 0) * .4 - p.z)); I.pitch = clamp((5 - p.y) * .3, -.5, .5); I.fwd = true; if (d < 4.5 && t > (B.lp || 0)) { B.lp = t + .4 + R() * .3; this.act(this.pid, { a: "izmet", x: p.x, y: p.y - .45, z: p.z, vx: p.vx * .5, vy: -3, vz: p.vz * .5 }); } p.en = 100; p.hk = 1; stepBird(p, I, dt, S.ev);
  }

  // ---------------- bot golub ----------------
  birdBot(p, dt) {
    const S = this.S, B = this.br[this.pid], t = S.t, R = Math.random, I = B.in ??= { yaw: p.yaw, pitch: 0 }; Object.assign(I, { up: false, boost: false, fwd: false, brake: false }); if (S.ph === "race" && !S.wait) return S.hot ? this.hotBird(p, dt, B, I) : this.raceBot6(p, dt, B, I); if (S.ph === "res") { if (S.res?.lap) this.lapBird(p, dt, B, I); else { p.ws = RND.walk; stepBird(p, { ...I, yaw: p.yaw + Math.sin(t * 2) * dt * 2, fwd: t % 1.6 > .7 }, dt, S.ev); } return; }
    // golub na glavi: računalo skoči onome tko mu priđe (najradije igraču i odmah nakon njegova BOO!), pokupi srce ili dva i siđe
    if (S.ph === "hide" && !S.wait) {
      if (S.hat) { if (B.hq !== S.hat.t) { B.hq = S.hat.t; B.hu = S.hat.t + TOP.eat * (1 + (R() < .65 ? 1 : 0) + (R() < .4 ? 1 : 0)) + .25 + R() * .5; } if (t > B.hu && !this.full) this.act(this.pid, { a: "glava" }); return; }
      if (t > this.hatT && ((this.opt.exp || 0) > 0 || S.round > 2)) for (const id of this.hunters()) { const h = this.P[id], hum = !S.players[id].bot, d = hyp(h, p); if (d < 7 && hum && B.wh === undefined) B.wh = R() < .5 ? 1 : 0; if (d > TOP.r - .4 || t < (B.ht?.[id] || 0)) continue; (B.ht ??= {})[id] = t + 1.1; const cd = (S.players[id].cd?.boo || 0) - t; if (R() < (hum ? .55 : .2) * (cd > 1.6 ? 1.3 : .6)) { this.mount(id); if (S.hat) return; } }
    }
    if (this.bw && B.bw !== this.bw) { B.bw = this.bw; if (R() < lerp(RIV.hop[0], RIV.hop[1], this.k)) { const q = this.bw; later(this, .25 + R() * .4, () => { if (this.bw === q) this.act(this.pid, { a: "poskok" }); }); } }
    if (S.ph === "hide" && !S.wait || S.ph === "card" && S.pe - t < 1.6) { const L = S.cr.map((q, i) => ({ q, i, d: hyp(q, p) })).filter(e => !e.q.e), f = S.fan.find(f => t > f.t && t < f.t + 1.2 && f !== B.f && L.some(e => e.i === f.c && e.d < 12));
      if (f) { B.f = f; if (R() < .85) { B.c = f.c; B.go = t + .2 + R() * .5; } } if (B.c === undefined || S.cr[B.c].e) { B.c = L.sort((a, b) => a.d + R() * 5 - b.d - R() * 5)[0]?.i; B.go = t + 1 + R() * 2.2; }
      const q = S.cr[B.c]; if (q && (t > B.go || S.hg && S.hg - t < 4)) { const d = hyp(q, p), g = S.fan.find(f => f.c === B.c && t < f.u), hot = this.hunters().some(id => hyp(this.P[id], q) < 2.6), slow = !g && hot && S.pe - t > 8 && S.hg - t > 3.5; I.yaw = Math.atan2(-(q.x - p.x), -(q.z - p.z)); p.ws = g ? RUN : RND.walk; I.fwd = d > .25 && !(slow && d < 4); } }
    p.pw = (p.pw || 0) + dt; I.brake = !I.fwd && p.pw % 2.3 < 1.5; stepBird(p, I, dt, S.ev);
  }
  raceBot6(p, dt, B, I) {
    const S = this.S, t = S.t, F = S.fin, R = Math.random; if (p.perched) flush(p); const g = raceAim(F, p); let foe = 99, fh = null, am = 0; for (const h of this.hunters()) { const q = this.P[h], e = hyp(q, p); if (e < foe) { foe = e; fh = q; } if (!S.players[h].bot && e < 46 && Math.abs(wrap(Math.atan2(-(p.x - q.x), -(p.z - q.z)) - q.yaw)) < .1 + 1.2 / Math.max(4, e)) am = 1; }
    // igrač ga nišani: nakon kratkog straha naglo skrene, pa neko vrijeme leti ravno i opet ga se može pogoditi
    B.am = am ? (B.am || 0) + dt : Math.max(0, (B.am || 0) - dt * 2); if (B.am > lerp(RIV.fear[0], RIV.fear[1], this.k) && t > (B.jk || 0)) { B.jk = t + lerp(RIV.jink[0], RIV.jink[1], this.k) * (.75 + R() * .5); B.dg = t + .3 + R() * .3; B.ds = (R() < .5 ? 1 : -1) * lerp(1.2, 1.7, this.k); B.dv = R() < .5 ? 1.6 : -1; }
    const dg = t < (B.dg || 0); I.yaw = Math.atan2(-(g[0] - p.x), -(g[1] - p.z)) + Math.sin(t * lerp(2.3, 3.4, this.k)) * lerp(.16, foe < 34 ? .62 : .2, this.k) + (dg ? B.ds * .7 : 0); I.pitch = clamp((2.3 + Math.sin(t * 1.9) * lerp(.9, 1.5, this.k) + (dg ? B.dv || 0 : 0) - p.y) * .35, -.5, .5); I.fwd = true; if ((foe < 8 || t < (B.dg || 0)) && t > (B.da ??= t + 1.2)) { B.da = t + RND.dash[1] + R() * 1.5; p.turbo = RND.dash[0]; this.emit({ k: "nalet", id: this.pid, x: r1(p.x), y: r1(p.y), z: r1(p.z) }); }
    if (fh && foe < 7 && t > (B.poop || 0)) { B.poop = t + 4; this.act(this.pid, { a: "izmet", x: p.x, y: p.y - .4, z: p.z, vx: p.vx * .3, vy: -1, vz: p.vz * .3 }); } p.cs = Math.max(0, (p.cs || 0) - dt * .4); p.hk = pace(S, p.cs); p.en = 100; stepBird(p, I, dt, S.ev);
  }
}
