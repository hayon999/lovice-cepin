// Runde (v6). U svakom trenutku događa se samo jedna stvar:
//   card  kartica: tko je golub i što radiš
//   hide  golub je u jatu i mora pojesti tri zlatne mrvice; svaka ga udeblja, a svi vide gdje je pojedena
//   race  jato odleti, ostane samo on i mora do tete Ruže; tko ga zadnji pogodi, uđe u njega
//   res   tko je dostavio, koliko tko ima i tko je sljedeći golub
// Svaka mrvica je jedno srce (S.hp): svaki pogodak uzme jedno, a tko uzme zadnje, uđe u goluba. Pokradeni igrač ispadne iz goluba kao svoj lovac.
import * as W from "./world.js";
import { TYPES, RND, RIV, RACE, SWAP, BOO, TIME, WIND, SHOT_GAP, SHOT_R, RUN, clamp, lerp, damp, wrap } from "./config.js";
import { Game, COMMON_N, BR, EYE, commonAt, setQ, arenas, next4, route, rlen, raceAim, raceCoins, stepHunter, findPath, wetAt, stepBird, flush, birdFloor, floorAt, flat, hitBox, inBoo, setTimeout2 as later, r1 } from "./sim.js";

const O = {}, bot0 = () => ({ n: 0, path: [], next: 0, see: 0, mag: 99, cool: 0, ax: 0, ay: 0, cds: {}, rt: Math.random() * .3 });
const hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// koliko je golub debeo (0 do 3): u jatu po mrvici, u zraku po srcima koja su mu ostala
export const fatOf = S => !S.v6 ? 0 : S.ph === "race" || S.ph === "res" ? clamp((S.hp - 1) * 1.4, 0, 3) : clamp(S.eat || 0, 0, 3);
// poneki golub u jatu je bucmast i sam od sebe, da debljina ne bude siguran dokaz
export const chub = i => i % 9 === 4 ? 1 : i % 9 === 7 ? .55 : 0, chubOf = (S, i) => S.tw === "debeli" ? 1 + i % 3 : chub(i);
// brzina goluba u potjeri: svaka mrvica usporava, a novčići na putu ubrzavaju
export const pace = (S, cs) => (1 - RND.fat * fatOf(S)) * (1 + RND.cs * clamp(cs || 0, 0, 1));
// skupina koja upravo trči prema mrvici u smjeru yaw; tko ide s njom, trči i on
export const runWith = (S, p, yaw) => { for (const f of S.fan) { if (S.t < f.t || S.t > f.u) continue; const d = hyp(f, p); if (d > 1 && d < 12 && Math.abs(wrap(Math.atan2(-(f.x - p.x), -(f.z - p.z)) - yaw)) < .9) return f; } return null; };

// iznenađenja: noc noć, glave velike glave, debeli cijelo jato je debelo, stuc golub štuca, dupli pismo vrijedi dvostruko, mjesec visoki skokovi, div golub u letu naraste
export const SUR_AT = 3, SUR = ["glave", "noc", "stuc", "debeli", "mjesec"]; // u Letters i Longest pigeon: jedna najavljena runda iznenađenja po meču, tek kad igrači znaju igru
export const TWIST_IDS = ["noc", "glave", "debeli", "stuc", "dupli", "mjesec", "div"], TW_EV = { noc: ["noc"], mjesec: ["mjesec"] };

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
    const S = this.S, t = S.t, b = this.bird(), c = arenas(S.q)[S.ar], L = this.hunters(), H = {}; if (this.opt.party) { if (!this.tbag?.length) { this.tbag = [...TWIST_IDS]; for (let i = this.tbag.length - 1; i > 0; i--) { const j = this.R() * (i + 1) | 0; [this.tbag[i], this.tbag[j]] = [this.tbag[j], this.tbag[i]]; } } S.tw = (typeof window !== "undefined" && window.__tw) || this.tbag.pop(); } else S.tw = S.round === SUR_AT - 1 && this.opt.sur || ""; const T = (this.cardT ?? RND.card[S.round ? 1 : 0] * ((this.opt.exp || 0) > 3 ? .72 : 1)) + (S.tw && S.round ? 1 : 0); S.ev = TW_EV[S.tw] || [];
    Object.assign(S, { ph: "card", wait: T, pe: r1(t + T), roundT: 0, q0: -1, ar0: -1, away: {}, po: {}, fan: [], sh: {}, gad: [], slip: [], boo: null, fin: null, alarm: null, red: null, slow: null, hp: 1, eat: 0, nk: 0, lh: "", reveal: 0, safe: 0, out: 0, k: 0 }); S.round++; setQ(S);
    this.sr = 0; this.bw = this.nom = null; this.poops.length = 0; this.camp = {}; this.mc = {}; this.wr = {}; this.et = 0; S.circ = { x: c.x, y: c.y, z: c.z, r: SWAP.r, u: 1e9, al: 1 };
    this.edge(c, L.length).forEach((p, k) => { const id = L[k], h = this.P[id]; H[id] = [p[0], r1(p[1] + .05), p[2], r1(Math.atan2(p[0] - c.x, p[2] - c.z))]; Object.assign(h, { x: H[id][0], y: H[id][1], z: H[id][2], yaw: H[id][3], pitch: 0, vx: 0, vy: 0, vz: 0, ground: true, launch: null, fall: 0, up: 0, mob: 0, stun: 0, rush: 0, aim: 0 }); if (this.br[id]) this.br[id] = bot0(); S.players[id].cd = {}; });
    Object.assign(b, { x: c.x, z: c.z, stun: 0, turbo: 0, cs: 0 }); this.possess(b); for (const i in S.away) S.away[i].b = t + 200; if (this.br[this.pid]) this.br[this.pid] = bot0(); this.crumbs(c, b); S.players[this.pid].lr = S.round; S.done = S.players[this.pid].pis;
    this.emit({ k: "kartica", n: S.round, sw, H, b: [r1(b.x), r1(b.y), r1(b.z), r1(b.yaw)], q: S.q, ar: S.ar, cr: S.cr, s: T, circ: S.circ, away: S.away, tw: S.tw, ev: S.ev }); this.hicT = t + T + 3 + this.R() * 2;
  }
  // tri zlatne mrvice, svaka na svojoj strani trga; najbliža je par koraka od goluba
  crumbs(c, b) {
    const S = this.S; let best = null, top = -1e9;
    for (let k = 0; k < 40 && top < -1; k++) {
      const L = []; for (let j = 0; j < 40 && L.length < RND.need; j++) { const a = this.R() * 6.283, d = 2 + this.R() * 8, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = birdFloor({ x, y: 1.5, z }); if (y < -1 || y > 1.4 || L.some(p => Math.hypot(p.x - x, p.z - z) < RND.gap - k * .06) || !flat(x, z, 1.1, y) || hitBox(x, y + .02, z)) continue; L.push({ x: r1(x), y: r1(y), z: r1(z), e: 0 }); }
      if (L.length < RND.need) continue; const v = -Math.abs(Math.min(...L.map(p => hyp(p, b))) - 4.5); if (v > top) { top = v; best = L; }
    }
    S.cr = best || c.H.slice(0, RND.need).map(h => ({ x: r1(h.x), y: h.y, z: r1(h.z), e: 0 }));
  }

  // ---------------- 2. traženje ----------------
  open6() { const S = this.S, t = S.t; S.ph = "hide"; S.pe = r1(t + (this.hideT ?? RND.hide)); this.ft = t + RND.fan[0]; for (const id in S.players) S.players[id].cd.boo = r1(t + 1.2); this.emit({ k: "trazi", s: r1(S.pe - t) }); }
  // skupina iz jata potrči prema jednoj od preostalih mrvica: zaklon za igračeva goluba
  group(ci) {
    const S = this.S, t = S.t, L = S.cr.map((q, i) => ({ q, i })).filter(e => !e.q.e), pick = ci !== undefined ? L.find(e => e.i === ci) : L.filter(e => L.length < 2 || e.i !== this.gi)[this.R() * Math.max(1, L.length - (L.length > 1 && L.some(e => e.i === this.gi) ? 1 : 0)) | 0]; if (!pick) return null; const { q, i } = pick; this.gi = i; const H = [], o = {};
    for (let j = 0; j < COMMON_N; j++) { if (S.away[j] || S.fan.some(f => f.n.includes(j)) || commonAt(j, t, S.away, o) !== 0 || Math.abs(o.y - q.y) > .5) continue; const d = hyp(o, q); if (d > 1.2 && d < 15 && this.way(o, q.x, q.z)) H.push([d + this.R() * 6, j]); }
    const n = RND.grp[0] + (this.R() * (RND.grp[1] - RND.grp[0] + 1) | 0), f = { x: q.x, y: q.y, z: q.z, t: r1(t), u: r1(t + lerp(RND.stay[0], RND.stay[1], this.R())), w: .25, n: H.sort((a, b) => a[0] - b[0]).slice(0, n).map(h => h[1]), c: i }; if (f.n.length < 2) return null; S.fan.push(f); this.emit({ k: "trka", f }); return f;
  }
  hide(b, dt) {
    const S = this.S, t = S.t; if (S.fan.length) S.fan = S.fan.filter(f => t < f.u + 9);
    if (S.tw === "stuc" && t > this.hicT) { this.hicT = t + 3.4 + this.R() * 2.4; this.emit({ k: "stuc", x: r1(b.x), y: r1(b.y), z: r1(b.z) }); }
    if (t > this.ft) { this.ft = t + lerp(RND.fan[1], RND.fan[2], this.R()); this.group(); }
    if (this.bw && t > this.bw.u) this.busted(b);
    if (this.full) { if (t >= S.pe) { this.full = 0; this.chase("burp"); } return; }
    if (t >= S.pe) return this.chase("time"); this.nibble(b, dt);
  }
  // golub na mrvici: pojede je, udeblja se, a svi vide gdje je nestala
  nibble(b, dt) {
    const S = this.S, t = S.t, i = b.act && b.perched === 1 ? S.cr.findIndex(q => !q.e && hyp(q, b) < RND.eat[0] && Math.abs(q.y + BR - b.y) < .8) : -1; if (i < 0) { this.et = 0; return; } if ((this.et += dt) < RND.eat[1]) return; this.et = 0;
    const q = S.cr[i], P = S.players[this.pid]; q.e = r1(t); S.eat++; S.hp = S.eat; P.njam = (P.njam || 0) + 1; for (const f of S.fan) if (f.c === i) f.u = r1(Math.min(f.u, t + .5 + this.R() * .9)); this.nom = { t, x: q.x, z: q.z };
    this.emit({ k: "njam", id: this.pid, i, n: S.eat, hp: S.hp, x: q.x, y: q.y, z: q.z }); if (S.eat >= RND.need) { this.full = 1; S.pe = r1(t + .5); }
  }
  boo(id) {
    const S = this.S, t = S.t, me = S.players[id], p = this.P[id], b = this.bird(); if (S.ph !== "hide" || S.wait || me.role === "golub" || t < (me.cd.boo || 0) - .2 || p.fall > 0 || p.mob > 0 || p.launch) return;
    for (const k in S.players) S.players[k].cd.boo = Math.max(S.players[k].cd.boo || 0, r1(t + (k === id ? BOO.cd : BOO.all))); me.boo = (me.boo || 0) + 1; const N = S.boo = { x: r1(p.x), y: r1(p.y), z: r1(p.z), t: r1(t + BOO.w), r: BOO.r, o: id }; let n = 0; for (let i = 0; i < COMMON_N; i++) if (commonAt(i, t, S.away, O) === 0 && inBoo(N, O)) n++;
    const f = { x: b.x, y: b.y - BR, z: b.z }, inn = b.act && b.perched === 1 && inBoo(N, f); this.bw = inn ? { u: t + BOO.win + hyp(b, p) * BOO.v + (this.br[this.pid] ? 0 : .15), id } : null; this.emit({ k: "boo", id, x: N.x, y: N.y, z: N.z, t: N.t, n, m: 0, in: inn ? 1 : 0 });
  }
  // nije poskočio na vrijeme: nad njim stoji crveni uskličnik
  busted(b) { const S = this.S, t = S.t, id = this.bw.id; this.bw = null; if (S.ph !== "hide") return; S.red = { t: r1(t), u: r1(t + RND.red) }; const P = S.players[id]; if (P && P.role !== "golub") P.nasao = (P.nasao || 0) + 1; this.emit({ k: "odao", id, x: r1(b.x), y: r1(b.y), z: r1(b.z), s: RND.red }); }
  // pogođen je običan golub: odleti, a jato napadne strijelca; dvaput u istoj rundi ga i odnese
  wrongBird(id, i) {
    const S = this.S, t = S.t, o = {}; if (S.ph !== "hide" || !(i >= 0 && i < COMMON_N) || commonAt(i, t, S.away, o) === 2) return; S.away[i] = { a: t, b: t + 90, k: 1 }; S.players[id].krivo++; this.emit({ k: "krivi", id, x: r1(o.x), y: r1(o.y + .3), z: r1(o.z) }); this.scatter(o.x, o.z, 1.7, 0, 1);
    if (t < (this.pun[id] || 0)) return; this.pun[id] = t + 5; const n = this.wr[id] = (this.wr[id] || 0) + 1; if (n % 2) return this.mobOn(id);
    later(this, .35, () => { const h = this.P[id]; if (S.end || S.ph !== "hide" || !h || h.launch) return; const c = arenas(S.q)[S.ar], p = c.P.map(p => [Math.abs(Math.hypot(p[0] - h.x, p[2] - h.z) - 20) + this.R() * 3, p]).sort((a, b) => a[0] - b[0])[0][1]; if (this.br[id]) { h.mob = 2.7; h.fall = 0; } this.emit({ k: "nosi", id, x: h.x, y: h.y, z: h.z, s: 2.7 }); this.flyTo(id, p[0], p[1], p[2], Math.max(h.y, p[1]) + 9, 2.5); });
  }

  // ---------------- 3. potjera ----------------
  // jato odleti na idući trg, gdje čeka teta Ruža, a golub ostane sam. how: burp (pojeo je sve), time (isteklo vrijeme), hit (pogođen u jatu)
  leave6(b) {
    const S = this.S, t = S.t, U = this.used.slice(-3), all = (d0, d1) => W.QUARTERS.flatMap((_, q) => arenas(q).map((c, a) => ({ q, a, D: Math.hypot(c.x - b.x, c.z - b.z) }))).filter(k => k.D > d0 && k.D < d1); let L = next4(S.q, S.ar); if (!L.length) L = all(34, 90); if (!L.length) L = all(20, 400).sort((x, y) => x.D - y.D).slice(0, 3);
    const G = L.map(k => { const c = arenas(k.q)[k.a]; return { ...k, l: rlen(route(b.x, b.z, c.x, c.z)), old: U.includes(k.q + "." + k.a) }; }), ok = G.filter(k => !k.old && k.l >= RACE.d[0] + 6 && k.l < RACE.d[1] + 8), N = ok.length ? ok[this.R() * ok.length | 0] : G.sort((x, y) => Math.abs(x.l - 65) + x.old * 30 - Math.abs(y.l - 65) - y.old * 30)[0];
    S.q0 = S.q; S.ar0 = S.ar; S.q = N.q; S.ar = N.a; S.qt = r1(t); S.away = {}; S.fan = []; S.boo = S.circ = S.red = null; this.bw = null; this.camp = {}; this.used.push(N.q + "." + N.a); setQ(S); for (const id in this.P) if (this.br[id]) this.P[id].mob = 0;
    const r = this.roseAt(arenas(N.q)[N.a]), P = route(b.x, b.z, r.x, r.z), l = rlen(P), T = r1(l / RACE.v[1] * RACE.time[0] + RACE.time[1]); S.ph = "race"; S.roundT = 0; S.fin = { c: 1, x: r.x, y: r.y, z: r.z, t: r1(t), u: r1(t + T), h: 0, n: 0, g: 0, P: P.map(q => [r1(q[0]), r1(q[1])]) }; S.pe = S.fin.u; S.reveal = t + .3; if (S.tw === "div") S.ev = ["div"];
    return { q: S.q, q0: S.q0, qt: S.qt, ar: S.ar, ar0: S.ar0, F: S.fin };
  }
  fly(b, k = 1) { const F = this.S.fin; if (!this.br[this.pid]) return; flush(b); b.yaw = Math.atan2(-(F.P[1][0] - b.x), -(F.P[1][1] - b.z)); b.en = 100; b.cs = 0; if (k) b.turbo = .5; }
  chase(how, by) { const S = this.S, t = S.t, b = this.bird(); if (S.ph !== "hide") return; const go = this.leave6(b); if (S.tw === "div") S.hp += 2; S.safe = r1(t + RND.air[0]); S.slow = { k: RND.slow[0], u: r1(t + RND.slow[1]) }; this.fly(b, 0); this.emit({ k: "utrka", how, by, id: this.pid, x: r1(b.x), y: r1(b.y), z: r1(b.z), ...go, s: r1(S.fin.u - t), sf: S.safe, hp: S.hp, nk: S.nk, slow: S.slow }); }
  race6(b) {
    const S = this.S, F = S.fin, t = S.t; S.reveal = t + .3;
    raceCoins(F).forEach(([x, y, z], i) => { if (F.g & 1 << i || Math.hypot(b.x - x, b.z - z) > 2.4 || b.perched) return; F.g |= 1 << i; b.cs = Math.min(1, (b.cs || 0) + RND.coin); S.players[this.pid].coins++; this.emit({ k: "novcic", id: this.pid, i, g: F.g, x: r1(x), y, z: r1(z) }); });
    if (Math.hypot(b.x - F.x, b.z - F.z) < RACE.r && b.y < F.y + 4.5) return this.deliver(); if (t > F.u) this.result("kasno");
  }
  // svaki pogodak skine sloj; zadnji ukrade tijelo
  steal(by, how) {
    const S = this.S, t = S.t, P = S.players[by], b = this.bird(); if (S.end || S.wait || !P || by === this.pid || t < S.safe || S.ph !== "hide" && S.ph !== "race") return false; P.hits++; S.lh = P.pl;
    if (S.ph === "hide" ? S.eat > 0 : S.hp > 1) { if (S.ph === "race") S.hp--; S.nk = S.hp === 1 ? 1 : 0; P.perje = (P.perje || 0) + 1; if (S.ph === "race") S.safe = r1(t + RACE.gap); if (this.br[this.pid]) b.turbo = Math.max(b.turbo || 0, .5); this.emit({ k: "perje", id: by, hp: S.hp, nk: S.nk, x: r1(b.x), y: r1(b.y), z: r1(b.z), s: RACE.gap }); if (S.ph === "hide") this.chase("hit", by); return true; }
    const at = { x: r1(b.x), y: r1(b.y), z: r1(b.z) }, e = this.take(by, 1); P.ukrao = (P.ukrao || 0) + 1; S.hp = RND.body + Math.min(2, this.sr++); /* svaka sljedeća krađa u istoj rundi teža je za jedno srce, da se golub ne mijenja svakih pet sekundi */ S.nk = 0; let go = null, ran = 0; if (S.ph === "hide") go = this.leave6(b); else { const n = S.fin.n; this.handover(b); ran = S.fin.n > n ? 1 : 0; S.pe = S.fin.u; }
    S.safe = r1(t + RND.air[1]); S.slow = { k: RND.slow[0], u: r1(t + RND.slow[1] * 1.25) }; this.fly(b); this.emit({ k: "zamjena", how: "pogodak", ...e, ...at, go, ran, F: S.fin, hp: S.hp, sf: S.safe, slow: S.slow }); return true;
  }
  // igrač B iz sjedala id preuzme goluba, a A ispadne iz njega kao svoj lovac
  take(id, hit) {
    const S = this.S, t = S.t, g = this.pid, A = S.players[g], B = S.players[id], b = this.bird(), h = this.P[id], ox = r1(h.x), oy = r1(h.y), oz = r1(h.z), an = B.name, bn = A.name; S.players[g] = B; S.players[id] = A; B.role = "golub"; A.role = A.my; A.cd = {}; B.cd = {}; S.sw++; S.done = B.pis; B.lr = S.round; b.stun = 0; b.cs = 0; const rv = hit && A.rob?.[B.pl] ? 1 : 0; if (hit) { B.rob ??= {}; B.rob[A.pl] = (B.rob[A.pl] || 0) + 1; }
    for (const q of [g, id]) if (S.players[q].bot) this.br[q] = bot0(); else delete this.br[q]; this.fell[id] = t + SWAP.dizzy + 1; this.pun[id] = 0; this.mc[id] = null; this.cc = t + 2;
    if (hit) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), f = [1, .5, 0].find(k => !hitBox(b.x + s * k, Math.max(.05, b.y - .4), b.z + c * k)) ?? 0; Object.assign(h, { x: r1(b.x + s * f), y: r1(Math.max(floorAt(b.x, b.z, b.y) + .02, b.y - .4)), z: r1(b.z + c * f), yaw: b.yaw, pitch: 0, vx: s * 2, vz: c * 2, vy: 4, ground: false, launch: null, mob: 0, up: 0, rush: 0, stun: 0, fall: SWAP.dizzy, fk: 2, aim: 0 }); }
    return { a: g, b: id, an, bn, rv, rn: B.rob?.[A.pl] || 0, n: S.sw, ox, oy, oz, hx: h.x, hy: h.y, hz: h.z, hw: r1(h.yaw) };
  }

  // ---------------- 4. rezultat ----------------
  deliver() { const S = this.S, me = S.players[this.pid], tm = S.mode === "vrijeme", F = S.fin; me.pis = Math.min(S.need, me.pis + (S.tw === "dupli" ? 2 : 1)); S.done = me.pis; if (tm) me.vr = Math.min(S.goal, me.vr + TIME.rose); this.emit({ k: "dostava", id: this.pid, n: me.pis, v: r1(me.vr || 0), x: F.x, y: F.y, z: F.z }); if (tm ? me.vr >= S.goal : me.pis >= S.need) return this.finish("golub", this.pid); this.result("dostava"); }
  // tko je sljedeći: tko ga je zadnji pogodio, ali nitko ne čeka na red dulje od kruga (učetvero najviše 3 runde), pa je svatko u meču barem jednom golub
  pick() {
    const S = this.S, P = S.players, L = this.hunters().map(id => P[id]), n = L.length + 1, wait = L.filter(p => S.round - p.lr >= Math.max(2, n - 1)).sort((a, b) => a.lr - b.lr || this.R() - .5)[0], hit = L.find(p => p.pl === S.lh); if (wait) return { pl: wait.pl, why: "wait" }; if (hit) return { pl: hit.pl, why: "hit" };
    return { pl: L.sort((a, b) => a.lr - b.lr || (a.pis - b.pis) || this.R() - .5)[0].pl, why: "wait" };
  }
  result(how) {
    const S = this.S, t = S.t, F = S.fin, b = this.bird(), T = this.resT ?? RND.res * ((this.opt.exp || 0) > 3 ? .8 : 1), nx = this.pick(), a = Math.atan2(b.x - F.x, b.z - F.z), ok = how === "dostava"; S.ph = "res"; S.wait = T; S.pe = r1(t + T); S.slow = null; S.safe = 1e9; if (S.tw === "div") S.ev = []; S.res = { how, id: S.players[this.pid].pl, nx: nx.pl, why: nx.why, sp: !this.opt.party && this.opt.sur && S.round === SUR_AT - 1 ? 1 : 0 };
    if (ok) Object.assign(b, { x: F.x + Math.sin(a) * 1.5, z: F.z + Math.cos(a) * 1.5, yaw: a }); b.y = Math.max(0, birdFloor({ x: b.x, y: b.y, z: b.z })) + BR; Object.assign(b, { perched: 1, act: 0, sp: 0, vx: 0, vy: 0, vz: 0, turbo: 0, lift: 0, pitch: 0, bank: 0 }); for (const id of this.hunters()) Object.assign(this.P[id], { vx: 0, vz: 0, mob: 0 });
    this.emit({ k: "rezultat", ...S.res, s: T, b: [r1(b.x), r1(b.y), r1(b.z), r1(b.yaw)], x: F.x, y: F.y, z: F.z });
  }
  turn() { const S = this.S, id = this.seat(S.res.nx); let sw = null; if (id !== this.pid) sw = this.take(id, 0); this.begin(sw); }

  // ---------------- korak ----------------
  update(dt) {
    const S = this.S; if (S.end) { S.t += dt; return; } setQ(S); S.t += dt; S.wait = Math.max(0, S.wait - dt); if (!S.wait) S.roundT += dt; const t = S.t, b = this.bird(), me = S.players[this.pid], on = !S.wait && (S.ph === "hide" || S.ph === "race"); b.hv = S.fin?.c ? 1 : 0;
    for (const id in this.br) if (id === this.pid) this.birdBot(b, dt); else if (S.ph === "race" && !S.wait) { this.chaseBot(id, dt); } else this.seekBot(id, dt);
    if (S.slow && t > S.slow.u) S.slow = null; if (S.red && t > S.red.u) S.red = null;
    if (on) { me.gt += dt; if (S.mode === "vrijeme") { if (this.score(me, dt)) return; } else me.vr = me.gt; }
    if (S.ph === "card") { if (!S.wait) this.open6(); } else if (S.ph === "hide") this.hide(b, dt); else if (S.ph === "race") { this.race6(b); if (S.ph === "race" && !S.end) { this.trips(); this.handbag(dt); } } else if (S.ph === "res" && t >= S.pe) return this.turn();
    if (S.end) return; this.poopStep(dt); for (const i in S.away) if (t > S.away[i].b) delete S.away[i];
  }
  act(id, a) {
    const S = this.S, t = S.t; if (!S.players[id] || S.end || /^(alat|kupi|podvala|skill)$/.test(a.a)) return; if (a.a === "izmet" && S.ph !== "race") return; if (a.a === "nalet") { if (id === this.pid && S.ph === "race" && t > (this.dsh || 0)) { const b = this.bird(); this.dsh = t + RND.dash[1] - .4; this.emit({ k: "nalet", id, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); } return; }
    if (a.a === "poskok") { const b = this.bird(); if (id === this.pid && S.ph === "hide" && b.act && b.perched === 1 && t > (this.hopT || 0)) { this.bw = null; this.hopT = t + .55; S.players[id].hop = (S.players[id].hop || 0) + 1; this.emit({ k: "poskok", x: b.x, y: b.y, z: b.z }); } return; }
    super.act(id, a);
  }

  // ---------------- bot lovac u traženju ----------------
  // zna samo ono što vidi i čovjek: gdje je nestala mrvica, tko nije poskočio i tko je deblji od ostalih
  seekBot(id, dt) {
    const S = this.S, p = this.P[id], B = this.br[id], t = S.t, R = Math.random, b = this.bird(), c = arenas(S.q)[S.ar], still = { f: 0, r: 0, yaw: p.yaw }; p.q = 0; p.aim = 0; if (S.ph !== "hide" || S.wait || p.fall > 0 || p.launch || p.mob > 0) { if (p.mob > 0 || p.fall > 0 || p.launch) B.tg = B.wu = B.lk = null, B.nx = t + .7; stepHunter(p, still, dt, S.ev); return; }
    const at = q => q.me ? { x: b.x, y: b.y - BR, z: b.z } : commonAt(q.i, t, S.away, O) === 0 ? { x: O.x, y: O.y, z: O.z } : null, near = (x, z, r, f) => { const L = []; for (let i = 0; i < COMMON_N; i++) if (commonAt(i, t, S.away, O) === 0 && Math.hypot(O.x - x, O.z - z) < r) L.push({ i, w: 1 + chub(i) * f }); if (Math.hypot(b.x - x, b.z - z) < r) L.push({ me: 1, w: 1 + S.eat * f }); return L; }, draw = L => { let s = 0; for (const q of L) s += q.w; s *= R(); return L.find(q => (s -= q.w) <= 0) || L.at(-1); }, K = lerp(RIV.eye[0], RIV.eye[1], this.k);
    if (this.nom && B.nom !== this.nom && t > this.nom.t + .5 + B.rt) { B.nom = this.nom; if (hyp(p, this.nom) < 18 && R() < .8 * K) { const L = near(this.nom.x, this.nom.z, 2.7, .55); if (L.length) B.tg = { ...draw(L), t0: t + .3 + R() * .7, u: t + 4, ok: .8 }; } }
    if (S.tw === "stuc" && this.hicT !== B.hic) { if (B.hic && hyp(p, b) < 14 && R() < .3 * K) B.tg = { me: 1, t0: t + .5 + R() * .6, u: t + 3.4, ok: .8 }; B.hic = this.hicT; }
    if (S.red && B.red !== S.red.t && t > S.red.t + .15 + B.rt) { B.red = S.red.t; if (hyp(p, b) < BOO.r + 7 && R() < .7 * K) B.tg = { me: 1, t0: t, u: t + 3, ok: 1 }; }
    if (!B.tg && !B.lk && t > (B.nx || 0)) { const L = near(p.x, p.z, 11, 0); if (L.length) { const q = L[R() * L.length | 0], f = q.me ? S.eat : chub(q.i); B.lk = { ...q, u: t + .6 + R() * .8, p: lerp([.02, .14, .34, .5][Math.floor(f)], [.14, .34, .5, .5][Math.floor(f)], f % 1) * K }; } else B.nx = t + .5; }
    if (B.lk && t > B.lk.u) { const q = B.lk; B.lk = null; B.nx = t + .5 + R() * 1.1; if (R() < q.p) B.tg = { i: q.i, me: q.me, t0: t + .2, u: t + 4, ok: .75 }; }
    if (B.tg && t > B.tg.u && !B.wu) B.tg = null; let q = B.tg && at(B.tg); if (B.tg && !q) B.tg = B.wu = null;
    // kamo: u šetnji oko preostalih mrvica, a s metom na oku bliže njoj
    if (!B.go || t > B.gu || Math.hypot(B.go.x - p.x, B.go.z - p.z) < .8) { const L = S.cr.filter(e => !e.e), e = L[R() * L.length | 0] || c; for (let k = 0; k < 8; k++) { const a = R() * 6.283, d = 3.5 + R() * 4.5, x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d; if (Math.hypot(x - c.x, z - c.z) < SWAP.r + 1 && !hitBox(x, .3, z) && W.ray(p.x, p.y + .9, p.z, (x - p.x) / Math.hypot(x - p.x, z - p.z), 0, (z - p.z) / Math.hypot(x - p.x, z - p.z), Math.hypot(x - p.x, z - p.z)) >= Math.hypot(x - p.x, z - p.z) - .2) { B.go = { x, z }; break; } } B.go ??= { x: c.x, z: c.z }; B.gu = t + 2.5 + R() * 3.5; B.sp = .45 + R() * .35; }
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
    const S = this.S, p = this.P[id], B = this.br[id], role = S.players[id].role, w = TYPES[role].weapon, b = this.bird(), t = S.t, R = Math.random, k = this.k, F = S.fin, q = v => lerp(v[0], v[1], k), e = { x: p.x, y: p.y + EYE, z: p.z }, to = (x, z) => Math.atan2(-(x - p.x), -(z - p.z)); p.q = 0; p.aim = 0;
    if (p.fall > 0 || p.mob > 0 || p.launch) { B.wu = null; B.see = 0; stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev); return; }
    const D = Math.hypot(b.x - e.x, b.y - e.y, b.z - e.z); if ((B.dl = (B.dl ?? R() * .1) - dt) < 0) { B.dl = .12; B.vis = D < 70 && W.sees(e, b); } B.see = B.vis ? (B.see || 0) + dt : Math.max(0, (B.see || 0) - dt * 2);
    if (t > (B.rp || 0)) { B.rp = t + .45 + R() * .35; const dF = hyp(F, b) || 1, m = Math.min(1, clamp(D / 9, 0, 2.2) * q(RIV.lead) * 8 / dF), x = b.x + (F.x - b.x) * m, z = b.z + (F.z - b.z) * m, A = findPath(p.x, p.z, x, z); B.path = A.length ? A : [[x, z]]; }
    while (B.path.length && Math.hypot(B.path[0][0] - p.x, B.path[0][1] - p.z) < 1.5) B.path.shift(); const mv = B.path.length ? to(...B.path[0]) : p.yaw; let f = B.path.length ? 1 : 0;
    // nišan: kamo će golub stići dok metak leti; malo prije hica se zaključa, pa ga nagli zaokret izbjegne
    const tt = D / w.speed, L = q(RIV.lock), g = B.wu?.l || { x: b.x + (b.vx || 0) * (tt + (B.wu ? L : 0)), y: b.y + (b.vy || 0) * tt, z: b.z + (b.vz || 0) * (tt + (B.wu ? L : 0)) }, look = B.vis || B.wu, yaw = look ? to(g.x, g.z) : mv, pitch = look ? Math.atan2(g.y - e.y, Math.hypot(g.x - e.x, g.z - e.z)) : 0;
    p.yaw = wrap(p.yaw + wrap(yaw - p.yaw) * damp(9, dt)); p.pitch = lerp(p.pitch || 0, pitch, damp(9, dt)); if (B.wu) { p.aim = 1; f *= q(RIV.move); }
    if (f && p.y < 1.2 && [1.3, 2.4].some(d => wetAt(p.x - Math.sin(mv) * d, p.z - Math.cos(mv) * d))) { f = 0; B.path = []; B.rp = Math.min(B.rp, t + .3); }
    const df = wrap(mv - p.yaw), x0 = p.x, z0 = p.z; B.jp = Math.max(0, (B.jp || 0) - dt); stepHunter(p, { yaw: p.yaw, f: f * Math.cos(df), r: -f * Math.sin(df) + (B.jp ? B.sd : 0), sprint: !B.wu, aim: p.aim, jump: B.jp > 0 }, dt, S.ev);
    if (!p.fall && !p.launch && p.y < .6 && (wetAt(p.x + .6, p.z) || wetAt(p.x - .6, p.z)) && !(wetAt(x0 + .6, z0) || wetAt(x0 - .6, z0))) { p.x = x0; p.z = z0; p.vx = p.vz = 0; } if (p.high) { p.high = 0; this.act(id, { a: "pao" }); } if (p.fall || p.mob > 0) return;
    if (f && Math.hypot(p.x - x0, p.z - z0) < 1.2 * dt) { if ((B.st = (B.st || 0) + dt) > .45) { B.st = 0; B.jp = .4; B.sd = R() < .5 ? .8 : -.8; B.rp = 0; } } else B.st = 0;
    if (!B.wu && B.see > q(RIV.see) && D < Math.min(36, w.range * .8) && t > (B.cl || 0) && t > (this.wn || 0) && Math.abs(wrap(yaw - p.yaw)) < .3) { const d = Math.max(lerp(WIND[0], WIND[1], R()) * q(RIV.wind), S.safe - t); B.wu = { t: t + d, l: null }; this.wn = t + q(RIV.turn); this.emit({ k: "cilja", id, d: r1(d), x: r1(p.x), y: r1(p.y + EYE), z: r1(p.z), f: 0 }); }
    if (B.wu && !B.wu.l && t > B.wu.t - L) { const h = L + tt; B.wu.l = { x: b.x + (b.vx || 0) * h, y: b.y + (b.vy || 0) * h, z: b.z + (b.vz || 0) * h }; B.wu.see = W.sees(e, b); }
    if (B.wu && t >= B.wu.t) {
      const l = B.wu.l, see = B.wu.see; B.wu = null; B.cl = t + q(RIV.gap) * (.8 + R() * .4); if (!l || !see) return; const g3 = () => (R() + R() + R() - 1.5) * 1.15, r = Math.hypot(l.x - e.x, l.y - e.y, l.z - e.z), n = (.3 + r * .011) * q(RIV.miss), X = l.x + g3() * n - e.x, Y = l.y + g3() * n - e.y, Z = l.z + g3() * n - e.z, h = Math.hypot(X, Y, Z) || 1, d = [X / h, Y / h, Z / h];
      this.emit({ k: "pucanj", id, w: role, o: [r1(e.x + d[0] * .7), r1(e.y - .1), r1(e.z + d[2] * .7)], d }); const rad = SHOT_R * (S.ev.includes("div") ? 1.8 : 1) + (w.pellets > 1 ? .25 : 0) + (w.fat ? .3 : 0);
      later(this, h / w.speed, () => { if (S.end || S.ph !== "race") return; const c = this.bird(), s = clamp((c.x - e.x) * d[0] + (c.y - e.y) * d[1] + (c.z - e.z) * d[2], 0, w.range); if (Math.hypot(e.x + d[0] * s - c.x, e.y + d[1] * s - c.y, e.z + d[2] * s - c.z) < rad && id !== this.pid) this.hurt(id, "metak"); else c.scare = S.t; });
    }
  }

  // ---------------- bot golub ----------------
  birdBot(p, dt) {
    const S = this.S, B = this.br[this.pid], t = S.t, R = Math.random, I = B.in ??= { yaw: p.yaw, pitch: 0 }; Object.assign(I, { up: false, boost: false, fwd: false, brake: false }); if (S.ph === "race" && !S.wait) return this.raceBot6(p, dt, B, I); if (S.ph === "res") return;
    if (this.bw && B.bw !== this.bw) { B.bw = this.bw; if (R() < lerp(RIV.hop[0], RIV.hop[1], this.k)) { const q = this.bw; later(this, .25 + R() * .4, () => { if (this.bw === q) this.act(this.pid, { a: "poskok" }); }); } }
    if (S.ph === "hide" && !S.wait) { const L = S.cr.map((q, i) => ({ q, i, d: hyp(q, p) })).filter(e => !e.q.e), f = S.fan.find(f => t > f.t && t < f.t + 1.2 && f !== B.f && L.some(e => e.i === f.c && e.d < 12));
      if (f) { B.f = f; if (R() < .85) { B.c = f.c; B.go = t + .2 + R() * .5; } } if (B.c === undefined || S.cr[B.c].e) { B.c = L.sort((a, b) => a.d + R() * 5 - b.d - R() * 5)[0]?.i; B.go = t + 1 + R() * 2.2; }
      const q = S.cr[B.c]; if (q && t > B.go) { const d = hyp(q, p), g = S.fan.find(f => f.c === B.c && t < f.u), hot = this.hunters().some(id => hyp(this.P[id], q) < 2.6), slow = !g && hot && S.pe - t > 8; I.yaw = Math.atan2(-(q.x - p.x), -(q.z - p.z)); p.ws = g ? RUN : RND.walk; I.fwd = d > .25 && !(slow && d < 4); } }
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
