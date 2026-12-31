// Runde (v6). U svakom trenutku događa se samo jedna stvar:
//   card  kartica: tko je golub i što radiš
//   hide  golub je u jatu i mora pojesti tri zlatne mrvice; svaka ga udeblja, a svi vide gdje je pojedena
//   race  jato odleti, ostane samo on i mora do tete Ruže; tko ga zadnji pogodi, uđe u njega
//   res   tko je dostavio, koliko tko ima i tko je sljedeći golub
// Pero (S.fz): tvoj prvi pogodak zatakne ti pero za šešir, a drugi te pretvori u goluba. Tuđi pogoci ti ga ne mogu oteti. Pokradeni igrač ispadne iz goluba kao svoj lovac.
// Skok (S.lp): u potjeri lovac može i skočiti za golubom. Tko ga uhvati golim rukama, odmah je golub; tko promaši, leži na trbuhu.
// Okret (S.rl): dok se golub vrti (S.rol), meci ga promaše. Svaka pojedena mrvica donese jedan okret.
import * as W from "./world.js";
import * as Kip from "./statues.js"; import * as Egg from "./eggs.js"; import * as Ball from "./ball.js"; import * as Disco from "./disco.js"; import * as Rose from "./rose.js"; import * as Duel from "./duel.js"; import { body as danceBody } from "./dance.js"; import { flop, under } from "./ruke.js";
import { DUEL, PEREC, SNITCH, TONY, ROM, HOPS, LEAD, GOLI, HIC, RUKE, SWELL, swell, BALL, BUB, NIGHT, OFFEND, HUM, STRIP, FACE, WOB, TYPES, LEAP, KIP, RND, NAT, RIV, RACE, SWAP, BOO, TIME, WIND, SHOT_GAP, SHOT_R, RUN, TOP, RIDE, MOON, BONK, HOT, ZAR, EGG, ROLL, GAP6, clamp, lerp, damp, wrap } from "./config.js";
import { Game, COMMON_N, BR, EYE, commonAt, setQ, arenas, next4, route, rlen, raceAim, raceCoins, stepHunter, landAt, findPath, wetAt, stepBird, flush, birdFloor, floorAt, flat, hitBox, inBoo, setTimeout2 as later, r1, seen, rideAt, rideT, inT, homeOf, lapOf, lapEnd, leapAt, leap, reach, hopsOn, hopAt, hopTo, hopUp, hopSteer } from "./sim.js";

const O = {}, bot0 = () => ({ n: 0, path: [], next: 0, see: 0, mag: 99, cool: 0, ax: 0, ay: 0, cds: {}, rt: Math.random() * .3 });
const hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const LATE = {}; // po igraču: koliko je puta zaredom zakasnio s okretom, od 0 do 3; vrijedi i u idućem meču
// koliko je golub debeo (0 do 3): u jatu po mrvici, u zraku po okretima koji su mu ostali
export const fatOf = S => !S.v6 ? 0 : S.ph === "race" || S.ph === "res" ? clamp((S.rl || 0) - .6, 0, 3) : clamp(S.eat || 0, 0, 3);
// mir na početku runde: pobjednik prethodne još leti i bombardira, a idući se golub već skriva; dotad ga nitko ne može ni tražiti ni pogoditi
// bi li lovac h baš sad vidio lice skrivenog goluba b: blizu je, gleda onamo i ništa mu ne smeta
export const eyesOn = (h, b) => { if (h.mob > 0 || h.launch || h.fall > 0) return false; const x = b.x - h.x, z = b.z - h.z, d = Math.hypot(x, z); return d < FACE.r && (d < .8 || Math.abs(wrap(Math.atan2(-x, -z) - h.yaw)) < FACE.cone) && W.sees({ x: h.x, y: h.y + EYE, z: h.z }, b); };
// nosi li lovac id perec na leđima (S.pz: kojim je igračima u ovoj rundi već ukraden) i kojem ga lovcu golub b baš sad može uzeti: blizu mu je, a iza leđa
export const hasPz = (S, id) => { const p = S.players[id]; return !!p && S.v6 && S.ph === "hide" && p.role !== "golub" && !S.dk && !S.mp && S.tw !== "disko" && (!S.les || !!S.les.pz) && !S.pz?.[p.pl]; };
export const pocketAt = (S, P, b, V) => { if (!b.act || b.perched !== 1 || S.hat || S.eat >= RND.need || S.t < (S.calm || 0)) return null; let o = null, m = PEREC.r; for (const id in S.players) { const h = P[id]; if (!h || !hasPz(S, id) || h.fall > 0 || h.mob > 0 || h.launch || h.ride) continue; const v = V?.[id] || h, x = b.x - v.x, z = b.z - v.z, d = Math.hypot(x, z); if (d < m && Math.abs(v.y + BR - b.y) < PEREC.dy && Math.abs(wrap(Math.atan2(-x, -z) - (h.yaw ?? 0))) > PEREC.a) { m = d; o = id; } } return o; };
// noću golubu zasvijetle oči kad ga lovčeva svjetiljka obasja u lice
export const litBy = (h, b) => { if (h.mob > 0 || h.launch || h.fall > 0) return false; const x = b.x - h.x, z = b.z - h.z, d = Math.hypot(x, z); return d > .6 && d < NIGHT.r && Math.abs(wrap(Math.atan2(-x, -z) - h.yaw)) < NIGHT.cone && Math.sin(b.yaw) * x + Math.cos(b.yaw) * z > NIGHT.face * d && W.sees({ x: h.x, y: h.y + EYE, z: h.z }, b); };
export const calm = S => S.ph === "hide" && S.t < (S.calm || 0);
// ima li igrač pl pero za šeširom: idući njegov pogodak pretvara ga u goluba
export const hasF = (S, pl) => !!S.fz?.[pl];
// vožnja s jatom: c je [sredina trga x, visina tla, z, polumjer]
export const rideOf = c => ({ t: RIDE.s, T: RIDE.s, x: c[0], y: c[1], z: c[2], r: c[3] });
// poneki golub u jatu je bucmast i sam od sebe, da debljina ne bude siguran dokaz
const mpOf = s => s > RND.mp ? 0 : s <= 9 ? 2 : 3;
// Longest pigeon: zadnjih osam sekundi mora se odletjeti u komadu, a kad bi dostava pobijedila sama, teta Ruža zatvori
export const lastS = p => TIME.lst[Math.min(p?.za || 0, TIME.lst.length - 1)], shutS = S => { const p = S.mode === "vrijeme" && Object.values(S.players).find(p => p.role === "golub"); return !!p && S.goal - (p.vr || 0) <= lastS(p) + .3; };
// golub je na korak do pobjede: nosi zadnje pismo ili mu teku zadnje sekunde
export const last6 = (S, p) => S.mode === "vrijeme" ? S.goal - (p.vr || 0) <= lastS(p) + .01 : p.pis + (S.tw === "dupli" ? 2 : 1) >= S.need;
// visina goluba na nečijoj glavi; velike glave su i više
// tko zaostane za golubom, trči malo brže, da potjera ostane na okupu
// „Bare hands”: runda bez pušaka, u traženju i u potjeri
export const bare = S => S.tw === "ruke" && !S.hot && !S.les && !S.end && (S.ph === "race" || S.ph === "hide" && !calm(S));
export const trk = (S, d) => S.ph === "race" && !S.hot ? 1 + RND.trk[0] * clamp((d - RND.trk[1]) / RND.trk[2], 0, 1) : 1;
export const topY = S => TOP.y + (S.tw === "glave" ? .62 : 0);
export const chub = i => i % 9 === 4 ? 1 : i % 9 === 7 ? .55 : 0, chubOf = (S, i) => S.tw === "debeli" ? 1 + i % 3 : chub(i);
// brzina goluba u potjeri: svaka mrvica usporava, a novčići na putu ubrzavaju
export const pace = (S, cs) => (S.tw === "goli" && S.ph === "race" ? GOLI.k : 1) * (1 - RND.fat * fatOf(S)) * (1 + RND.cs * clamp(cs || 0, 0, 1));
// skupina koja upravo trči prema mrvici u smjeru yaw; tko ide s njom, trči i on
export const runWith = (S, p, yaw) => { for (const f of S.fan) { if (S.t < f.t || S.t > f.u) continue; const d = hyp(f, p); if (d > 1 && d < 12 && Math.abs(wrap(Math.atan2(-(f.x - p.x), -(f.z - p.z)) - yaw)) < .9) return f; } return null; };

// iznenađenja: noc noć, glave velike glave, debeli cijelo jato je debelo, stuc golub štuca, dupli pismo vrijedi dvostruko, mjesec visoki skokovi, div golub u letu naraste
export const SUR = ["disko", "ruke", "rom", "goli", "div", "noc", "krumpir", "zaraza", "kipovi", "jaja", "lopta", "stuc", "dupli"], SUR1 = ["disko", "kipovi", "ruke", "rom", "lopta", "jaja", "krumpir", "goli", "div"]; // obična iznenađenja u Letters i Longest pigeon; prvo u meču je uvijek jato ili bomba, naizmjence
// golub bomba: krug iz kojeg se ne može, guranje hicem i koliko je puta do praska još otkucalo (isto za sve igrače i u isječku)
export const ringIn = (p, c, m = .6) => { if (!c) return; const x = p.x - c.x, z = p.z - c.z, d = Math.hypot(x, z), r = c.r - m; if (d > r) { p.x = c.x + x / d * r; p.z = c.z + z / d * r; } };
export const knock = (p, dt) => { const q = p.kb; if (!q) return; const x = p.x + q.x * dt, z = p.z + q.z * dt; if (!hitBox(x, p.y - .3, z, .8)) { p.x = x; p.z = z; } p.sp = Math.min(p.sp || 0, 3); if ((q.t -= dt) <= 0) p.kb = null; };
export const hotV = S => HOT.v * (S.hot.z ? S.hot.last ? ZAR.bl : ZAR.bv + ZAR.acc * clamp((S.t - S.hot.go - 3) / 5, 0, 1) : 1 + .32 * clamp((S.t - S.hot.go - 2.5) / 4, 0, 1));
// „Join the flock”: S.hot.z je znak te runde, a S.hot.L svi koji su već golubovi na dvije noge (igrač: otkad smije loviti)
const PK = /^(bum|zar|kip|jaj|gol)$/; // kako može završiti runda bez skrivanja
export const pack2 = tw => tw === "krumpir" || tw === "zaraza" || tw === "kipovi" || tw === "jaja" || tw === "lopta"; // runde bez skrivanja: golub ostaje na trgu i dira ljude
export const turned = (S, id) => !!S.hot?.z && !!S.hot.L[S.players[id]?.pl];
export const zarV = (S, id) => S.hot.z === 4 ? BALL.v / 8.7 : S.hot.z === 3 ? EGG.v / 8.7 : S.hot.z === 2 ? KIP.v / 8.7 : turned(S, id) ? ZAR.v : S.hot.last && S.players[id]?.pl === S.hot.last ? ZAR.vl : 1;
// krug se polako stišće, a zadnjem čovjeku se opet malo raširi; svi ga računaju iz istog vremena
export const zarR = S => { const Q = S.hot, c = S.circ; if (!Q?.z || !c || S.ph !== "race") return; const f = t => lerp(ZAR.R[0], ZAR.R[1], clamp((t - Q.t0 - ZAR.st) / ZAR.sh, 0, 1)) - 4 * clamp((t - Q.t0 - ZAR.st - ZAR.sh - 3) / 9, 0, 1); if (!Q.last) c.r = f(S.t); else { const a = Q.u - ZAR.last, r = f(a); c.r = lerp(r, Math.max(r, ZAR.Rl), clamp((S.t - a) / .7, 0, 1)); } };
export const tickOf = s => 20.9 * Math.log(1 + .368 * clamp(s, 0, 14)) + Math.max(0, s - 14) / .8;
export const TWIST_IDS = ["disko", "ruke", "rom", "goli", "noc", "stuc", "dupli", "div", "krumpir", "zaraza", "kipovi", "jaja", "lopta"], TW_EV = { disko: ["disko"], noc: ["noc"], mjesec: ["mjesec"] };

// koliko običnih golubova još stoji na trgu: toliko ih pravi ima za zaklon
export const coverN = s => { let n = 0; for (let i = 0; i < COMMON_N; i++) { const a = s.away?.[i]; if (!a || a.f || s.t < a.a || a.b - s.t < 4) n++; } return n; };
export class Rounds extends Game {
  first() {
    const S = this.S, A = W.QUARTERS.flatMap((_, q) => arenas(q).map((c, a) => [q, a])).filter(([q, a]) => next4(q, a).length > 1);
    Object.assign(S, { v6: 1, carry: 1, ev: [], skillAt: 1e9, cooAt: 1e9, round: 0, ph: "", pe: 0, hp: 1, eat: 0, cr: [], red: null, slow: null, res: null, lh: "", nk: 0, fz: {}, rl: 0, rol: null, calm: 0, lap: null, pick: null, rd: null, crown: this.opt.crown || null, wins: this.opt.wins || null, party: this.opt.party || 0, lg: this.opt.lg || 0 }); const k = this.k = clamp(this.opt.lv ?? .3, 0, RIV.top); /* vještina računala: razmak i točnost hitaca, oko za krivog goluba, izmicanje */ [S.q, S.ar] = this.opt.at || A[this.R() * A.length | 0]; this.used = [S.q + "." + S.ar];
    for (const id in S.players) S.players[id].lr = 0; const e = this.emit; this.emit = () => { }; this.begin(); this.land1(); this.emit = (q, x) => { e(q, x); if (q.k === "pucanj") this.shot6(q); }; // prvu karticu main nacrta iz stanja
  }
  // početak meča bez karte i crnog ekrana: jato sleti pred lovce, a golub je već u njemu; iznenađenje se otkrije kad traženje počne
  land1() {
    const S = this.S, t = S.t; if (pack2(S.tw)) return; const b = this.bird(), c = arenas(S.q)[S.ar], N = next4(S.q, S.ar), f = N[this.R() * N.length | 0], P = S.players[this.pid], tw = S.tw; Object.assign(S, { ph: "hide", wait: 0, roundT: 0, away: {}, q0: f.q, ar0: f.a, qt: r1(t - inT() + .1), rd: null, tw: "", ev: [], pick: tw ? { ch: "", tw: [tw], pk: 0 } : null, res: { how: "start", id: "", nx: P.pl, why: "first", f: null, w: "", lap: 0, x2: 0 } }); setQ(S);
    S.calm = r1(S.qt + rideT() + (this.opt.warm ? .5 : (this.opt.exp || 0) > 0 ? 1.3 : 2.4)); S.hg = r1(S.calm + RND.growl[0]); S.pe = r1(S.calm + RND.hide); this.hT = S.calm; this.fl = null; this.hatT = S.calm + .8; this.ft = S.qt + rideT() + .3; this.nx7 = 1; this.crumbs(c, this.slipIn(b, c, 1)); for (const o in S.players) S.players[o].cd = { boo: r1(S.calm + .3) };
  }
  hunters() { return Object.keys(this.P).filter(i => i !== this.pid); }
  seat(pl) { return Object.keys(this.S.players).find(i => this.S.players[i].pl === pl); }

  // ---------------- 1. kartica ----------------
  begin(sw = null) {
    const S = this.S, t = S.t, b = this.bird(), c = arenas(S.q)[S.ar], L = this.hunters(), H = {}; for (const i in this.P) this.P[i].nv = 2; /* žuti otvori su odskočne daske */ if (this.opt.party) { const q = S.res?.tw?.[S.res.pk ?? (S.res.tw.includes(this.opt.want) ? S.res.tw.indexOf(this.opt.want) : this.R() * 3 | 0)] || this.draw3(1)[0]; S.tw = (typeof window !== "undefined" && window.__tw) || q; } else S.tw = this.sur(S.round + 1); this.sd6(S.tw); const pot = pack2(S.tw), T = pot ? HOT.card[(this.opt.exp || 0) > 0 ? 1 : 0] : (this.cardT ?? RND.card[(S.round ? 2 : 0) + ((this.opt.exp || 0) > 0 ? 1 : 0)]) + (S.tw && !S.res?.tw ? .7 : 0); S.ev = TW_EV[S.tw] || [];
    Object.assign(S, { ph: "card", wait: T, pe: r1(t + T), roundT: 0, q0: -1, ar0: -1, away: {}, po: {}, fan: [], sh: {}, gad: [], slip: [], boo: null, sus: null, fin: null, alarm: null, red: null, slow: null, hp: 1, rl: 0, rol: null, eat: 0, pz: null, nk: 0, lh: "", reveal: 0, safe: 0, out: 0, k: 0, hg: 0, fd: 0, hat: null, hot: null, tn: null, ln: null, calm: 0, lap: null, pick: null, rd: null, mp: S.mode === "vrijeme" ? mpOf(S.goal - (S.players[this.pid].vr || 0)) : 0, dk: null }); S.round++; this.nx7 = 0; if (S.mp && S.tw === "disko") { S.tw = ""; S.ev = []; } setQ(S); this.rh = {}; S.players[this.pid].hid = (S.players[this.pid].hid || 0) + (pot ? 0 : 1); /* bomba nije skrivanje, pa mu red za skrivanje ostaje */
    this.bw = this.nom = this.ring = this.dueR = null; this.bl = []; this.gp = {}; this.hatT = t + T + 1.2; b.low = 1; this.poops.length = 0; this.camp = {}; this.mc = {}; this.wr = {}; this.et = 0; S.circ = { x: c.x, y: c.y, z: c.z, r: SWAP.r, u: 1e9, al: 1 };
    this.edge(c, L.length).forEach((p, k) => { const id = L[k], h = this.P[id]; H[id] = [p[0], r1(p[1] + .05), p[2], r1(Math.atan2(p[0] - c.x, p[2] - c.z))]; Object.assign(h, { x: H[id][0], y: H[id][1], z: H[id][2], yaw: H[id][3], pitch: 0, vx: 0, vy: 0, vz: 0, ground: true, launch: null, ride: null, soft: 0, drop: 0, fall: 0, up: 0, mob: 0, stun: 0, rush: 0, aim: 0 }); if (this.br[id]) this.br[id] = bot0(); S.players[id].cd = {}; });
    Object.assign(b, { x: c.x, z: c.z, stun: 0, turbo: 0, cs: 0 }); this.possess(b); for (const i in S.away) S.away[i].b = t + 200; if (this.br[this.pid]) this.br[this.pid] = bot0(); if (pot) S.cr = []; else this.crumbs(c, b); S.players[this.pid].lr = S.round; S.done = S.players[this.pid].pis;
    this.emit({ k: "kartica", n: S.round, sw, H, b: [r1(b.x), r1(b.y), r1(b.z), r1(b.yaw)], q: S.q, ar: S.ar, cr: S.cr, s: T, circ: S.circ, away: S.away, tw: S.tw, ev: S.ev, mp: S.mp }); this.hicT = t + T + 3 + this.R() * 2;
  }
  // vreća iznenađenja za Party: n različitih, a nijedno se ne ponovi dok sva ne prođu
  draw3(n) { const S = this.S, m = Math.max(...Object.values(S.players).map(p => p.pis || 0)), bad = x => x === "dupli" && (S.need < 5 || m + 2 >= S.need) || pack2(x) && (m + 1 >= S.need || !S.round || pack2(S.tw)); /* nakon mini-igre uvijek dođe lov */ let L = this.lru(TWIST_IDS.filter(x => x !== S.tw && !bad(x))); const nw = L.filter(x => !this.twp?.has(x)); if (nw.length) L = nw.length >= n ? nw : [...nw, ...L.filter(x => !nw.includes(x))].slice(0, n); L = L.slice(0, n > 1 ? n + 2 : 1); for (let i = L.length - 1; i > 0; i--) { const j = this.R() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } const w = this.opt.want; return (w && w !== S.tw && !bad(w) ? [w, ...L.filter(x => x !== w)] : L).slice(0, n); }
  // iznenađenja od onoga koje se najdulje nije igralo, i kroz prijašnje mečeve (opt.sd: već odigrana, zadnje na kraju)
  lru(L) { const D = this.sd ??= [...this.opt.sd || []], w = new Map(L.map(x => [x, D.lastIndexOf(x) + this.R() * .9])); return [...L].sort((a, b) => w.get(a) - w.get(b)); }
  sd6(tw) { if (tw) (this.twp ??= new Set()).add(tw); if (tw && tw === this.opt.want) this.opt.want = ""; if (tw) this.sd = [...(this.sd || this.opt.sd || []).filter(x => x !== tw), tw]; }
  // iznenađenje u rundi n (opt.sur: redni broj meča). Novi igrači imaju jedno po meču, u 3. rundi; ostali u svakoj parnoj. Isto se u meču ne ponovi, a prvo je naizmjence jato i bomba
  sur(n) {
    const S = this.S, k = this.opt.sur, old = (this.opt.exp || 0) > 1, at = old ? 2 : 3, i = (n - at) / 2; if (k === undefined || i < 0 || i % 1 || i && !old) return "";
    const tm = S.mode === "vrijeme", P = Object.values(S.players), end = tm ? P.some(p => mpOf(S.goal - (p.vr || 0))) : Math.max(...P.map(p => p.pis || 0)) + 1 >= S.need, L = (old ? tm ? SUR.filter(x => x !== "dupli") : SUR : SUR1).filter(x => x !== S.tw && !(pack2(x) && end) && !(x === "dupli" && Math.max(...P.map(p => p.pis || 0)) + 2 > S.need)); // jato i bomba ne mogu odlučiti meč
    if (i === 0 && typeof k === "string") return k; const U = old ? [] : L.filter(x => !(this.opt.sd || []).includes(x)).slice(0, 4); /* nov igrač: bilo koje od prva četiri koja još nije vidio */ return U.length ? U[this.R() * U.length | 0] : this.lru(L)[0];
  }
  // iznenađenje koje čeka u idućem meču: cijela nova runda, i to ona koja se najdulje nije igrala
  peek() { return this.S.les || this.opt.sur === undefined && !this.opt.party ? "" : this.lru((this.opt.party ? TWIST_IDS : (this.opt.exp || 0) > 0 ? SUR : SUR1).filter(x => pack2(x) || x === "disko"))[0]; }
  // zlatne mrvice na tlu, svaka na svojoj strani trga (ostatak nose lovci na leđima); najbliža je par koraka od goluba
  crumbs(c, b, near = 4.5) {
    const S = this.S, N = S.les ? RND.need : PEREC.cr; let best = null, top = -1e9;
    for (let k = 0; k < 40 && top < -1; k++) {
      const L = []; for (let j = 0; j < 40 && L.length < N; j++) { const a = this.R() * 6.283, d = 2 + this.R() * 8, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = birdFloor({ x, y: 1.5, z }); if (y < -1 || y > 1.4 || L.some(p => Math.hypot(p.x - x, p.z - z) < RND.gap - k * .06) || !flat(x, z, 1.1, y) || hitBox(x, y + .02, z)) continue; L.push({ x: r1(x), y: r1(y), z: r1(z), e: 0 }); }
      if (L.length < N) continue; const v = -Math.abs(Math.min(...L.map(p => hyp(p, b))) - near); if (v > top) { top = v; best = L; }
    }
    S.cr = best || c.H.slice(0, N).map(h => ({ x: r1(h.x), y: h.y, z: r1(h.z), e: 0 }));
  }

  // ---------------- 2. traženje ----------------
  // tko je na korak do pobjede u Longest pigeon, nema se više gdje skriti: odmah leti, a što mu manje nedostaje, to ima manje srca
  open6() { const S = this.S, t = S.t; S.ph = "hide"; this.hT = t; this.fl = null; S.hg = r1(t + RND.growl[0]); S.pe = r1(t + (this.hideT ?? RND.hide)); this.ft = t + RND.fan[0]; if (pack2(S.tw)) return this.hot0(); for (const id in S.players) S.players[id].cd.boo = r1(t + .5); if (S.mp) { S.rl = S.mp; for (const id of this.hunters()) S.fz = { ...S.fz, [S.players[id].pl]: 1 }; return this.chase("mp"); } const go = S.tw === "disko" ? Disco.start(this, arenas(S.q)[S.ar]) : null; this.tony0(); this.emit({ k: "trazi", tn: S.tn, s: r1(S.pe - t), hg: S.hg, cb: .5, go }); }
  // skupina iz jata potrči prema jednoj od preostalih mrvica: zaklon za igračeva goluba
  group(ci) {
    const S = this.S, H = ci === undefined && !S.les && this.R() < PEREC.grp ? this.hunters().filter(id => { const h = this.P[id]; return id !== this.gh && hasPz(S, id) && h.ground && !h.launch && !h.ride && !(h.mob > 0 || h.fall > 0) && Math.hypot(h.vx || 0, h.vz || 0) < 1.2; }) : [];
    if (H.length) { const h = this.P[this.gh = H[this.R() * H.length | 0]], x = h.x + Math.sin(h.yaw) * 1.5, z = h.z + Math.cos(h.yaw) * 1.5, y = birdFloor({ x, y: h.y + .5, z }), f = Math.abs(y - h.y) < .4 && !hitBox(x, y + .02, z) && this.trek({ x: r1(x), y: r1(y), z: r1(z) }, -1); if (f) return f; }
    const L = S.cr.map((q, i) => ({ q, i })).filter(e => !e.q.e), pick = ci !== undefined ? L.find(e => e.i === ci) : L.filter(e => L.length < 2 || e.i !== this.gi)[this.R() * Math.max(1, L.length - (L.length > 1 && L.some(e => e.i === this.gi) ? 1 : 0)) | 0]; if (!pick) return null; this.gi = pick.i; return this.trek(pick.q, pick.i);
  }
  // nekoliko golubova iz jata otrči do točke q i ondje kljuca
  trek(q, i) {
    const S = this.S, t = S.t, H = [], o = {};
    for (let j = 0; j < COMMON_N; j++) { if (S.away[j] || S.tn?.i === j || S.fan.some(f => f.n.includes(j)) || commonAt(j, t, S.away, o) !== 0 || Math.abs(o.y - q.y) > .5) continue; const d = hyp(o, q); if (d > 1.2 && d < 15 && this.way(o, q.x, q.z)) H.push([d + this.R() * 6, j]); }
    const n = RND.grp[0] + (this.R() * (RND.grp[1] - RND.grp[0] + 1) | 0), f = { x: q.x, y: q.y, z: q.z, t: r1(t), u: r1(t + lerp(RND.stay[0], RND.stay[1], this.R())), w: .25, n: H.sort((a, b) => a[0] - b[0]).slice(0, n).map(h => h[1]), c: i }; if (f.n.length < 2) return null; S.fan.push(f); this.emit({ k: "trka", f }); return f;
  }
  hide(b, dt) {
    const S = this.S, t = S.t; if (this.nx7) { if (t < S.calm) return this.calm7(b, dt); this.nx7 = 0; return this.open7(); } if (S.fan.length) S.fan = S.fan.filter(f => t < f.u + 9);
    if (S.tw === "stuc") {
      const hu = !S.players[this.pid].bot; if (this.hicN !== this.hicT && t > this.hicT - HIC.d) { this.hicT = Math.max(this.hicT, t + HIC.d * .85); this.hicN = this.hicT; this.hicO = hu ? 0 : this.R() < lerp(HIC.bot[0], HIC.bot[1], Math.min(1, this.kk(this.pid))) ? 1 : 0; if (hu) this.emit({ k: "stuca", u: +this.hicT.toFixed(2), d: HIC.d }); }
      if (t > this.hicT + (hu ? HIC.wait : 0)) { const ok = this.hicO; this.hicT = t + 3.4 + this.R() * 2.4; if (!ok) this.hicC = (this.hicC || 0) + 1; if (!ok) this.emit({ k: "stuc", x: r1(b.x), y: r1(b.y), z: r1(b.z) }); }
    }
    // gladan golub: tko dugo ne pojede mrvicu, njemu zakruli trbuh i svi ga čuju
    if (t > S.hg && !this.full && !S.les && S.tw !== "stuc") { S.hg = r1(t + RND.growl[2]); this.coo = (this.coo || 0) + 1; this.emit({ k: "stuc", v: 2, id: this.pid, hg: S.hg, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); }
    if (S.dk) { this.fool(b, dt); return Disco.tick(this); } if (S.hat) this.head(b); if (S.ph !== "hide") return; this.fool(b, dt);
    if (S.sus && t > S.sus.u && !this.ring) S.sus = null; if (this.ring && t > this.ring.t) this.clue(b);
    if (t > this.ft) { this.ft = t + lerp(RND.fan[1], RND.fan[2], this.R()); this.group(); }
    if (this.bw && t > this.bw.u) this.busted(b);
    if (this.full) { if (t >= S.pe) { this.full = 0; this.chase("burp"); } return; }
    if (t >= S.pe || !S.les && !S.hat && coverN(S) <= STRIP.min) return this.chase("time"); this.nibble(b, dt); this.pocket(b, dt); if (!S.les && !S.hat && !this.full && t > Math.max(this.hT, this.nom?.t || 0) + PEREC.more && !S.cr.some(q => !q.e)) this.crumb1(b);
  }
  // još jedna mrvica nekoliko koraka od goluba, da nitko ne ostane bez cilja kad se lovci stalno okreću
  crumb1(b) {
    const S = this.S, c = S.circ || b; for (let k = 0; k < 40; k++) { const a = this.R() * 6.283, d = 3.5 + this.R() * 3.5, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d, y = birdFloor({ x, y: 1.5, z }); if (y < -1 || y > 1.4 || Math.hypot(x - c.x, z - c.z) > 11 || !flat(x, z, 1.1, y) || hitBox(x, y + .02, z)) continue; S.cr = [...S.cr, { x: r1(x), y: r1(y), z: r1(z), e: 0 }]; return; }
  }
  // stoji lovcu iza leđa dovoljno dugo: perec je njegov
  pocket(b, dt) {
    const S = this.S, id = this.full ? null : pocketAt(S, this.P, b); if (!id) { this.pzw = null; return; } if (this.pzw?.id !== id) this.pzw = { id, s: 0 }; if ((this.pzw.s += dt) < PEREC.T) return; this.pzw = null; this.et = 0; this.lift(id, b);
  }
  // žrtva odmah zna da je pokradena, a svi golubovi oko nje postanu sumnjivi
  lift(id, b) {
    const S = this.S, t = S.t, h = this.P[id], V = S.players[id], o = {}, A = [], B = this.br[id]; S.pz = { ...S.pz, [V.pl]: r1(t) }; const P = S.players[this.pid]; P.perec = (P.perec || 0) + 1; V.okrad = (V.okrad || 0) + 1;
    for (let i = 0; i < COMMON_N; i++) if (S.tn?.i !== i && commonAt(i, t, S.away, o) === 0 && Math.abs(o.y - h.y) < 1.2) A.push([hyp(o, h), i]); A.sort((x, y) => x[0] - y[0]); let L = A.filter(a => a[0] < PEREC.sr).slice(0, PEREC.sus); if (L.length < 3) L = A.slice(0, 3).filter(a => a[0] < PEREC.sr2);
    if (L.length) { S.sus = { t: r1(t), u: r1(t + PEREC.su), L: this.both(L.map(a => a[1])) }; if (B) { B.tg = B.wu = null; B.nx = t + 1.2; B.rob = S.sus.t; } } this.gain({ x: r1(b.x), y: r1(b.y - BR), z: r1(b.z) }, -1, id);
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
  gain(q, i, pz) {
    const S = this.S, t = S.t, P = S.players[this.pid]; if (i >= 0) q.e = r1(t); S.eat++; S.hg = S.fd = r1(t + RND.growl[1]); P.njam = (P.njam || 0) + 1; if (i >= 0) for (const f of S.fan) if (f.c === i) f.u = r1(Math.min(f.u, t + .5 + this.R() * .9)); if (i >= 0 || pz) this.nom = { t, x: q.x, z: q.z };
    this.emit({ k: "njam", id: this.pid, i, n: S.eat, hg: S.hg, x: q.x, y: q.y, z: q.z, hd: S.hat?.id, ...(pz ? { pz, sus: S.sus } : {}) }); if (S.eat >= RND.need) { this.full = 1; S.pe = r1(t + .5); }
  }
  // ---- golub na lovčevoj glavi ----
  // smije skočiti na glavu lovcu koji mu priđe: svake dvije sekunde jedno srce, a vide ga svi osim onoga tko ga nosi. BOO! tog lovca ga istjera, a ostali ga mogu skinuti hicem
  mount(id) {
    const S = this.S, t = S.t, b = this.bird(), h = this.P[id], bot = this.br[this.pid]; if (S.ph !== "hide" || S.wait || S.dk || calm(S) || S.les && S.les.n !== "head" || S.hat || this.full || t < this.hatT || !h || id === this.pid || !b.perched || h.fall > 0 || h.mob > 0 || h.launch || !h.ground || hyp(h, b) > TOP.r + (bot ? 0 : TOP.lag) || Math.abs(h.y + BR - b.y) > 1.6 && b.perched !== 3) return;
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
    const S = this.S, t = S.t, me = S.players[id], p = this.P[id], b = this.bird(); if (S.ph !== "hide" || S.wait || S.dk || calm(S) || me.role === "golub" || t < (me.cd.boo || 0) - .2 || p.fall > 0 || p.mob > 0 || p.launch) return;
    for (const k in S.players) S.players[k].cd.boo = Math.max(S.players[k].cd.boo || 0, r1(t + (k === id ? BOO.cd : BOO.all))); me.boo = (me.boo || 0) + 1; if (S.hat?.id === id) { me.nasao = (me.nasao || 0) + 1; this.emit({ k: "boo", id, x: r1(p.x), y: r1(p.y), z: r1(p.z), t: r1(t + BOO.w), n: 0, m: 0, in: 0, hd: 1 }); return this.chase("head", id); } const N = S.boo = { x: r1(p.x), y: r1(p.y), z: r1(p.z), t: r1(t + BOO.w), r: this.booR || BOO.r, o: id }, L = []; for (let i = 0; i < COMMON_N; i++) if (S.tn?.i !== i && commonAt(i, t, S.away, O) === 0 && inBoo(N, O)) L.push(i); const n = L.length, J = L.slice();
    const f = { x: b.x, y: b.y - BR, z: b.z }, inn = b.act && b.perched === 1 && inBoo(N, f); this.bw = inn ? { u: t + BOO.win + hyp(b, p) * BOO.v + (this.br[this.pid] ? 0 : .15), id } : null; const far = hyp(b, p);  this.ring = { t: t + (inn ? BOO.win + far * BOO.v + .15 : .6), id, in: inn ? 1 : 0, J, x: N.x, y: N.y, z: N.z }; let aw; if (!inn && !S.les) { aw = {}; for (const i of J) { commonAt(i, t, S.away, O); aw[i] = { a: r1(N.t + hyp(O, N) * BOO.v + this.R() * .1), b: r1(t + lerp(BOO.back[0], BOO.back[1], this.R())) }; } Object.assign(S.away, aw); } this.emit({ k: "boo", id, x: N.x, y: N.y, z: N.z, t: N.t, n, m: 0, in: inn ? 1 : 0, aw });
  }
  // BOO! uvijek nešto kaže. Nije među njima: svi iz kruga odlete, pa se poslije vrate. Među njima je: samo poskoče, nekoliko ih ostane pod upitnikom, a ostali odlete
  // novi trag se zbroji sa starim: sumnjivi ostaju samo oni koji su u oba (najmanje dva uz pravoga)
  both(L) { const S = this.S, q = S.sus && S.t < S.sus.u ? S.sus.L : null; if (!q || S.les) return L; const a = L.filter(i => q.includes(i)), r = L.filter(i => !q.includes(i)); while (a.length < 2 && r.length) a.push(r.shift()); return a; }
  clue(b) {
    const S = this.S, t = S.t, N = this.ring, at = { x: N.x, y: N.y, z: N.z }, aw = {}; this.ring = null; if (S.hat) return this.emit({ k: "krug", id: N.id, in: 0, hd: 1, ...at });
    if (!N.in) return this.emit({ k: "krug", id: N.id, in: 0, n: N.J.length, ...at });
    const L = this.both(N.J.filter(i => commonAt(i, t, S.away, O) === 0)); while (L.length > BOO.sus) aw[L.splice(this.R() * L.length | 0, 1)[0]] = { a: r1(t + this.R() * .3), b: r1(t + lerp(BOO.back[0], BOO.back[1], this.R())) }; Object.assign(S.away, aw); S.sus = { t: r1(t), u: r1(t + BOO.su), L };
    const P = S.players[N.id]; if (P) P.trag = (P.trag || 0) + 1; this.emit({ k: "krug", id: N.id, in: 1, aw, sus: S.sus, ...at });
  }
  // nije poskočio na vrijeme: nad njim stoji crveni uskličnik
  busted(b, one = 0) { const S = this.S, t = S.t, id = this.bw.id; this.bw = this.ring = null; if (S.ph !== "hide") return; S.sus = null; S.red = { t: r1(t), u: r1(t + RND.red) }; const P = S.players[id]; if (P && P.role !== "golub") P.nasao = (P.nasao || 0) + 1; this.emit({ k: "odao", id, one, x: r1(b.x), y: r1(b.y), z: r1(b.z), s: RND.red }); }
  // cinkaroš: oguljeni golub krilom pokaže na pravoga, i kad taj sjedi nekome na glavi. Izdaleka pokazuje grublje, a svaki lovac ima najviše jednoga odjednom
  tells(id, o, all = 0) {
    const S = this.S, t = S.t, b = this.bird(), G = this.snT ??= {}; if (S.dk || !all && (t < (G[id] || 0) || !S.les && t < (this.snA || 0) && this.snA - t < 9)) return; G[id] = t + SNITCH.gap; this.snA = t + SNITCH.all; const x = b.x - o.x, z = b.z - o.z, d = Math.hypot(x, z), a = Math.atan2(-x, -z) + (this.R() * 2 - 1) * lerp(SNITCH.err[0], SNITCH.err[1], clamp(d / SNITCH.far, 0, 1)); this.cl = { t, x: o.x, z: o.z, a, d, id }; const h = this.P[id], e = wrap(a - Math.atan2(-(o.x - h.x), -(o.z - h.z))); return [+a.toFixed(2), r1(d), d < 3 ? "b" : Math.abs(e) < .6 ? "d" : Math.abs(e) > 2.45 ? "n" : e > 0 ? "l" : "r"]; // kamo gledano od strijelca: blizu, dalje, natrag, lijevo, desno
  }
  // pogođen je običan golub: ostane bez perja i pobjegne, pa je jato manje za jednoga. Pucati se smije bez kazne; tek se pokoji vrati i ošamari strijelca
  wrongBird(id, i, dg = 0) {
    const S = this.S, t = S.t, o = {}; if (S.ph !== "hide" || calm(S) || !(i >= 0 && i < COMMON_N) || commonAt(i, t, S.away, o) === 2) return; if (S.tn?.i === i) return this.tony(id, dg); S.away[i] = { a: t, b: t + 90, k: 1 }; const Q = S.players[id], h = this.P[id]; Q.krivo++; this.fo(Q.pl).k++; if (S.sus?.L.includes(i)) S.sus = { ...S.sus, L: S.sus.L.filter(k => k !== i) }; this.emit({ k: "krivi", id, i, dg, x: r1(o.x), y: r1(o.y + .3), z: r1(o.z), w: r1(o.yaw), s: [r1(h.x), r1(h.z)], pt: this.tells(id, o) });
    const n = Q.nap = (Q.nap || 0) + 1; if (t < (this.pun[id] || 0)) return; if (S.dk) { if (n % 3 === 0) { this.pun[id] = t + 5; this.rest(id, SWAP.mob); return this.mobOn(id); } } else if (n < STRIP.slap[0] || (n - STRIP.slap[0]) % STRIP.slap[1]) return;
    const T = r1(clamp(hyp(h, o) / OFFEND.v, OFFEND.T[0], OFFEND.T[1])), B = this.br[id]; Q.uvr = (Q.uvr || 0) + 1; this.pun[id] = t + T; if (B) { B.tg = B.wu = null; B.nx = t + T + OFFEND.lock + this.R() * .8; } this.emit({ k: "samar", id, i, pl: Q.pl, n: Q.uvr, T, x: r1(o.x), y: r1(o.y), z: r1(o.z) });
  }
  // „Big Tony”: golem golub sa zlatnim lancem. Tko ga pogodi, njega jato odnese; tko se skriva kraj njega, na miru je
  tony0() {
    const S = this.S, t = S.t, b = this.bird(), o = {}, F = typeof window !== "undefined" ? window.__tony : undefined; S.tn = null; if (S.les || S.dk || S.mp || F === 0 || F === undefined && (S.round < TONY.first || this.tnR === S.round - 1 && S.round > 2 || this.R() > TONY.p)) return;
    let k = -1, m = 1e9; for (let i = 0; i < COMMON_N; i++) if (commonAt(i, t, S.away, o) === 0 && !S.fan.some(f => f.n.includes(i))) { const d = hyp(o, b), c = Math.abs(d - 4.5) + Math.max(0, hyp(o, S.circ || b) - 8) * 2 + this.R() * 1.5; if (d > 2 && c < m) { m = c; k = i; } } if (k < 0) return; this.tnR = S.round; S.tn = { i: k, t: -9, w: 0 };
  }
  tonyP(o = {}) { const T = this.S.tn; return T && commonAt(T.i, this.S.t, this.S.away, o) === 0 ? o : null; }
  tony(id, dg = 0) {
    const S = this.S, t = S.t, T = S.tn, h = this.P[id], o = this.tonyP(), Q = S.players[id]; if (!o || !h || t < T.t + TONY.ok) return; Q.tony = (Q.tony || 0) + 1; const w = r1(Math.atan2(-(h.x - o.x), -(h.z - o.z)) * 10) / 10; S.tn = { i: T.i, t: r1(t), w }; const po = { a: t, u: r1(t + 3.4), k: 0 }; S.po = { ...S.po, [T.i]: po }; const B = this.br[id]; if (B) { B.tg = B.wu = null; B.nx = t + 3; }
    this.emit({ k: "tony", id, dg, tn: S.tn, po, x: r1(o.x), y: r1(o.y), z: r1(o.z) }); later(this, TONY.look, () => { if (S.tn?.i === T.i && S.ph === "hide") this.carry6(id); });
  }
  // jato ga digne u zrak i ispusti negdje drugdje
  carry6(id) {
    const S = this.S; this.pun[id] = S.t + 5; this.rest(id, RIDE.s + 1);
    later(this, .35, () => { const h = this.P[id]; if (S.end || S.ph !== "hide" || !h || h.launch || h.ride) return; const c = arenas(S.q)[S.ar], C = [r1(c.x), r1(floorAt(h.x, h.z, h.y + .3)), r1(c.z), SWAP.r + 1]; if (this.br[id]) { h.ride = rideOf(C); h.mob = RIDE.s; h.fall = 0; } { const q = S.players[id]; q.let = (q.let || 0) + 1; } this.emit({ k: "nosi", id, x: h.x, y: h.y, z: h.z, s: RIDE.s, c: C }); });
  }

  // igrač koji je upravo bio na podu ima nekoliko sekundi mira: ne ruše ga ni izmet, ni tuđi skok, ni zalutali metak
  trip(id, how, s, fk, vx, vy, vz, by, force) { const S = this.S, pl = S.players[id]?.pl; if (!this.br[id] && !S.hot && !S.les && S.t < ((this.dnT ??= {})[pl] || 0)) return false; if (!super.trip(id, how, s, fk, vx, vy, vz, by, force)) return false; this.rest(id, s); return true; }
  rest(id, s) { const P = this.S.players[id]; if (P) (this.dnT ??= {})[P.pl] = this.S.t + s + BONK.hu; }

  // jato ga je ispustilo: tko je ispod njega padne, a skriveni golub je otkriven
  dropOn(id, x, y, z, mo) {
    const S = this.S, t = S.t, b = this.bird(), P = S.players[id]; if (!P || P.role === "golub" || S.end || S.wait || S.ph !== "hide" && S.ph !== "race") return; let n = 0, hd = 0;
    for (const o of this.hunters()) { const h = this.P[o]; if (o === id || h.ride || h.launch || Math.hypot(h.x - x, h.z - z) > RIDE.r || Math.abs(h.y - y) > 2.2) continue; const dx = h.x - x, dz = h.z - z, l = Math.hypot(dx, dz) || 1; if (S.hat?.id === o) hd = 1; if (this.trip(o, "skok", 1, 1, dx / l * 4, 4, dz / l * 4, id, true)) { this.fell[o] = t + 1 + BONK.imm; P.bonk = (P.bonk || 0) + 1; n++; } }
    if (n) P.skok = (P.skok || 0) + 1; if (mo && !n) return; this.emit({ k: "tres", id, x: r1(x), y: r1(y), z: r1(z), n }); if (S.ph === "hide" && !calm(S) && !(S.lap?.id === id && t < S.lap.u + 1.6) && b.act && (hd || b.perched === 1 && Math.hypot(b.x - x, b.z - z) < RIDE.r)) { this.jmp = 1; this.steal(id, "skok"); this.jmp = 0; }
  }

  // tko u skoku dohvati goluba, uhvatio ga je golim rukama i odmah je u njemu; r: javio je igrač sa svojeg ekrana
  grab(id, r) { const S = this.S, p = this.P[id], b = this.bird(), lp = p.fk === 4 && p.fall > 0; if (S.ph !== "race" || S.hot || S.tw !== "mjesec" && !lp && !(this.lp?.[id] && r) || !r && !lp && (p.ground || p.fall > 0) || (lp && !r ? reach(p, b) > LEAP.r : Math.hypot(b.x - p.x, b.y - p.y - MOON.y, b.z - p.z) > (r || MOON.r))) return false; return this.steal(id, "skok"); }
  // netko je skočio za golubom: svi ga čuju, golub ima trenutak za okret, a kad je u tome čovjek, vrijeme se na tren uspori
  calm6() { return lerp(RND.calm6[0], RND.calm6[1], clamp((this.k - 1) / .8, 0, 1)); } // koliko nakon uzleta ili krađe igrača nitko ne dira
  one6(k) { return (this.s1 || 0) + RIV.one[2] * clamp((k - RIV.one[0]) / (RIV.one[1] - RIV.one[0]), 0, 1); } // kad smije stići idući napad na računalnog goluba
  gap6(k) { return k < 1 ? lerp(RND.gap6[0], RND.gap6[1], k) : lerp(RND.gap6[1], RND.gap6[2], clamp((k - 1) / .8, 0, 1.25)); } // razmak dva napada na igrača
  // „Bare hands”: skok na goluba u jatu; ako pod rukama nije bilo nikoga, čuje se samo pljusak
  flop7(id, T) {
    const S = this.S, t = S.t, h = this.P[id], F = this.fp7 ??= {}; if (!bare(S) || S.ph !== "hide" || S.wait || id === this.pid || t < (F[id]?.t ?? -9) + .5) return; T = clamp(+T || .35, .1, .8); const q = F[id] = { t, hit: 0 }, P = S.players[id]; P.skoc = (P.skoc || 0) + 1; this.emit({ k: "skoci", id, T: r1(T), ok: 0, w: 0, h: 1, x: r1(h.x), y: r1(h.y), z: r1(h.z) });
    later(this, T + .16, () => { const o = this.P[id]; if (S.end || S.ph !== "hide" || F[id] !== q || q.hit || !o) return; P.ploc = (P.ploc || 0) + 1; this.emit({ k: "flop", id, x: r1(o.x), y: r1(o.y), z: r1(o.z) }); });
  }
  leapt(id, T, ok, w, ld, tr) {
    if (this.S.ph === "hide") return this.flop7(id, T);
    const F = ld && ld !== id && ld !== this.pid && this.S.players[ld] && !this.S.hot ? this.P[ld] : null, lad = F && !(F.fall > 0) && !F.launch && !F.ride && Math.hypot(F.x - this.P[id].x, F.z - this.P[id].z) < 4.5 ? ld : 0, S = this.S, t = S.t, h = this.P[id]; if (S.ph !== "race" || S.hot && !turned(S, id) || S.end || id === this.pid || t < ((this.lpC ??= {})[id] || 0)) return; this.lpC[id] = t + .6; tr = S.fin?.T?.[tr - 1] ? tr | 0 : 0; T = clamp(+T || .3, .1, tr ? 1.6 : 1); const P = S.players[id], hum = !P.bot || !S.players[this.pid].bot; P.skoc = (P.skoc || 0) + 1; (this.lp ??= {})[id] = { t, T, m: 99, o: 0, b: lad ? { [lad]: 1 } : {}, g: 0, ld: lad, tr };
    if (tr) P.trm = (P.trm || 0) + 1; if (ok && hum && !tr && t > (this.lpS || 0) && !(S.slow && t < S.slow.u)) { this.lpS = t + LEAP.again; S.slow = { k: LEAP.slow[0], u: r1(t + Math.min(T, LEAP.slow[1])) }; } this.emit({ k: "skoci", id, T: r1(T), ok: ok ? 1 : 0, w: w || 0, slow: S.slow, x: r1(h.x), y: r1(h.y), z: r1(h.z), ld: lad, ...(tr ? { tr } : {}) });
    if (lad) { P.ljes = (P.ljes || 0) + 1; const l = Math.hypot(h.vx, h.vz) || 1; if (this.trip(lad, "ljestve", .8, 1, -h.vx / l * 1.5, 1.5, -h.vz / l * 1.5, id)) this.fell[lad] = t + .8 + BONK.imm; } /* prijatelj je poslužio kao stepenica */
  }
  // trampolin bez goluba na dohvatu: samo skok naprijed
  hopped(id, i) { const S = this.S, q = S.fin?.T?.[i |= 0], h = this.P[id]; if (!q || S.ph !== "race" || S.t < ((this.lpC ??= {})[id] || 0)) return; this.lpC[id] = S.t + .5; this.emit({ k: "boing", id, i, x: q[0], y: r1(h.y), z: q[1] }); }
  // skokovi u zraku: za koliko je tko promašio, na koga je naletio i komu se golub izmaknuo okretom
  leaps6(b) {
    const S = this.S, t = S.t; for (const id in this.lp || {}) {
      const q = this.lp[id], h = this.P[id]; if (!h || id === this.pid || t > q.t + 3) { delete this.lp[id]; continue; } if (!(h.fk === 4 && h.fall > 0)) { if (t > q.t + .4) delete this.lp[id]; continue; }
      if (!q.g) { q.m = Math.min(q.m, reach(h, b)); if (q.m < 2.4 && S.rol && !S.rol.k && t < Math.max(S.rol.u, S.safe) + .1 && S.rol.t > q.t - .6) q.o = 1; }
      const v = Math.hypot(h.vx, h.vz); if (v > 4) for (const o of this.hunters()) { const p = this.P[o]; if (o === id || q.b[o] || p.fall > 0 || p.launch || p.ride || Math.abs(p.y - h.y) > 1.5 || Math.hypot(p.x - h.x - h.vx / v * .6, p.z - h.z - h.vz / v * .6) > .9) continue; q.b[o] = 1; if (this.trip(o, "skok", .8, 1, h.vx * .6, 4, h.vz * .6, id)) { const P = S.players[id]; P.bonk = (P.bonk || 0) + 1; this.fell[o] = t + .8 + BONK.imm; } }
      if (h.ground && t > q.t + .15 && !q.g && this.gr6?.by !== id) { /* dotaknuo te je, pa se tek čeka tvoj okret: to nije promašaj */ q.g = 1; const P = S.players[id]; P.ploc = (P.ploc || 0) + 1; this.emit({ k: "pljusak", id, m: r1(q.m), o: q.o, x: r1(h.x), y: r1(h.y), z: r1(h.z), vx: r1(h.vx), vz: r1(h.vz) }); }
    }
  }

  // ---------------- 3. potjera ----------------
  // jato odleti na idući trg, gdje čeka teta Ruža, a golub ostane sam. how: burp (pojeo je sve), time (isteklo vrijeme), hit (pogođen u jatu)
  // prednost goluba u pismima: 1 i više vodi, -1 jako zaostaje, 0 inače
  lead6() { const S = this.S; if (S.mode === "vrijeme" || S.les) return 0; const P = S.players[this.pid], m = Math.max(...Object.values(S.players).filter(q => q !== P).map(q => q.pis || 0)), d = (P.pis || 0) - m; return d > 0 ? Math.min(d, LEAD.max) : d < -1 ? -1 : 0; }
  leadK() { const d = this.lead6(); return d > 0 ? 1 + LEAD.k * d : d < 0 ? LEAD.b : 1; }
  leave6(b) {
    const S = this.S, t = S.t, U = this.used.slice(-3), all = (d0, d1) => W.QUARTERS.flatMap((_, q) => arenas(q).map((c, a) => ({ q, a, D: Math.hypot(c.x - b.x, c.z - b.z) }))).filter(k => k.D > d0 && k.D < d1); let L = next4(S.q, S.ar); const ld = this.leadK(); if (ld > 1) L = [...L, ...all(40, 80 * ld).filter(k => !L.some(o => o.q === k.q && o.a === k.a))]; if (!L.length) L = all(34, 90); if (!L.length) L = all(20, 400).sort((x, y) => x.D - y.D).slice(0, 3);
    const G = L.map(k => { const c = arenas(k.q)[k.a]; return { ...k, l: rlen(route(b.x, b.z, c.x, c.z)), old: U.includes(k.q + "." + k.a) }; }), ok = G.filter(k => !k.old && k.l >= RACE.d[0] + 6 && k.l < (RACE.d[1] + 8) * Math.max(1, ld)), N = this.fav ? this.fav(ok.length ? ok : G) : ok.length && ld !== 1 ? ok.sort((x, y) => Math.abs(x.l - LEAD.d * ld) - Math.abs(y.l - LEAD.d * ld))[0] : ok.length ? ok[this.R() * ok.length | 0] : G.sort((x, y) => Math.abs(x.l - 65) + x.old * 30 - Math.abs(y.l - 65) - y.old * 30)[0];
    b.low = 0; this.ring = null; this.gr6 = null; S.q0 = S.q; S.ar0 = S.ar; S.q = N.q; S.ar = N.a; S.qt = r1(t); S.away = {}; S.fan = []; S.boo = S.sus = S.circ = S.red = null; this.bw = null; this.camp = {}; this.used.push(N.q + "." + N.a); setQ(S); for (const id in this.P) if (this.br[id] && !this.P[id].ride) this.P[id].mob = 0; this.kr = .5 + this.R(); /* neka potjera je lakša, neka teža */
    const r = this.roseAt(arenas(N.q)[N.a]), P = route(b.x, b.z, r.x, r.z), l = rlen(P), T = r1(l / RACE.v[1] * RACE.time[0] + RACE.time[1]); S.ph = "race"; S.roundT = 0; S.fin = { c: 1, x: r.x, y: r.y, z: r.z, t: r1(t), u: r1(t + T), h: 0, n: 0, g: 0, rom: S.tw === "rom" ? 1 : 0, ld: this.lead6(), P: P.map(q => [r1(q[0]), r1(q[1])]) }; S.pe = S.fin.u; S.reveal = t + .3; if (S.tw === "div") S.ev = ["div"]; if (S.tw !== "rom" && this.hopsOk()) { const L = hopsOn(P, () => this.R()); if (L.length) { S.fin.T = L; this.hpN = (this.hpN || 0) + 1; } }
    return { q: S.q, q0: S.q0, qt: S.qt, ar: S.ar, ar0: S.ar0, F: S.fin };
  }
  // trampolini na putu: ne u satu, ne u prvoj potjeri novog igrača i ne svaki put, da potjere ne budu iste; prva prilika uvijek
  hopsOk() { const S = this.S, f = globalThis.__hops; if (f !== undefined) return !!f && !S.les && !shutS(S); return !S.les && !shutS(S) && S.tw !== "mjesec" && !pack2(S.tw) && S.round > ((this.opt.exp || 0) > 0 ? 0 : 1) && (!this.hpN || this.opt.hop || S.tw === "ruke" || this.R() < HOPS.odds); }
  // golub smije krenuti kad sam odluči, čim je pojeo prvu mrvicu; a kad ga prepoznaju, i odmah
  go6() { const S = this.S; if (S.ph !== "hide" || S.wait || calm(S) || S.les || this.full || (S.dk ? S.dk.r < RND.lv && !S.dk.ms.length : S.eat < RND.lv && !S.red)) return; const P = S.players[this.pid]; P.sam = (P.sam || 0) + 1; this.chase("sam"); }
  fly(b, k = 1) { const F = this.S.fin; if (!this.br[this.pid]) return; flush(b); b.yaw = Math.atan2(-(F.P[1][0] - b.x), -(F.P[1][1] - b.z)); b.en = 100; b.cs = 0; if (k) b.turbo = .5; }
  chase(how, by) { const S = this.S, t = S.t, b = this.bird(), q = S.hat; if (S.ph !== "hide") return; if (S.dk) { S.eat = S.dk.r; S.dk = { ...S.dk, u: Math.min(S.dk.u, r1(t)) }; S.ev = []; } if (how !== "mp") this.tale(how, by); S.hat = null; const go = this.leave6(b); if (how !== "mp") S.rl = Math.min(ROLL.max, ROLL.base + S.eat + (S.players[this.pid].bot && this.kk(this.pid) > 1.2 ? ROLL.str : 0)); if (S.tw === "div" || S.tw === "goli") S.rl++; if (S.tw === "goli") { S.nk = 1; S.fz = Object.fromEntries(Object.values(S.players).map(p => [p.pl, 1])); } this.tk = 0; if (shutS(S)) Object.assign(S.fin, { sh: 1, g: 65535 }); const du = this.due7(); this.swT = t + (S.fin.sh ? 2.2 : RND.hold0); this.nx = t + this.calm6(); this.spin6(RND.air[0], 1); S.slow = { k: RND.slow[0], u: r1(t + RND.slow[1]) }; this.fly(b, 0); this.emit({ k: "utrka", how, by, id: this.pid, x: r1(b.x), y: r1(b.y), z: r1(b.z), ...go, s: r1(S.fin.u - t), sf: S.safe, rl: S.rl, rol: S.rol, fz: S.fz, du: du.length ? du : undefined, nk: S.nk, slow: S.slow, hd: q?.id, hs: q ? r1(t - q.t) : 0, jp: this.jmp || 0 }); }
  // golub se vrti s sekundi, a sf sekundi ga nitko ne može ni pogoditi ni uhvatiti; k: 0 okret, 1 polijetanje, 2 krađa, 3 pogodak
  spin6(s, k, side, sf = s) { const S = this.S, t = S.t; S.safe = r1(Math.max(S.safe > 1e8 ? 0 : S.safe, t + sf)); S.rol = { t: r1(t), u: r1(t + s), s: side || (this.R() < .5 ? 1 : -1), k }; }
  // hitac u mjehur: skrati ga, a kad mu ponestane vremena mjehur pukne
  popB(id, a) { const S = this.S, t = S.t, P = S.players[id]; if (!P || S.ph !== "race" || S.hot || S.end || id === this.pid || t >= S.safe || !(S.rol?.k > 0) || t < ((this.pbT ??= {})[P.pl] || 0)) return; this.pbT[P.pl] = t + BUB.gap; S.safe = r1(Math.max(t, S.rol.t + (S.rol.k === 3 ? 0 : BUB.min), S.safe - BUB.hit)); if (S.safe <= t + .08) S.safe = r1(t); this.emit({ k: "mjeh", id, sf: S.safe, up: S.safe <= t ? 1 : 0, x: r1(a.x), y: r1(a.y), z: r1(a.z) }); }
  slowp(i) { const P = this.S.players[this.pid]; return P.bot ? 0 : Math.max((LATE[P.pl] || 0) * ROLL.ez[i], P.mic ? ROLL.mic[i] : 0); }
  wrn6() { const k = clamp(this.k - 1, 0, 1); return this.S.rl < 1 ? lerp(ROLL.lead[0], ROLL.lead[1], k) * (1 + (this.wj ?? .15)) + this.slowp(1) : lerp(ROLL.lead[2], ROLL.lead[3], k); } // koliko se prije udarca napad najavi
  pfw() { return +(Math.max(ROLL.pfm, ROLL.pf * ROLL.pfk ** (this.pfN || 0)) * lerp(1, ROLL.pfh, clamp((this.k - .9) / .9, 0, 1)) + this.slowp(0)).toFixed(2); } // jaki protivnici napadnu brže, pa je i pravi trenutak kraći
  roll(side) {
    const S = this.S, t = S.t, b = this.bird(), hu = !this.br[this.pid]; if (S.ph !== "race" || S.hot || !hu && S.rl < 1 || t < (this.dsh || 0)) return false; const lf = hu ? (this.ht6 ?? -9) - t : 9, gr = this.gr6, pf = lf > (gr ? -.45 : -.3) && lf < this.pfw() + .07 + (S.rl < 1 ? ROLL.er : 0) ? 1 : 0, mt = !pf && S.rl < 1 ? 1 : 0, k3 = hu ? 0 : clamp((this.kk(this.pid) - 1.3) / .8, 0, 1); const zr = S.rl < 1; this.dsh = t + (hu ? mt ? Math.max(ROLL.cd0, Math.min(1.8, lf + .25)) : ROLL.cd : lerp(ROLL.cdb, ROLL.cdb6, k3)) - .2; /* prerano: gumb je zaključan do udarca */ if (!zr) S.rl--; if (pf && zr) { { const w = S.players[this.pid]; if (!w.bot && LATE[w.pl]) LATE[w.pl] = Math.max(0, LATE[w.pl] - .5); } this.pfN = (this.pfN || 0) + 1; S.players[this.pid].savr = (S.players[this.pid].savr || 0) + 1; } this.dgN = 0; this.spin6(ROLL.s, 0, side < 0 ? -1 : 1, !hu ? lerp(ROLL.sfb, ROLL.sfb6, k3) : mt ? ROLL.sf0 : pf ? Math.max(ROLL.sf, lf + .25) : ROLL.sf); if (hu) { if (!mt) { /* tko je već krenuo, napadne odmah i promaši; jači znaju pričekati, ali onda kreću ispočetka i opet se najave */ for (const h of this.hunters()) { const q = this.br[h]; if (!q || !q.dw && !q.wu) continue; if (this.kk(h) > 1 && this.R() < .5) { q.dw = q.wu = null; continue; } if (q.dw) q.dw.t = Math.min(q.dw.t, t + .05); if (q.wu) q.wu.t = Math.min(q.wu.t, t + .12 + this.R() * .1); } this.at6 = Math.min(this.at6 || 0, t + .25); this.ht6 = -9; } this.wj = this.R() * .4; this.nx = Math.max(this.nx || 0, t + (mt ? ROLL.cd0 : ROLL.cd) + lerp(ROLL.brk, ROLL.brk6, clamp((this.k - 1.2) / .8, 0, 1))); /* idući udarac tek kad je gumb opet spreman i kad se krug stigne vidjeti */ } const P = S.players[this.pid]; P.kolut = (P.kolut || 0) + 1;
    if (this.br[this.pid]) { b.rol = ROLL.s; b.rs = S.rol.s; b.turbo = RND.dash[0]; } this.emit({ k: "nalet", id: this.pid, rl: S.rl, rol: S.rol, sf: S.safe, pf: pf && zr ? this.pfN : 0, mt, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); if (gr) { this.gr6 = null; this.dgN = 1; const P = S.players[this.pid]; P.izmak = (P.izmak || 0) + 1; this.emit({ k: "izmak", id: this.pid, by: gr.by, n: 1, m: .2, slow: S.slow, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); } return true;
  }
  shot6(e) { const S = this.S; if (S.ph !== "race" || S.hot || e.id === this.pid) return; const w = TYPES[e.w]?.weapon; if (!w) return; (this.bl ??= []).push({ id: e.id, o: e.o, d: e.d, v: w.speed, t: S.t, s: 0, l: Math.min(w.range, W.ray(...e.o, ...e.d, w.range)) }); /* jak računalni golub vidi igračev hitac: s većeg razmaka stigne se okrenuti, izbliza ne */ const B = this.br[this.pid], k2 = clamp((this.kk(this.pid) - 1) / .7, 0, 1); if (B && !this.br[e.id] && k2 > 0 && S.rl > 0) { const b = this.bird(), x = b.x - e.o[0], y = b.y - e.o[1], z = b.z - e.o[2], T = Math.hypot(x, y, z) / w.speed, X = x + (b.vx || 0) * T, Y = y + (b.vy || 0) * T, Z = z + (b.vz || 0) * T, l = X * e.d[0] + Y * e.d[1] + Z * e.d[2]; if (T > RIV.see2 && Math.hypot(X - l * e.d[0], Y - l * e.d[1], Z - l * e.d[2]) < 1.3 && this.R() < k2 * RIV.dd) B.dr = S.t + RIV.see2 * .5; } }
  bullets6(b) {
    const S = this.S, t = S.t, Q = S.rol; if (!this.bl?.length) return; this.bl = this.bl.filter(q => {
      const s1 = (t - q.t) * q.v, k = clamp((b.x - q.o[0]) * q.d[0] + (b.y - q.o[1]) * q.d[1] + (b.z - q.o[2]) * q.d[2], q.s, s1); q.s = s1; if (k > q.l) return false; const m = Math.hypot(q.o[0] + q.d[0] * k - b.x, q.o[1] + q.d[1] * k - b.y, q.o[2] + q.d[2] * k - b.z);
      if (m < ROLL.near && Q && !Q.k && t < Math.max(Q.u, S.safe) + .08) { const P = S.players[this.pid]; P.izmak = (P.izmak || 0) + 1; this.dgN = (this.dgN || 0) + 1; if (this.dgN === 1 && (!this.br[this.pid] || !this.br[q.id]) && t > (this.slwT || 0)) { this.slwT = t + 3; S.slow = { k: ROLL.slow[0], u: r1(t + ROLL.slow[1]) }; } this.emit({ k: "izmak", id: this.pid, by: q.id, n: this.dgN, m: r1(m), slow: S.slow, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); return false; }
      return s1 < q.l; });
  }
  close(id, how, m) {
    const S = this.S, t = S.t, b = this.bird(); if (how !== "metak" || this.br[id] || S.hot || S.ph !== "race") return super.close(id, how, m); if (S.end || S.wait || m > WOB.m || b.perched || id === this.pid || t < S.safe || t < (this.wbT || 0) || S.rol && !S.rol.k && t < S.rol.u) return;
    this.wbT = t + WOB.cd; S.players[this.pid].tijesno = (S.players[this.pid].tijesno || 0) + 1; if (this.br[this.pid]) { b.wob = t + WOB.s; b.turbo = 0; b.sp *= .78; } this.emit({ k: "close", id, how, c: 0, m: r1(m), wb: 1, x: r1(b.x), y: r1(b.y), z: r1(b.z) });
  }
  pluck() { return 0; } // izmet zaslijepi i na njemu se poskliznu, ali pero ostaje onomu tko ga je zaradio
  race6(b) {
    const S = this.S, F = S.fin, t = S.t; if (this.gr6 && t >= this.gr6.t) { const q = this.gr6; this.gr6 = null; if (S.players[q.by]?.bot) this.steal(q.by, q.how, 1); if (S.ph !== "race") return; } S.reveal = t + .3; this.bullets6(b); this.leaps6(b); if (F.rom && !F.sh) { if (!F.mv && t > (F.rt || 0) && Math.hypot(b.x - F.x, b.z - F.z) < ROM.r) this.vozi(b, F); Rose.ride(F, t); }
    raceCoins(F).forEach(([x, y, z], i) => { if (F.g & 1 << i || Math.hypot(b.x - x, b.z - z) > 2.4 || b.y > y + LEAP.coin || b.perched) return; F.g |= 1 << i; b.cs = Math.min(1, (b.cs || 0) + RND.coin); S.players[this.pid].coins++; this.emit({ k: "novcic", id: this.pid, i, g: F.g, x: r1(x), y, z: r1(z) }); });
    if (S.mode === "vrijeme" && !F.sh && shutS(S) && Math.hypot(b.x - F.x, b.z - F.z) > 16) { Object.assign(F, { sh: 1, g: 65535 }); this.emit({ k: "zatv" }); } if (F.sh) return;
    if (Math.hypot(b.x - F.x, b.z - F.z) < RACE.r && b.y < F.y + 4.5) return this.deliver(); if (t > F.u) S.les ? this.result("kasno") : this.next7("kasno");
  }
  // teta Ruža na romobilu ugleda goluba i odveze se; novčići sad vode za njom
  vozi(b, F) { const S = this.S, t = S.t, m = Rose.plan(F, b, () => this.R()); F.mv = m ? { t: r1(t + ROM.go), ...m } : { t: r1(t), P: [[F.x, F.z], [F.x, F.z]], l: 0 }; if (!m) return; F.P = m.P; F.g = 0; F.u = S.pe = r1(Math.max(F.u, t + m.l / ROM.v + ROM.more)); this.emit({ k: "rom", id: this.pid, x: r1(F.x), y: F.y, z: r1(F.z), F: { ...F } }); }
  // tvoj prvi pogodak je pero, drugi ukrade tijelo; isti lovac ne može pogoditi dvaput u istoj sekundi
  steal(by, how, z) {
    const S = this.S, t = S.t, P = S.players[by], b = this.bird(); if (!z && S.ph === "race" && !S.hot && !S.les && !S.end && this.br[by] && !this.br[this.pid] && by !== this.pid && t >= S.safe) { this.gr6 ??= { by, how, t: r1((this.ht6 > t && this.ht6 < t + .7 ? this.ht6 : t) + ROLL.grace) }; return false; } /* računalo je dotaknulo igrača: okret koji stigne tren kasnije još vrijedi, jer i ruka i mreža kasne */ if (S.hot && S.ph === "race") return this.shove(by); if (S.ph === "res" && P && !S.end && by !== this.pid) { if (t > (this.bkT || 0)) { this.bkT = t + .16; this.emit({ k: "bok", id: by, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); } return false; } if (S.end || S.wait || !P || by === this.pid || t < S.safe || t < ((this.gp ??= {})[P.pl] || 0) || S.ph !== "hide" && S.ph !== "race" || calm(S)) return false; const had = hasF(S, P.pl), hand = how === "skok" && S.ph === "race"; this.gp[P.pl] = t + RND.hit; P.hits++; S.lh = P.pl; this.rh[P.pl] = (this.rh[P.pl] || 0) + 1;
    if (S.ph === "hide" || !had && !hand) { /* prvi hitac donosi pero; pogodak u jatu samo ga otkrije, tijelo se uzima u letu */ S.fz = { ...S.fz, [P.pl]: 1 }; if (S.ph === "race") { S.nk = 1; this.spin6(.6, 3, 0, this.br[this.pid] ? RND.hit : BUB.own); } P.perje = (P.perje || 0) + 1; if (this.br[this.pid]) b.turbo = Math.max(b.turbo || 0, .9); this.emit({ k: "perje", id: by, had: had ? 1 : 0, fz: S.fz, nk: S.nk, sf: S.safe, rol: S.rol, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); if (S.ph === "hide") this.chase("hit", by); return true; }
    if (S.ph === "race" && last6(S, S.players[this.pid]) && Duel.can(this) && Duel.start(this, b, by)) return true; /* uhvaćen na korak do pobjede: zadnja prilika */
    { const w = S.players[this.pid]; if (!w.bot && !S.les && S.ph === "race" && S.rl < 1) LATE[w.pl] = Math.min(3, (LATE[w.pl] || 0) + 1); }
    const at = { x: r1(b.x), y: r1(b.y), z: r1(b.z) }, gr = S.gr && S.gr === P.pl && !S.players[this.pid].bot ? 1 : 0, e = this.take(by, 1); if (gr) { S.gr = ""; e.gr = 1; } P.ukrao = (P.ukrao || 0) + 1; if (S.ph === "race" && S.fin && Math.hypot(S.fin.x - b.x, S.fin.z - b.z) < 22) P.blizu = (P.blizu || 0) + 1; if (S.tw !== "goli") S.fz = { ...S.fz, [P.pl]: 0, ...(this.duF ? { [S.players[by].pl]: 1 } : {}) }; /* tko izgubi dvoboj, zadrži pero za osvetu */ this.pfN = 0; S.rl = S.players[this.pid].bot ? clamp(S.rl, ROLL.rob + (this.kk(this.pid) > 1 ? 1 : 0), 3) : ROLL.got; S.nk = S.tw === "goli" ? 1 : 0; let go = null, ran = 0; const go0 = S.ph === "hide"; if (go0) go = this.leave6(b); else { ran = this.handover(b) ? 1 : 0; if (ran) go = { q: S.q, q0: S.q0, qt: S.qt, ar: S.ar, ar0: S.ar0, F: S.fin }; S.pe = S.fin.u; }
    this.tk = (this.tk || 0) + 1; this.spin6(RND.air[1], 2, 0, RND.shield); this.bl = []; S.slow = { k: RND.slow[0], u: r1(t + RND.slow[1] * 1.25) }; this.fly(b); this.emit({ k: "zamjena", how: "pogodak", du: this.duF || undefined, j: how === "skok" && !go0 ? 1 : 0, ld: how === "skok" && this.lp?.[by]?.ld || 0, ...e, ...at, go, ran, F: S.fin, rl: S.rl, rol: S.rol, fz: S.fz, nk: S.nk, sf: S.safe, slow: S.slow }); return true;
  }
  // golub je dobio dvoboj: sjedi na glavi onoga tko ga je uhvatio, pa odleti dalje s mjehurom
  escape6(b, by) {
    const S = this.S, t = S.t, F = S.fin, P = route(b.x, b.z, F.x, F.z); S.fz = { ...S.fz, [S.players[by].pl]: S.tw === "goli" ? 1 : 0 }; S.rl = Math.max(S.rl, ROLL.base); F.P = P.map(q => [r1(q[0]), r1(q[1])]); F.g = F.sh ? 65535 : 0; F.u = S.pe = r1(Math.max(F.u, t + rlen(P) / RACE.v[1] * 1.35 + 4));
    this.gr6 = null; this.pfN = 0; this.swT = t + DUEL.calm; this.nx = t + this.calm6(); this.fell[by] = t + SWAP.dizzy + 1; this.rest(by, SWAP.dizzy); this.bl = []; this.spin6(RND.air[1], 2, 0, RND.shield); S.slow = { k: RND.slow[0], u: r1(t + RND.slow[1]) }; this.fly(b);
    this.emit({ k: "duel", f: 9, du: null, id: this.pid, by, F, pe: S.pe, sf: S.safe, rl: S.rl, rol: S.rol, fz: S.fz, slow: S.slow, x: r1(b.x), y: r1(b.y), z: r1(b.z) });
  }
  // tijelo ukradeno blizu cilja: teta Ruža i cijelo jato odu na susjedni trg, svaki put na malo bliži, da nitko ne dobije pismo za sekundu leta
  handover(b) {
    const S = this.S, t = S.t, F = S.fin = { ...S.fin, ld: this.lead6() }, fk = this.leadK(); let P = route(b.x, b.z, F.x, F.z), l = rlen(P), ran = 0;
    if (F.n < RND.runs) {
      const L = []; W.QUARTERS.forEach((_, q) => arenas(q).forEach((c, a) => { const D = Math.hypot(c.x - b.x, c.z - b.z); if (q === S.q && a === S.ar || D < 24 || D > 80 * Math.max(1, fk)) return; L.push([Math.abs(D - 40 * fk) + (this.used.slice(-2).includes(q + "." + a) ? 9 : 0), q, a]); })); let best = null;
      for (const [, q, a] of L.sort((x, y) => x[0] - y[0]).slice(0, 6)) { const r = this.roseAt(arenas(q)[a]), Q = route(b.x, b.z, r.x, r.z), n = rlen(Q), v = Math.abs(n - RND.far6[Math.min(F.n, 2)] * fk) + (Q.ok ? 0 : 60); if (n > RACE.near + 2 && (!best || v < best.v)) best = { v, r, Q, n, q, a }; }
      if (best) { S.q0 = S.q; S.ar0 = S.ar; S.q = best.q; S.ar = best.a; S.qt = r1(t); S.away = {}; this.used.push(best.q + "." + best.a); setQ(S); Object.assign(F, { fx: F.x, fz: F.z, x: best.r.x, y: best.r.y, z: best.r.z, rt: r1(t + 1.7), n: F.n + 1, mv: undefined }); P = best.Q; l = best.n; ran = 1; }
    }
    F.sh = shutS(S) ? 1 : 0; F.P = P.map(q => [r1(q[0]), r1(q[1])]); F.g = F.sh ? 65535 : 0; F.u = r1(Math.max(F.u, t + RACE.more, t + SWAP.air + l / RACE.v[1] * 1.35 + 2)); return ran;
  }
  // igrač B iz sjedala id preuzme goluba, a A ispadne iz njega kao svoj lovac
  take(id, hit) {
    const S = this.S, t = S.t, g = this.pid, A = S.players[g], B = S.players[id], b = this.bird(), h = this.P[id], ox = r1(h.x), oy = r1(h.y), oz = r1(h.z), an = B.name, bn = A.name; S.players[g] = B; S.players[id] = A; B.role = "golub"; A.role = A.my; A.cd = {}; B.cd = {}; S.sw++; this.gr6 = null; if (hit) { this.swT = t + RND.hold - (B.bot ? 0 : .8); this.nx = t + this.calm6(); } if (this.lp) delete this.lp[id]; let az = 0; if (S.mode === "vrijeme" && A.vr > S.goal - lastS(A)) { if (hit) { A.za = (A.za || 0) + 1; az = lastS(A); } A.vr = S.goal - lastS(A); } /* zadnje sekunde vrijede samo u komadu, ali svaki idući pokušaj je kraći */ S.done = B.pis; B.lr = S.round; b.stun = 0; b.cs = 0; const rv = hit === 1 && A.rob?.[B.pl] ? 1 : 0; if (hit === 1) { B.rob ??= {}; B.rob[A.pl] = (B.rob[A.pl] || 0) + 1; }
    for (const q of [g, id]) if (S.players[q].bot) this.br[q] = bot0(); else delete this.br[q]; this.fell[id] = t + SWAP.dizzy + 1; this.rest(id, SWAP.dizzy); this.pun[id] = 0; this.mc[id] = null; this.cc = t + 2;
    if (hit) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), [lx, lz] = landAt(b.x, b.y - .4, b.z, b.yaw) || [b.x, b.z]; Object.assign(h, { x: r1(lx), y: r1(Math.max(floorAt(lx, lz, b.y) + .02, b.y - .4)), z: r1(lz), yaw: b.yaw, pitch: 0, vx: s * 2, vz: c * 2, vy: 4, ground: false, launch: null, ride: null, soft: 0, drop: 0, mob: 0, up: 0, rush: 0, stun: 0, fall: hit > 1 ? HOT.dz : SWAP.dizzy, fk: 2, aim: 0 }); }
    return { a: g, b: id, an, bn, hk: B.hat || B.my, my: B.my, rv, rn: B.rob?.[A.pl] || 0, n: S.sw, av: S.mode === "vrijeme" ? r1(A.vr || 0) : undefined, az, ox, oy, oz, hx: h.x, hy: h.y, hz: h.z, hw: r1(h.yaw) };
  }

  // ---------------- golub bomba ----------------
  // jato odleti, a golub ostane na trgu i otkucava. Koga dotakne, u toga prijeđe; kad pukne, pismo dobije onaj tko ju je zadnji predao
  hot0() {
    if (this.S.tw === "kipovi") return Kip.start(this, arenas(this.S.q)[this.S.ar]); if (this.S.tw === "jaja") return Egg.start(this, arenas(this.S.q)[this.S.ar]); if (this.S.tw === "lopta") return Ball.start(this, arenas(this.S.q)[this.S.ar]); const S = this.S, t = S.t, b = this.bird(), c = arenas(S.q)[S.ar], { F, ...go } = this.leave6(b); S.fin = null; S.hat = null; S.rl = 0; S.rol = null; S.nk = 0; S.safe = 0; const z = S.tw === "zaraza"; S.pe = r1(t + (z ? 90 : HOT.max + 9)); S.circ = { x: c.x, y: c.y, z: c.z, r: z ? ZAR.R[0] : HOT.R, u: 1e9, al: 1 }; this.kbT = 0; b.kb = null;
    this.jzA = {}; this.jzT = {}; this.jzF = 0; S.hot = z ? { z: 1, u: 1e9, t0: r1(t), go: r1(t + ZAR.st), by: "", iu: 0, n: 0, L: {}, last: "" } : { u: r1(t + lerp(HOT.t[0], HOT.t[1], this.R())), t0: r1(t), go: r1(t + HOT.st), by: "", iu: 0, n: 0 }; this.lp = {}; if (this.br[this.pid]) { flush(b); b.en = 100; } this.emit({ k: "vruce", id: this.pid, x: r1(b.x), y: r1(b.y), z: r1(b.z), ...go, hot: S.hot, circ: S.circ, pe: S.pe });
  }
  hot6(b) {
    const S = this.S, t = S.t, Q = S.hot; S.reveal = t + .3; if (Q.z === 2) return Kip.step(this, b); if (Q.z === 3) return Egg.step(this); if (Q.z === 4) return Ball.step(this); if (Q.z) return this.zar6(b); if (t >= Q.u) return this.boom(); if (t < Q.go) return;
    for (const id of this.hunters()) { const h = this.P[id]; if (h.launch || S.players[id].pl === Q.by && t < Q.iu || Math.hypot(h.x - b.x, h.z - b.z) > (S.players[this.pid].bot ? HOT.r : HOT.rh + (Q.u - t < HOT.re[0] ? HOT.re[1] : 0)) || Math.abs(h.y + .9 - b.y) > 1.8) continue; return this.pass(id); }
  }
  // tko ju preda, ispadne iz goluba i ima trenutak za bijeg
  pass(id) {
    const S = this.S, t = S.t, Q = S.hot, b = this.bird(), A = S.players[this.pid], at = { x: r1(b.x), y: r1(b.y), z: r1(b.z) }, e = this.take(id, 2); A.uvalio = (A.uvalio || 0) + 1; this.kbT = t + HOT.go; b.kb = null; b.turbo = 0;
    S.hot = { ...Q, n: Q.n + 1, p: 0, by: A.pl, iu: r1(t + (A.bot ? HOT.imm : HOT.imh)), go: r1(t + HOT.go), u: r1(S.players[this.pid].bot ? Math.min(Q.t0 + HOT.max, Math.max(Q.u, t + lerp(HOT.ab[0], HOT.ab[1], this.R()))) : Math.max(Q.u, t + HOT.add)) }; /* igrač uvijek ima dovoljno vremena da ju preda, a računalu zna i zakazati */ this.emit({ k: "zamjena", how: "bomba", ...e, ...at, hot: S.hot });
  }
  // hitac ju samo odgurne
  shove(by) { const S = this.S, t = S.t, b = this.bird(), h = this.P[by]; if (!h || by === this.pid || t < (this.kbT || 0)) return false; this.kbT = t + HOT.kg; const x = b.x - h.x, z = b.z - h.z, l = Math.hypot(x, z) || 1, v = HOT.kb[0] * Math.max(.3, 1 - .35 * (S.hot.p || 0)); S.hot.p = (S.hot.p || 0) + 1; if (this.br[this.pid]) b.kb = { x: x / l * v, z: z / l * v, t: HOT.kb[1] }; S.players[by].hits++; this.emit({ k: "odbij", id: by, x: r1(b.x), y: r1(b.y), z: r1(b.z), vx: r1(x / l * v), vz: r1(z / l * v) }); return true; }
  boom() {
    const S = this.S, t = S.t, Q = S.hot, b = this.bird(), P = S.players[this.pid], w = Object.values(S.players).find(p => p.pl === Q.by && p !== P), at = { x: r1(b.x), y: r1(b.y), z: r1(b.z) }; P.puk = (P.puk || 0) + 1; if (w) { if (S.mode === "vrijeme") w.vr = Math.max(w.vr || 0, Math.min((w.vr || 0) + ZAR.sec, S.goal - lastS(w))); else w.pis = Math.min(S.need, w.pis + 1); } S.hot = S.circ = null; S.nk = 2;
    this.emit({ k: "bum", hot: 1, id: this.pid, ...at, w: w ? w.pl : "", n: w ? w.pis : 0, v: w ? r1(w.vr || 0) : 0 }); for (const o of this.hunters()) { const h = this.P[o], x = h.x - b.x, z = h.z - b.z, l = Math.hypot(x, z) || 1; if (l < HOT.w && !h.launch && !(h.mob > 0)) this.trip(o, "prasak", 1.1, 1, x / l * 5, 5.5, z / l * 5, null, true); } this.result("bum", w ? w.pl : "");
  }
  // ---------------- jato se širi ----------------
  // koga golub dotakne, i sam postane golub (na dvije noge) i lovi ostale. Zadnji čovjek koji izdrži dobiva pismo; ako ga ulove, dobiva ga onaj tko ga je ulovio
  zar6(b) {
    const S = this.S, t = S.t, Q = S.hot, H = this.hunters(), ppl = H.filter(id => !Q.L[S.players[id].pl]); zarR(S); if (Q.last && t >= Q.u || !ppl.length) return this.zarEnd("", "", "");
    for (const id in this.lp || {}) { const q = this.lp[id], h = this.P[id]; if (!h || id === this.pid || t > q.t + 3) { delete this.lp[id]; continue; } if (!(h.fk === 4 && h.fall > 0)) { if (t > q.t + .4) delete this.lp[id]; continue; } for (const o of ppl) if (!q.g) q.m = Math.min(q.m, hyp(this.P[o], h)); if (h.ground && t > q.t + .15 && !q.g && !(q.an && this.jzA?.[q.an]?.L.includes(id))) { q.g = 1; this.emit({ k: "pljusak", zr: 1, id, m: r1(q.m), o: 0, jo: q.jo || "", x: r1(h.x), y: r1(h.y), z: r1(h.z), vx: r1(h.vx), vz: r1(h.vz) }); } }
    { const z = Q.last && t < Q.u && this.seat(Q.last); if (z && !S.players[z].bot) this.svi(z, H.filter(o => o !== z && Q.L[S.players[o].pl])); }
    for (const id of ppl) {
      const h = this.P[id], hum = !S.players[id].bot; if (hum && this.jzA?.[id] && this.odluci(id, h, ppl)) return; if (h.launch || h.mob > 0) continue; if (t >= Q.go && !(hum && S.players[this.pid].bot) && Math.hypot(h.x - b.x, h.z - b.z) < (Q.last ? ZAR.brl : ZAR.br) && Math.abs(h.y + .9 - b.y) < 1.8) return this.zarT(id, this.pid, "golub", ppl);
      for (const o of H) { if (hum && S.players[o].bot) continue; const q = this.P[o], t0 = Q.L[S.players[o].pl], dv = q.fk === 4 && q.fall > 0 && !q.ground; if (!t0 || t < t0 || q.launch || q.mob > 0 || q.fall > 0 && !dv) continue; const l = Math.hypot(q.vx, q.vz) || 1, f = dv ? LEAP.f * .8 : .2; if (Math.hypot(q.x + q.vx / l * f - h.x, q.z + q.vz / l * f - h.z) < (dv ? ZAR.rd : ZAR.r) && Math.abs(q.y - h.y) < 1.6) { if (dv && !h.ground && h.y - q.y > ZAR.jo) { if (this.lp[o]) this.lp[o].jo = id; continue; } return this.zarT(id, o, dv ? "skok" : "dodir", ppl); } }
    }
  }
  zarT(id, by, how, ppl) {
    const S = this.S, t = S.t, Q = S.hot, h = this.P[id], q = by === this.pid ? this.bird() : this.P[by], V = S.players[id], B = S.players[by], x = h.x - q.x, z = h.z - q.z, l = Math.hypot(x, z) || 1; B.ptic = (B.ptic || 0) + 1; Q.C = { ...Q.C, [B.pl]: (Q.C?.[B.pl] || 0) + 1 }; if (ppl.length < 2) return this.zarEnd(by, id, how);
    const lp = ppl.length === 2 ? S.players[ppl.find(o => o !== id)].pl : ""; S.hot = { ...Q, p: 0, n: Q.n + 1, L: { ...Q.L, [V.pl]: r1(t + ZAR.up) }, go: r1(lp ? t + ZAR.lgo : by === this.pid ? t + ZAR.go : Q.go), last: lp, u: lp ? r1(t + ZAR.last) : Q.u }; if (lp) { S.slow = { k: LEAP.slow[0], u: r1(t + .4) }; this.jzF = 0; const z = ppl.find(o => o !== id); this.jzT ??= {}; this.jzT[z] = Math.max(this.jzT[z] || 0, t + ZAR.air + .3); if (this.jzA?.[z] && this.jzA[z].c < t + .9) { delete this.jzA[z]; this.emit({ k: "zarzam", id: "", to: z, d: 0 }); } }
    this.emit({ k: "zaraza", id, by, how, left: ppl.length - 1, hot: S.hot, slow: S.slow, x: r1(h.x), y: r1(h.y), z: r1(h.z) }); this.trip(id, "golub", .7, 1, x / l * 4, 4.5, z / l * 4, by, true); this.fell[id] = t + ZAR.up - .2;
  }
  zarEnd(by, id, how) {
    const S = this.S, t = S.t, Q = S.hot, tm = S.mode === "vrijeme", lp = id ? S.players[id].pl : Q.last, W = by ? S.players[by] : S.players[this.seat(lp)], b = this.bird(), h = this.P[id || this.seat(lp)] || b, X = Object.values(S.players).filter(p => p !== W && (Q.C?.[p.pl] || 0) > 1); for (const p of [W, ...X]) if (p) { if (tm) p.vr = Math.max(p.vr || 0, Math.min((p.vr || 0) + ZAR.sec, S.goal - lastS(p))); else p.pis = Math.min(S.need, p.pis + 1); } if (W && !by) W.zadnji = (W.zadnji || 0) + 1;
    S.hot = { ...Q, end: 1, u: r1(t), L: id ? { ...Q.L, [lp]: r1(t) } : Q.L }; S.circ = null; S.slow = null; this.lp = {}; const w = W ? W.pl : ""; this.emit({ k: "zarkraj", by, id, how, lp, w, n: W ? W.pis : 0, v: W ? r1(W.vr || 0) : 0, xl: X.map(p => [p.pl, p.pis, r1(p.vr || 0)]), hot: S.hot, x: r1(h.x), y: r1(h.y), z: r1(h.z) });
    if (id) { const q = by === this.pid ? b : this.P[by], x = h.x - q.x, z = h.z - q.z, l = Math.hypot(x, z) || 1; this.trip(id, "golub", 1, 1, x / l * 4, 4.5, z / l * 4, by, true); } else for (const o of this.hunters()) if (Q.L[S.players[o].pl]) this.trip(o, "prasak", 1.1, 1, (this.R() - .5) * 5, 4, (this.R() - .5) * 5, null, true);
    this.result("zar", w, { lp, by: by ? w : "", xl: X.map(p => p.pl) });
  }
  // Računalo igrača ne može uhvatiti iznenada: skok ili zalet najavi krugom (događaj zarzam), a odlučuje se točno kad se krug zatvori. Tko je tada u zraku, preskočio ga je.
  jak(id) { return clamp(this.kk(id) / 1.6, 0, 1); }
  slob(o, T) { const S = this.S, t = S.t, Q = S.hot, h = this.P[o]; return !!h && !this.jzA?.[o] && t >= (this.jzT?.[o] || 0) && h.ground && !(h.fall > 0 || h.mob > 0 || h.launch) && !(Q.last && t + T > Q.u - ZAR.fin - .15); }
  najavi(L, o, T) { const p = L[0] === this.pid ? this.bird() : this.P[L[0]]; (this.jzA ??= {})[o] = { L, c: this.S.t + T, j: 0 }; this.emit({ k: "zarzam", id: L[0], to: o, d: r1(T), n: L.length, x: r1(p.x), y: r1(p.y), z: r1(p.z) }); }
  odluci(id, h, ppl) {
    const S = this.S, t = S.t, A = this.jzA[id], of = o => o === this.pid ? this.bird() : this.P[o], live = o => { const B = this.br[o], q = of(o); return !!B && !!q && (o === this.pid ? !!B.sw : !!B.zw || q.fk === 4 && q.fall > 0) && !(q.mob > 0 || q.launch); };
    if (t < A.c) A.L = A.L.filter(live); const end = () => { delete this.jzA[id]; this.jzT ??= {}; }; if (!A.L.length) { end(); this.jzT[id] = t + .5; this.emit({ k: "zarzam", id: "", to: id, d: 0 }); return 0; }
    if (t > A.c - .16 && !h.ground && h.y - floorAt(h.x, h.z, h.y + .05) > ZAR.air) A.j = 1; if (t < A.c + (S.players[id].pl === "ja" ? .1 : .22)) return 0; /* gost svoj skok javi malo kasnije */
    end(); this.jzT[id] = t + lerp(ZAR.sg[0], ZAR.sg[1], this.jak(A.L[0])); const N = A.L.filter(o => hyp(of(o), h) < (o === this.pid ? 2.6 : 1.9) && (o === this.pid || of(o).fk === 4)).sort((a, b) => hyp(of(a), h) - hyp(of(b), h)); if (h.launch || h.mob > 0 || !N.length) return 0;
    if (!A.j) { this.zarT(id, N[0], N[0] === this.pid ? "golub" : "skok", ppl); return 1; }
    for (const o of N) if (this.lp?.[o]) this.lp[o].g = 1; const o = N.includes(this.pid) ? this.pid : N[0], q = of(o); this.emit({ k: "pljusak", zr: 1, gl: o === this.pid ? 1 : 0, id: o, n: N.length, m: 0, o: 0, jo: id, x: r1(q.x), y: r1(q.y), z: r1(q.z), vx: r1(q.vx || 0), vz: r1(q.vz || 0) }); return 0;
  }
  // zadnji čovjek pred kraj: svi se bace na njega odjednom, pa jednim skokom preskoči cijelo jato
  svi(id, H) {
    const S = this.S, t = S.t, h = this.P[id], T = S.hot.u - .1 - t; if (this.jzF || this.jzA?.[id] || T > ZAR.fin || T < .5 || !h || h.fall > 0 || h.launch || h.mob > 0) return; this.jzF = 1; const L = [this.pid, ...H].filter(o => { const q = o === this.pid ? this.bird() : this.P[o], B = this.br[o]; if (!B || o === id || q.fall > 0 || q.launch || q.mob > 0 || q.kb) return false; const d = hyp(q, h); return d < (o === this.pid ? 16 : 6.5) && d > .4 && W.ray(q.x, q.y + (o === this.pid ? 0 : .9), q.z, (h.x - q.x) / d, 0, (h.z - q.z) / d, d) > d - .7; });
    if (!L.length) return; for (const o of L) if (o === this.pid) this.digni(this.bird(), this.br[o], id, t + T); else this.br[o].zw = { o: id, c: t + T, f: 1 }; this.najavi(L, id, T);
  }
  // zalet goluba kojim upravlja računalo: digne se iza igrača, pa se spusti nisko i prođe točno kroz njega kad se krug zatvori
  digni(p, B, o, c) { const h = this.P[o], x = p.x - h.x, z = p.z - h.z, d = Math.hypot(x, z) || 1, g = floorAt(h.x, h.z, h.y + .3); B.sw = { o, t: this.S.t, c, x: x / d, z: z / d, d, y: p.y - g }; }
  zalet(p, dt, B, I) {
    const S = this.S, t = S.t, w = B.sw; if (!w) { if (t < (B.so || 0)) { Object.assign(I, { yaw: p.yaw, pitch: .28, fwd: true, brake: false }); p.cs = 0; p.hv = 1; p.hk = hotV(S); p.en = 100; stepBird(p, I, dt, S.ev); ringIn(p, S.circ); return 1; } return 0; }
    const h = this.P[w.o]; if (!h || !this.jzA?.[w.o]?.L.includes(this.pid) || p.kb) { B.sw = null; B.so = p.kb ? 0 : t + .45; return 0; }
    const q = clamp((t + dt - w.t) / (w.c - w.t), 0, 1), u = clamp((q - .36) / .64, 0, 1), f = u ? 1 - u ** 1.7 : 1 + .2 * Math.sin(Math.PI * q / .36), g = floorAt(h.x, h.z, h.y + .3), l = .3 + (w.d - .3) * f, e = clamp(q / .36, 0, 1), top = Math.max(2.5, w.y + .5); let x = h.x + w.x * l, z = h.z + w.z * l; const y = Math.max(birdFloor({ x, y: g + 1, z }) - .1, g + (u ? lerp(top, .62, u ** 1.2) : lerp(w.y, top, e * e * (3 - 2 * e)))), mx = Math.hypot(x - p.x, z - p.z), v = 26 * dt; if (mx > v) { x = p.x + (x - p.x) / mx * v; z = p.z + (z - p.z) / mx * v; }
    if (hitBox(x, y - .3, z, .6)) { B.sw = null; B.hu = 0; return 0; } p.vx = (x - p.x) / dt; p.vy = (y - p.y) / dt; p.vz = (z - p.z) / dt; Object.assign(p, { x, y, z, perched: 0, act: 0, walk: 0, brake: 0, lift: 0, turbo: 0, en: 100, sp: Math.min(16, Math.hypot(p.vx, p.vz)), flap: u ? .15 : 1, dive: u ? 1 : 0, bank: 0 }); p.yaw = wrap(p.yaw + wrap(Math.atan2(w.x, w.z) - p.yaw) * damp(16, dt)); p.pitch = lerp(p.pitch || 0, u ? -.45 : .5, damp(12, dt)); return 1;
  }
  // računalo koje je već golub: trči za najbližim čovjekom i baca se na njega
  flockB(id, dt) {
    const S = this.S, t = S.t, p = this.P[id], B = this.br[id], Q = S.hot, R = Math.random, k = Math.min(1.1, this.kk(id)), m = Math.min(1, k); p.q = p.aim = 0; p.nv = 1; p.ch = ZAR.v * lerp(.9, 1, m); B.wu = null; const L = this.hunters().filter(o => !Q.L[S.players[o].pl] && !this.P[o].launch);
    if (p.fall > 0 || p.mob > 0 || p.launch || !L.length || t < Q.L[S.players[id].pl] - .3) { stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev); ringIn(p, S.circ); return; }
    if (!(t < B.zu) || !L.includes(B.zq)) { B.zu = t + .7 + R() * .8; B.zq = L.map(o => [hyp(this.P[o], p) + R() * 5 + (t < (this.jzT?.[o] || 0) + 1.6 ? 7 : 0), o]).sort((a, b) => a[0] - b[0])[0][1]; B.rp = 0; } const g = this.P[B.zq], d = hyp(g, p);
    if (t > (B.rp || 0)) { B.rp = t + .2 + R() * .2; const e = Math.min(.55, d / 14) * Math.min(1, k + .15), x = g.x + (g.vx || 0) * e, z = g.z + (g.vz || 0) * e, D = Math.hypot(x - p.x, z - p.z) || 1; B.path = W.ray(p.x, p.y + .9, p.z, (x - p.x) / D, 0, (z - p.z) / D, D) > D - .5 ? [[x, z]] : findPath(p.x, p.z, g.x, g.z); if (!B.path.length) B.path = [[x, z]]; }
    while (B.path.length > 1 && Math.hypot(B.path[0][0] - p.x, B.path[0][1] - p.z) < 1.3) B.path.shift(); p.yaw = wrap(p.yaw + wrap(Math.atan2(-(B.path[0][0] - p.x), -(B.path[0][1] - p.z)) - p.yaw) * damp(9, dt)); p.pitch = 0;
    const er = lerp(LEAP.err[0], LEAP.err[1], m), at = o => { const g = this.P[o]; return leapAt(p, { x: g.x, y: g.y + 1, z: g.z, vx: g.vx, vy: 0, vz: g.vz }, p.yaw); };
    if (B.zw) { const w = B.zw, h = this.P[w.o]; if (!h || !this.jzA?.[w.o]?.L.includes(id) || turned(S, w.o) || h.launch) B.zw = null; else {
      p.yaw = wrap(p.yaw + wrap(Math.atan2(-(h.x + (h.vx || 0) * .4 - p.x), -(h.z + (h.vz || 0) * .4 - p.z)) - p.yaw) * damp(10, dt)); const q = at(w.o), l = w.c - t;
      if (q.T >= l - .02) { B.zw = null; B.zl = t + lerp(ZAR.dive[0], ZAR.dive[1], m) * (.7 + R() * .6); if (!p.ground || q.T > .85) return; q.yaw += (R() + R() - 1) * er * .4; q.vy = clamp(11 * l, 1.8, 7); /* nizak skok: padne točno pod noge onoga tko skoči */ leap(p, q); this.leapt(id, q.T, 1); if (this.lp[id]) this.lp[id].an = w.o; return; }
      p.ch *= w.f ? 1.35 : 1.1; stepHunter(p, { yaw: p.yaw, f: hyp(h, p) < 2.4 ? .3 : 1, r: 0, sprint: true }, dt, S.ev); ringIn(p, S.circ); return; } }
    if (p.ground && d > 1.6 && d < 7 && t > (B.zl ??= t + .5 + R())) { B.zl = t + .1; const o = B.zq, q = at(o); if (!S.players[o].bot) { const T = lerp(ZAR.T[0], ZAR.T[1], this.jak(id)); if (d < 5 && Math.abs(q.da) < .8 && this.slob(o, T)) { B.zw = { o, c: t + T }; this.najavi([id], o, T); } } else if (q.ok) { B.zl = t + lerp(ZAR.dive[0], ZAR.dive[1], m) * (.7 + R() * .6); q.yaw += (R() + R() - 1) * er; leap(p, q); this.leapt(id, q.T, 1); return; } }
    const x0 = p.x, z0 = p.z; B.jp = Math.max(0, (B.jp || 0) - dt); stepHunter(p, { yaw: p.yaw, f: 1, r: B.jp ? B.sd : 0, sprint: true, jump: B.jp > 0 }, dt, S.ev); ringIn(p, S.circ); if (Math.hypot(p.x - x0, p.z - z0) < 1.2 * dt) { if ((B.st = (B.st || 0) + dt) > .45) { B.st = 0; B.jp = .4; B.sd = R() < .5 ? .8 : -.8; B.rp = 0; } } else B.st = 0;
  }
  // čovjek kojim upravlja računalo u zadnji čas preskoči onoga koji se baca na njega
  // „Join the flock”: čovjek odgurne najbližega ispred sebe, goluba ili prijatelja; gurnuti odleti i ne može loviti dok leži
  gura(id, only) {
    const S = this.S, t = S.t, Q = S.hot, p = this.P[id]; if (S.ph !== "race" || !Q || Q.z > 1 || Q.end || !p || id === this.pid || turned(S, id) || p.fall > 0 || p.launch || t < ((this.gu ??= {})[id] || 0)) return false; this.gu[id] = t + ZAR.gap - .1;
    const sn = -Math.sin(p.yaw), cs = -Math.cos(p.yaw), all = Q.last === S.players[id].pl, L = []; let g = null; for (const o of only && !all ? [only] : [...this.hunters(), this.pid]) { if (o === id) continue; const q = o === this.pid ? this.bird() : this.P[o]; if (q.launch) continue; const x = q.x - p.x, z = q.z - p.z, d = Math.hypot(x, z) || .01, foe = o === this.pid || turned(S, o); if (d > (all ? ZAR.armL : ZAR.arm) || Math.abs(q.y - p.y) > 2.6 || !only && !all && d > 2.1 && (x * sn + z * cs) / d < ZAR.cone) continue; const v = d - (foe ? 1.6 : 0), c = { o, v, x: x / d, z: z / d }; if (all) L.push(c); else if (!g || v < g.v) g = c; } if (g) L.push(g);
    const P = S.players[id], hit = []; for (const g of L.sort((a, b) => a.v - b.v)) { let ok = 0; const v = ZAR.kv * (all ? 1.15 : 1); if (g.o === this.pid) ok = this.shove(id); else if (ok = this.trip(g.o, "gurnut", ZAR.dn, 1, g.x * v, all ? 5.4 : 4.4, g.z * v, id)) { this.fell[g.o] = t + ZAR.dn + ZAR.imm; delete this.lp?.[g.o]; } if (ok) hit.push(g.o); } P.gurn = (P.gurn || 0) + hit.length; this.emit({ k: "gurni", id, to: hit[0] || "", n: hit.length, w: all ? 1 : 0, x: r1(p.x), y: r1(p.y), z: r1(p.z) }); return !!hit.length;
  }
  zarJ(id, B, k) {
    const S = this.S, t = S.t, p = this.P[id]; if (!p.ground || t < (B.zs || 0)) return 0; for (const o of this.hunters()) { const q = this.P[o]; if (!turned(S, o) || !(q.fk === 4 && q.fall > 0 && !q.ground) || hyp(q, p) > 2.9) continue; B.zs = t + .9; return Math.random() < lerp(ZAR.hop[0], ZAR.hop[1], k) ? 1 : 0; } return 0;
  }
  // bježi od bombe: od svih strana uzme onu koja ga vodi najdalje od nje, a da ne zapne i ostane u krugu
  flee(p, B, b) {
    const S = this.S, c = S.circ, R = Math.random; B.rp = S.t + .26 + R() * .24; let top = -1e9, g = null; const F = [b, ...S.hot.z ? this.hunters().filter(o => turned(S, o)).map(o => this.P[o]) : []].map(q => [q.x + (q.vx || 0) * .35, q.z + (q.vz || 0) * .35]), l = 5.5;
    for (let i = 0; i < 16; i++) { const a = i * .3927 + R() * .3, s = Math.sin(a), k = Math.cos(a), x = p.x + s * l, z = p.z + k * l; if (Math.hypot(x - c.x, z - c.z) > c.r - 1 || hitBox(x, p.y + .3, z) || wetAt(x, z) || W.ray(p.x, p.y + .9, p.z, s, 0, k, l) < l - .2) continue; const m = Math.min(...F.map(([bx, bz]) => Math.min(Math.hypot(x - bx, z - bz), Math.hypot(p.x + s * 2 - bx, p.z + k * 2 - bz) + 2.5))), v = Math.min(m, 13) + R() * lerp(4, 1.2, this.k) + (B.fa !== undefined ? Math.cos(a - B.fa) * 1.2 : 0); if (v > top) { top = v; g = [x, z, a]; } }
    B.path = g ? [g] : []; B.fa = g?.[2];
  }
  // golub bomba kojim upravlja računalo: juri najbližega tko ju nije upravo predao
  hotBird(p, dt, B, I) {
    const S = this.S, t = S.t, Q = S.hot, R = Math.random, k = this.kk(this.pid); if (p.perched) flush(p); if (Q.z === 1 && this.zalet(p, dt, B, I)) return; let hm = 1;
    if (!(t < B.hu) || !this.P[B.hq] || S.players[B.hq]?.role === "golub" || turned(S, B.hq)) { B.hu = t + lerp(1.7, .8, Math.min(1, k)); const L = this.hunters().filter(id => !(S.players[id].pl === Q.by && t < Q.iu) && !turned(S, id)).map(id => [hyp(this.P[id], p) + R() * 5 + (this.P[id].launch ? 30 : 0) + (Q.z === 1 && !Q.n && !S.players[id].bot ? 6 : 0) + (Q.z === 1 && t < (this.jzT?.[id] || 0) + 1.6 ? 7 : 0), id]).sort((a, b) => a[0] - b[0]); B.hq = L[0]?.[1]; B.hw = (R() - .5) * lerp(.9, .25, k); }
    const h = this.P[B.hq]; if (h) { const d = hyp(h, p), m = Math.min(.5, d / 16) * Math.min(1, k + .2), pl = Q.z === 1 && !S.players[B.hq].bot; if (pl) { const T = lerp(ZAR.T[0], ZAR.T[1], this.jak(this.pid)); if (d < 4.2) hm = .6; if (d > 2 && d < 8 && t + T >= Q.go && this.slob(B.hq, T) && W.ray(p.x, p.y, p.z, (h.x - p.x) / d, 0, (h.z - p.z) / d, d) > d - .7) { this.digni(p, B, B.hq, t + T); this.najavi([this.pid], B.hq, T); return void this.zalet(p, dt, B, I); } } let x = h.x + (h.vx || 0) * m, z = h.z + (h.vz || 0) * m; if ((B.wl = (B.wl || 0) - dt) < 0) { B.wl = .3; const D = Math.hypot(x - p.x, z - p.z) || 1; B.via = W.ray(p.x, p.y, p.z, (x - p.x) / D, 0, (z - p.z) / D, D) < D - 1 ? findPath(p.x, p.z, h.x, h.z) : null; } if (B.via?.length) { while (B.via.length > 1 && Math.hypot(B.via[0][0] - p.x, B.via[0][1] - p.z) < 2) B.via.shift(); [x, z] = B.via[0]; }
      const slow = t < Q.go ? 1 : 0; I.yaw = Math.atan2(-(x - p.x), -(z - p.z)) + Math.sin(t * 2.6) * lerp(.4, .1, k) + (B.hw || 0) * (d > 5 ? 1 : .3); I.pitch = clamp(((d < 7 ? h.y : Math.max(0, birdFloor(p))) + 1.35 - p.y) * .45, -.5, .5); I.fwd = !slow; I.brake = !!slow; if (!slow && !Q.last && !pl && d < 9 && d > 2.5 && t > (B.da ??= t + .8)) { B.da = t + RND.dash[1] + R() * lerp(2.5, .6, k); p.turbo = .4; this.emit({ k: "nalet", id: this.pid, x: r1(p.x), y: r1(p.y), z: r1(p.z) }); } }
    p.cs = 0; p.hv = 1; p.hk = hotV(S) * lerp(.88, 1, Math.min(1, k)) * hm; p.en = 100; stepBird(p, I, dt, S.ev); knock(p, dt); ringIn(p, S.circ);
  }

  // ---------------- 4. rezultat ----------------
  deliver() { const S = this.S, me = S.players[this.pid], tm = S.mode === "vrijeme", F = S.fin; me.pis = Math.min(S.need, me.pis + (S.tw === "dupli" ? 2 : 1)); S.done = me.pis; me.dost = (me.dost || 0) + 1; if (S.nk) me.golo = (me.golo || 0) + 1; if (tm) { const z = S.goal - lastS(me); me.vr = Math.min(me.vr < z ? z : S.goal, me.vr + TIME.rose); } /* dostava nikad ne preskoči zadnje sekunde */ this.emit({ k: "dostava", id: this.pid, n: me.pis, v: r1(me.vr || 0), x: F.x, y: F.y, z: F.z }); if (tm ? me.vr >= S.goal : me.pis >= S.need) return this.finish("golub", this.pid); S.les ? this.result("dostava") : this.next7("dostava"); }
  // koliko sekundi netko već nije bio golub; ljudi koji čekaju predugo dobiju pero, pa im za tijelo treba samo jedan pogodak (jednom po rundi)
  owed(pl) { return this.S.t - (this.lg?.[pl] ?? 0); }
  due7() { const S = this.S, L = []; if (S.les || S.hot || S.mp || S.tw === "goli") return L; for (const id of this.hunters()) { const p = S.players[id]; if (p.bot || hasF(S, p.pl) || this.dueR?.[p.pl] || this.owed(p.pl) < RND.due) continue; (this.dueR ??= {})[p.pl] = 1; S.fz = { ...S.fz, [p.pl]: 1 }; L.push(p.pl); } return L; }
  // tko je sljedeći: prvo onaj tko predugo nije bio golub, inače se svi skrivaju jednako često, a među onima koji su na redu ide onaj s najviše pogodaka u ovoj rundi
  pick() {
    if (!this.S.les && (this.S.tw === "jaja" || this.S.tw === "kipovi")) return { pl: this.S.players[this.pid].pl, why: "still" }; // u tim su rundama svi isti, pa onaj tko je bio na redu i dalje jest
    const S = this.S, P = S.players, L = this.hunters().map(id => P[id]), h = p => this.rh[p.pl] || 0, W = L.filter(p => this.owed(p.pl) > RND.due).sort((a, b) => this.owed(b.pl) - this.owed(a.pl))[0]; if (W) return { pl: W.pl, why: "due" }; const m = Math.min(...L.map(p => p.hid || 0)), C = L.filter(p => (p.hid || 0) === m).sort((a, b) => h(b) - h(a) || (a.vr || 0) - (b.vr || 0) || a.pis - b.pis || this.R() - .5), q = C[0];
    return { pl: q.pl, why: h(q) && C.length > 1 && h(q) > h(C[1]) ? "hit" : m ? "wait" : "first" };
  }
  result(how, w, zr) {
    const S = this.S, t = S.t, b = this.bird(), F = S.fin || { x: r1(b.x), y: r1(Math.max(0, floorAt(b.x, b.z, b.y))), z: r1(b.z) }, ok = how === "dostava", lap = ok ? 1 : 0, T = this.resT ?? (how === "bum" ? RND.bum : how === "jaj" ? EGG.res : how === "gol" ? BALL.res : how === "zar" || how === "kip" ? RND.zar : RND.lap[lap ? 0 : 1]), nx = this.pick(), a = Math.atan2(b.x - F.x, b.z - F.z); S.ph = "res"; S.wait = 0; S.pe = r1(t + T); S.slow = null; S.safe = 1e9; if (S.tw === "div" && !lap) S.ev = []; S.res = { how, id: S.players[this.pid].pl, nx: nx.pl, why: nx.why, f: this.facts(), lap, w, zr };
    if (!lap) { if (ok) Object.assign(b, { x: F.x + Math.sin(a) * 1.5, z: F.z + Math.cos(a) * 1.5, yaw: a }); b.y = Math.max(0, birdFloor({ x: b.x, y: b.y, z: b.z })) + BR; Object.assign(b, { perched: 1, act: 0, sp: 0, vx: 0, vy: 0, vz: 0, turbo: 0, lift: 0, pitch: 0, bank: 0 }); }
    this.emit({ k: "rezultat", ...S.res, s: T, b: lap ? null : [r1(b.x), r1(b.y), r1(b.z), r1(b.yaw)], x: F.x, y: F.y, z: F.z });
  }
  // Party: zadnji bira iznenađenje dok pobjednik još leti; objavi se kad traženje počne
  choose(i) { const S = this.S, q = S.pick; if (!q?.tw[i] || q.pk !== undefined || !calm(S)) return; S.pick = { ...q, pk: i }; S.calm = r1(Math.max(S.t, Math.min(S.calm, Math.max(this.cM || 0, S.t + RND.pkd[(this.opt.exp || 0) > 3 ? 1 : 0])))); this.hatT = Math.min(this.hatT, S.calm + .8); for (const o in S.players) if (S.players[o].cd?.boo > S.calm + .3) S.players[o].cd.boo = r1(S.calm + .3); this.emit({ k: "bira", pl: q.ch, i, calm: S.calm }); }
  turn() { const S = this.S, id = this.seat(S.res.nx); let sw = null; if (PK.test(S.res.how)) return this.next7(S.res.how, S.res.w); if (id !== this.pid) sw = this.take(id, 0); this.begin(sw); }

  // ---------------- runda bez stanke ----------------
  // nitko ne čeka i ništa se ne zacrni: tko je dostavio (D), leti dalje u tijelu lovca onoga tko je na redu, a taj (N) istog trena postane jedan od golubova u jatu
  next7(how, w = "") {
    const S = this.S, t = S.t, b = this.bird(), c = arenas(S.q)[S.ar], ok = how === "dostava", old = S.ph === "res" ? S.res : null, nx = old || this.pick(), D = S.players[this.pid], nk = S.nk, x2 = S.tw === "dupli" ? 1 : 0, pa = this.opt.party, F = S.fin ? { x: S.fin.x, y: S.fin.y, z: S.fin.z, rom: S.fin.rom } : { x: c.x, y: c.y, z: c.z }, f = old ? old.f : this.facts(), pl = old ? old.nx : nx.pl;
    const at = {}; for (const k of ["x", "y", "z", "yaw", "pitch", "bank", "vx", "vy", "vz", "sp"]) at[k] = b[k] || 0; const tw = pa ? this.draw3(3) : [this.sur(S.round + 1)].filter(Boolean); S.round++; const id = this.seat(pl), h = this.P[id], sw = id === this.pid ? null : this.take(id, ok ? 0 : 2), P = S.players[this.pid], L = this.hunters(); P.hid = (P.hid || 0) + 1; if (!sw) { P.cd = {}; P.lr = S.round; S.done = P.pis; b.stun = b.cs = 0; b.kf = null; this.gr6 = null; }
    Object.assign(S, { ph: "hide", wait: 0, roundT: 0, away: {}, po: {}, fan: [], sh: {}, gad: [], slip: [], boo: null, sus: null, fin: null, alarm: null, red: null, slow: null, rl: 0, rol: null, eat: 0, pz: null, nk: 0, lh: "", reveal: 0, safe: 0, out: 0, k: 0, fd: 0, hat: null, hot: null, tn: null, ln: null, tw: "", ev: [], rd: null, mp: S.mode === "vrijeme" ? mpOf(S.goal - (P.vr || 0)) : 0, dk: null }); setQ(S);
    this.rh = {}; this.bw = this.nom = this.ring = null; this.bl = []; this.lp = {}; this.gp = {}; this.poops.length = 0; this.camp = {}; this.mc = {}; this.wr = {}; this.et = this.full = 0; this.nx7 = 1;
    const up = S.q0 >= 0 && t - S.qt < rideT(), lt = ok && !D.bot ? RND.lapH : RND.lapT, cH = pa ? Object.values(S.players).sort((x, y) => x.pis - y.pis || (x.bot ? 1 : 0) - (y.bot ? 1 : 0) || (x.vr || 0) - (y.vr || 0) || this.R() - .5) : [], ch = cH.find(p => p.pl !== D.pl && p.pl !== P.pl) || cH[0], T = Math.max(pa ? (ch.bot ? RND.pkb : RND.pk7)[(this.opt.exp || 0) > 3 ? 1 : 0] : RND.calm[ok ? 0 : 1], ok && !D.bot ? lt : 0); S.calm = r1(Math.max(t + T, up ? S.qt + rideT() + (PK.test(how) ? .3 : 1) : 0)); S.hg = r1(S.calm + RND.growl[0]); S.pe = r1(S.calm + RND.hide); this.hT = S.calm; this.fl = null; this.hatT = S.calm + .8; this.ft = t + RND.fan[0]; S.circ = { x: c.x, y: c.y, z: c.z, r: SWAP.r, u: 1e9, al: 1 };
    const oh = sw ? [sw.ox, sw.oy, sw.oz] : []; if (ok) { Object.assign(h, at, { ground: false, launch: null, ride: this.br[id] ? lapOf(c, lt) : null, soft: 0, drop: 0, fall: 0, up: 0, stun: 0, rush: 0, aim: 0, perched: 0, act: 0, lift: 0, turbo: 0, mob: lt }); S.lap = { id, pl: D.pl, t: r1(t), u: r1(t + lt), nk, h: 0, F }; this.fell[id] = S.lap.u + 1; } else S.lap = null;
    const q = this.slipIn(b, c, up); if (S.mp || !pa && pack2(tw[0])) S.cr = []; /* nema skrivanja, pa ni mrvica */ else this.crumbs(c, q); for (const o in S.players) { S.players[o].cd = { boo: r1(S.calm + .3) }; if (this.br[o]) this.br[o] = bot0(); }
    // tko je predaleko, njega jato donese na novi trg
    const tx = {}, G = L.filter(o => !(ok && o === id) && !this.P[o].launch && (PK.test(how) || hyp(this.P[o], c) > RND.far)), E = this.edge(c, G.length); G.forEach((o, k) => { const q = this.P[o], e = E[k], d = r1(clamp(Math.hypot(q.x - e[0], q.z - e[2]) / 30, 1.4, 2.4)); let top = q.y; for (let j = 0; j <= 12; j++) top = Math.max(top, floorAt(lerp(q.x, e[0], j / 12), lerp(q.z, e[2], j / 12), 60)); top += 4.5; for (let j = 2; j < 11; j++) { const x = lerp(q.x, e[0], j / 12), z = lerp(q.z, e[2], j / 12); while (top < 13 && (W.leafy(x, top, z, 1) || W.leafy(x, top + 1.8, z, 1))) top++; } tx[o] = { t: 0, d, x0: r1(q.x), y0: r1(q.y), z0: r1(q.z), x: e[0], y: r1(e[1] + .05), z: e[2], top: r1(top) }; Object.assign(q, { mob: d, fall: 0, ride: null, soft: 0, stun: 0, drop: 0 }); if (this.br[o]) q.launch = { ...tx[o] }; });
    // u Party zadnji bira iznenađenje (ne onaj tko upravo leti ni onaj tko se skriva), a runda iznenađenja u ostalim igrama je već određena
    S.pick = null; this.cM = Math.max(t + (Object.keys(tx).length || !this.br[this.pid] ? 2.6 : 1.7), up ? S.qt + rideT() + .3 : 0, ok ? t + lt : 0); /* ranije od toga traženje ne može početi */ if (pa) { S.pick = { ch: ch.pl, tw }; this.pkT = t + 1 + this.R(); } else if (tw.length) S.pick = { ch: "", tw, pk: 0 };
    S.res = { how, id: D.pl, nx: P.pl, why: nx.why, f, w, lap: ok ? 1 : 0, x2, zr: old?.zr }; this.emit({ k: "kolo", ...S.res, n: S.round, sw, q: S.q, ar: S.ar, b: [r1(b.x), r1(b.y), r1(b.z), r1(b.yaw)], rd: S.rd, cr: S.cr, circ: S.circ, away: S.away, calm: S.calm, pe: S.pe, hg: S.hg, mp: S.mp, L: S.lap, pick: S.pick, h: ok ? [at.x, at.y, at.z, at.yaw, at.vx, at.vz].map(r1) : null, oh, tx, F });
  }
  // zauzme mjesto goluba koji upravo stoji, što dalje od lovaca: na ekranu se ne pomakne ništa; ako jato još slijeće, sleti s njim
  slipIn(b, c, up) {
    const S = this.S, t = S.t, o = {}, L = []; for (let i = 0; i < COMMON_N; i++) { const k = commonAt(i, t, S.away, o); if (!up && k !== 0) continue; const q = up ? homeOf(i) : o; let m = 99; for (const id in this.P) if (id !== this.pid) m = Math.min(m, hyp(this.P[id], q)); L.push({ i, x: q.x, y: q.y, z: q.z, yaw: up ? b.yaw : o.yaw, v: Math.min(m, 7) - (!up && (o.walk || o.hop) ? 3 : 0) - Math.max(0, hyp(q, c) - 9) * .5 + this.R() * 5 }); }
    const q = L.sort((x, y) => y.v - x.v)[0] || { i: 0, ...homeOf(0), yaw: 0 }; b.low = 1; Object.assign(b, { x: q.x, y: q.y + BR, z: q.z, yaw: q.yaw, pitch: 0, bank: 0, vx: 0, vy: 0, vz: 0, sp: 0, perched: 1, act: 1, walk: 0, peck: 0, run: 0, stun: 0, turbo: 0, lift: 0, cs: 0, kb: null }); if (up) { S.rd = { i: q.i, x: r1(q.x), y: r1(q.y), z: r1(q.z) }; setQ(S); this.fallIn(b); } else S.away[q.i] = { a: t, b: t + 200, k: 1 }; return q;
  }
  fallIn(b) { const o = rideAt(this.S, O); if (o) Object.assign(b, { x: o.x, y: o.y + BR, z: o.z, yaw: o.yaw, perched: 0, act: 0, flap: 1, vx: 0, vy: 0, vz: 0, sp: 0 }); }
  // dok pobjednik leti: skupine iz jata već trče prema mrvicama, a golub smije pojesti prvu
  calm7(b, dt) {
    const S = this.S, t = S.t, q = S.pick; this.trips(); if (S.rd && t - S.qt >= rideT()) { S.away[S.rd.i] = { a: t, b: t + 200, k: 1 }; S.rd = null; setQ(S); if (this.br[this.pid]) Object.assign(b, { perched: 1, act: 1, flap: 0, y: Math.max(0, birdFloor({ x: b.x, y: b.y + .5, z: b.z })) + BR }); }
    if (S.fan.length) S.fan = S.fan.filter(f => t < f.u + 9); if (!S.rd && !S.mp && t > this.ft) { this.ft = t + lerp(RND.fan[1], RND.fan[2], this.R()); this.group(); } if (q && q.pk === undefined && t > this.pkT) { const p = S.players[this.seat(q.ch)]; if (!p || p.bot) { const i = q.tw.findIndex(pack2); this.choose(i >= 0 && this.R() < .55 ? i : this.R() * 3 | 0); } }
    if (!S.rd && !S.mp && S.eat < 1) this.nibble(b, dt);
  }
  // mir je gotov: sad se traži, a ako je runda drukčija, svi to vide
  open7() {
    this.grudge(); const S = this.S, t = S.t, P = S.players[this.pid], q = S.pick; let tw = (typeof window !== "undefined" && window.__tw) || (q ? q.tw[q.pk ?? this.R() * q.tw.length | 0] : ""); this.sd6(tw); S.pick = null; if (S.mp && tw === "disko") tw = ""; S.tw = tw; S.ev = TW_EV[tw] || []; if (pack2(tw)) { P.hid--; /* bomba nije skrivanje */ }
    this.hT = t; this.fl = null; S.hg = r1(S.eat ? Math.max(S.hg, t + 5) : t + RND.growl[0]); S.pe = r1(t + RND.hide); this.hicT = t + 2 + this.R() * 2; const go = tw === "disko" ? Disco.start(this, arenas(S.q)[S.ar]) : null; if (!pack2(tw)) this.tony0(); this.emit({ k: "obrat", tw, tn: S.tn, ev: S.ev, s: r1(S.pe - t), hg: S.hg, go }); if (pack2(tw)) return this.hot0(); if (S.mp) { S.rl = S.mp; for (const id of this.hunters()) S.fz = { ...S.fz, [S.players[id].pl]: 1 }; this.chase("mp"); }
  }

  // ---------------- korak ----------------
  update(dt) {
    const S = this.S; if (S.end) { S.t += dt; return; } setQ(S); S.t += dt; if (S.du) { if (S.slow && S.t > S.slow.u) S.slow = null; return Duel.step(this, this.bird()); } S.wait = Math.max(0, S.wait - dt); if (!S.wait) S.roundT += dt; const t = S.t, b = this.bird(), me = S.players[this.pid], on = !S.wait && (S.ph === "hide" || S.ph === "race") && !calm(S); b.hv = S.fin?.c ? 1 : 0; if (on && !S.hot) { (this.lg ??= {})[me.pl] = t; if (S.ph === "race" && t > (this.duT || 0)) { this.duT = t + .5; const L = this.due7(); if (L.length) this.emit({ k: "duzan", L, fz: S.fz }); } }
    for (const id in this.br) if (id === this.pid) S.rd ? this.fallIn(b) : this.birdBot(b, dt); else { const h = this.P[id]; if (h.ride) h.ride.bird ? this.lapBird(id, dt) : this.rideBot(id, dt); else if (Kip.isKip(S)) Kip.bot(this, id, dt); else if (Egg.isEgg(S)) Egg.bot(this, id, dt); else if (Ball.isBall(S)) Ball.bot(this, id, dt); else if (S.ph === "race" && !S.wait) turned(S, id) ? this.flockB(id, dt) : this.chaseBot(id, dt); else if (S.ph === "res" && !S.wait || calm(S)) this.lapBot(id, dt); else this.seekBot(id, dt); if (h.drop) { const mo = h.drop > 1; h.drop = 0; this.dropOn(id, h.x, h.y, h.z, mo); } }
    if (S.lap && t > S.lap.u + 1.7) S.lap = null; if (S.slow && t > S.slow.u) S.slow = null; if (S.red && t > S.red.u) S.red = null;
    if (on) { me.gt += dt; if (S.mode === "vrijeme") { if (S.ph === "race" && !S.hot && this.score(me, dt)) return; } else me.vr = me.gt; }
    if (S.ph === "card") { if (!S.wait) this.open6(); } else if (S.ph === "hide") this.hide(b, dt); else if (S.ph === "race") { if (S.hot) this.hot6(b); else { this.race6(b); if (S.ph === "race" && !S.end) { this.trips(); this.handbag(dt); } } } else if (S.ph === "res") { if (t >= S.pe) return this.turn(); }
    if (S.end) return; this.poopStep(dt); for (const i in S.away) if (t > S.away[i].b) delete S.away[i];
  }
  act(id, a) {
    const S = this.S, t = S.t; if (a.a === "du") return S.players[id] && !S.end ? Duel.act(this, id, a) : undefined; if (S.du && a.a !== "mik") return; if (!S.players[id] || S.end || /^(alat|kupi|podvala|skill)$/.test(a.a) || turned(S, id) && /^(pogodi|pucanj)$/.test(a.a)) return; if (a.a === "tres") { if (Number.isFinite(a.x + a.y + a.z) && Math.hypot(a.x - this.P[id].x, a.z - this.P[id].z) < 5) this.dropOn(id, a.x, a.y, a.z, a.m); return; } if (a.a === "pogodi" && a.w === "golub" && a.j) return this.grab(id, 6); if (a.a === "pogodi" && this.fp7?.[id]) this.fp7[id].hit = 1; if (a.a === "pogodi" && a.w === "mjehur") return this.popB(id, a); if (a.a === "skoci") return this.leapt(id, a.T, a.ok, 0, a.ld, a.tr); if (a.a === "boing") return this.hopped(id, a.i); if (S.lap && a.a === "izmet" && id === S.lap.id) { if (t < S.lap.u + .4 && t > (this.lpT || 0) && Math.hypot(a.x - this.P[id].x, a.z - this.P[id].z) < 6) { this.lpT = t + .26; const q = { x: a.x, y: a.y, z: a.z, vx: a.vx || 0, vy: a.vy || 0, vz: a.vz || 0, by: id }; this.poops.push(q); this.emit({ k: "izmet", ...q }); } return; } if (a.a === "pogodi" && (a.w === "slavlje" || a.w === "lovac" && a.i === S.lap?.id && t < S.lap.u)) return this.shotDown(id); if (a.a === "izmet") { if (S.hot || S.ph !== "race" && !(S.ph === "res" && S.res?.lap)) return; super.act(id, a); if (S.ph === "res" && this.pt > t + .9) this.pt = t + .3; return; } if (a.a === "nalet") { if (id === this.pid && !S.hot) this.roll(a.s); else if (id === this.pid && S.ph === "race" && t > (this.dsh || 0)) { const b = this.bird(); this.dsh = t + RND.dash[1] - .4; this.emit({ k: "nalet", id, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); } return; }
    if (a.a === "bira") { if (S.players[id].pl === S.pick?.ch) this.choose(a.i); return; }
    if (a.a === "gurni") return void (Kip.isKip(S) ? Kip.push(this, id) : Egg.isEgg(S) ? Egg.push(this, id) : Ball.isBall(S) ? Ball.kick(this, id) : this.gura(id)); if (a.a === "sudar") return void (id === this.pid && Ball.flat(this, a.o, a.how)); if (a.a === "sjedi") return void Egg.sit(this, id, a.i);
    if (a.a === "glasno") return void (Kip.isKip(S) && Kip.heard(this, id));
    if (a.a === "ples") return void Disco.press(this, id, a); if (a.a === "pljes") return void Disco.clap(this, id);
    if (a.a === "leti") { if (id === this.pid) this.go6(); return; }
    if (a.a === "glava") { if (id === this.pid && S.ph === "hide") S.hat ? this.off("sam") : this.mount(a.id); return; }
    if (a.a === "mik") { S.players[id].mic = a.on ? 1 : 0; return; } // Loud mode: igra pravim glasom
    // golub koji igra glasom nije uspio šutjeti: COO! iznad njega vide svi
    if (a.a === "coo") { const b = this.bird(); if (id === this.pid && S.ph === "hide" && !S.wait && b.act && b.perched === 1 && t > (this.cooT || 0)) { this.cooT = t + 2; this.coo = (this.coo || 0) + 1; S.players[id].coo = (S.players[id].coo || 0) + 1; this.emit({ k: "stuc", v: 1, id, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); } return; }
    if (a.a === "gutni") { if (id === this.pid && S.ph === "hide" && S.tw === "stuc" && this.hicN === this.hicT) { this.hicO = 1; S.players[id].gut = (S.players[id].gut || 0) + 1; } return; }
    if (a.a === "poskok") { const b = this.bird(); if (id === this.pid && S.ph === "hide" && b.act && b.perched === 1 && t > (this.hopT || 0)) { this.bw = null; this.hopT = t + .55; S.players[id].hop = (S.players[id].hop || 0) + 1; this.emit({ k: "poskok", x: b.x, y: b.y, z: b.z }); } return; }
    super.act(id, a);
  }

  // pobjednika u letu smiju skinuti: drugi pogodak ga sruši
  shotDown(id) {
    const S = this.S, t = S.t, q = S.lap, h = q && this.P[q.id]; if (!q || id === q.id || id === this.pid || t > q.u || t < (this.bkT || 0)) return; this.bkT = t + .16; const n = (q.h || 0) + 1, dn = n > 1 ? 1 : 0; S.lap = { ...q, h: n, nk: 1, u: dn ? r1(t) : q.u }; if (dn) { const P = S.players[id]; P.skinuo = (P.skinuo || 0) + 1; this.fell[q.id] = t + 2; if (this.br[q.id]) lapEnd(h); } this.emit({ k: "bok", id, o: q.id, lap: 1, dn, L: S.lap, x: r1(h.x), y: r1(h.y), z: r1(h.z) });
  }

  // ---------------- bot lovac u traženju ----------------
  // zna samo ono što vidi i čovjek: gdje je nestala mrvica, tko nije poskočio i tko je deblji od ostalih
  seekBot(id, dt) {
    const S = this.S, p = this.P[id], B = this.br[id], t = S.t, R = Math.random, b = this.bird(), c = arenas(S.q)[S.ar], still = { f: 0, r: 0, yaw: p.yaw }; p.q = 0; p.aim = 0; p.nv = 2; if (S.ph !== "hide" || S.wait || p.fall > 0 || p.launch || p.mob > 0) { if (p.mob > 0 || p.fall > 0 || p.launch) B.tg = B.wu = B.lk = B.go = null, B.nx = t + .7; stepHunter(p, still, dt, S.ev); return; }
    if (B.qh !== this.hT) { B.qh = this.hT; B.qs = this.hT + (S.dk ? 3.2 : S.mp ? 0 : lerp(RND.still[0], RND.still[1], R())); B.hu = this.hunters().some(h => !S.players[h].bot) ? this.hT + HUM.quiet * (.85 + R() * .45) : 0; if (B.hu && !S.dk && !S.mp) B.qs = this.hT + lerp(HUM.still[0], HUM.still[1], R()); B.bo = Math.max(B.bo ?? t + 1.5 + R() * 4, B.hu); B.bl = this.hT + STRIP.go[0] + R() * STRIP.go[1]; }
    const sq = S.sus && Math.min(1, .75 * lerp(RIV.eye[0], RIV.eye[1], this.kk(id))) > (B.hw ??= R()) ? S.sus.L : null; const at = q => q.me ? { x: b.x, y: b.y - BR, z: b.z } : commonAt(q.i, t, S.away, O) === 0 ? { x: O.x, y: O.y, z: O.z } : null, near = (x, z, r, f) => { const L = []; for (let i = 0; i < COMMON_N; i++) if (commonAt(i, t, S.away, O) === 0 && Math.hypot(O.x - x, O.z - z) < r) L.push({ i, w: 1 + chub(i) * f }); if (!S.hat && Math.hypot(b.x - x, b.z - z) < r) L.push({ me: 1, w: 1 + S.eat * f }); return L; }, draw = L => { let s = 0; for (const q of L) s += q.w; s *= R(); return L.find(q => (s -= q.w) <= 0) || L.at(-1); }, lz = B.hu ? clamp((t - this.hT - HUM.soft[0]) / HUM.soft[1], HUM.soft[2], 1) : 1, K = lerp(RIV.eye[0], RIV.eye[1], this.kk(id)) * lz;
    // golub sjedi nekome na glavi: ostali ga nakon nekog vremena primijete, a onaj tko ga nosi nikad
    if (S.hat) { if (S.hat.id === id) { if (B.tg?.me) B.tg = B.wu = null; } else { if (B.ht !== S.hat.t) { B.ht = S.hat.t; B.hs = t + lerp(TOP.bot[0], TOP.bot[1], Math.min(1, this.kk(id))) * (.7 + R() * .6); } if (t > B.hs && !B.wu && !B.tg?.hd && hyp(p, b) < 30 && seen({ x: p.x, y: p.y + EYE, z: p.z }, b)) B.tg = { me: 1, hd: 1, t0: t, u: t + 5, ok: .75 }; } } else if (B.tg?.hd) B.tg = B.wu = null;
    if (S.dk) Disco.eye(this, id, p, B);
    if (S.tw === "noc" && !S.hat && !B.tg?.me && t > (B.lgt || 0)) { B.lgt = t + .25; if (litBy(p, b) && R() < lerp(NIGHT.see[0], NIGHT.see[1], Math.min(1, this.kk(id))) * lz) { B.tg = { me: 1, t0: t + .5 + B.rt + R() * .6, u: t + 3.4, ok: .85 }; B.wu = null; } } /* vidio je oči u mraku */
    if (this.nom && B.fcs !== this.nom && t > this.nom.t + .3) { B.fcs = this.nom; if (!S.hat && eyesOn(p, b) && R() < lerp(FACE.see[0], FACE.see[1], Math.min(1, this.kk(id))) * lz) { B.nom = this.nom; B.tg = { me: 1, t0: t + .45 + B.rt + R() * .7, u: t + 3.6, ok: .85 }; B.wu = null; } } /* vidio je lice */
    if (this.nom && B.nom !== this.nom && t > this.nom.t + .5 + B.rt) { B.nom = this.nom; if (!B.tg?.me && hyp(p, this.nom) < 18 && R() < FACE.near * K) { const L = near(this.nom.x, this.nom.z, 2.7, .55); if (L.length) B.tg = { ...draw(L), t0: t + .3 + R() * .7, u: t + 4, ok: .8 }; } }
    if (S.tw === "stuc") { const n = this.hicC || 0; if (n !== (B.hic ?? n) && hyp(p, b) < 14 && R() < .3 * K) B.tg = { me: 1, t0: t + .5 + R() * .6, u: t + 3.4, ok: .8 }; B.hic = n; }
    if ((this.coo || 0) !== (B.coo ?? this.coo ?? 0) && hyp(p, b) < 26 && R() < .6 * K) B.tg = { me: 1, t0: t + .4 + R() * .6, u: t + 3.4, ok: .9 }; B.coo = this.coo || 0;
    if (S.sus && B.sus !== S.sus.t && t > S.sus.t + B.rt) { B.sus = S.sus.t; const n = S.sus.L.length + 1; const rb = B.rob === S.sus.t; if (!B.tg && hyp(p, b) < 22 && R() < (rb ? PEREC.rob * Math.max(K, .7) : (n < 4 ? .9 : n < 9 ? .4 : .16) * K)) { const L = S.sus.L.filter(i => commonAt(i, t, S.away, O) === 0).map(i => ({ i, w: 1 + chub(i) * .8 })); L.push({ me: 1, w: 1 + S.eat * .8 }); B.tg = { ...draw(L), t0: t + .3 + R() * .8, u: t + 4, ok: .8 }; } if (R() < .45 * K) B.bo = Math.max(B.hu || 0, Math.min(B.bo ?? 1e9, t + .5 + R() * 1.6)); }
    if (S.red && B.red !== S.red.t && t > S.red.t + .15 + B.rt) { B.red = S.red.t; if (hyp(p, b) < BOO.r + 7 && R() < .7 * K) B.tg = { me: 1, t0: t, u: t + 3, ok: 1 }; }
    { const q = this.cl, C = SNITCH.bot; if (q && B.sn !== q.t && t > q.t + .42 + B.rt + (B.sd ??= lerp(C.rt[0], C.rt[1], R()))) { B.sn = q.t; B.sd = null; if (t < q.t + 2.6 && !S.hat && !S.dk && !B.wu && (!B.tg || B.tg.bl) && hyp(p, q) < C.see && R() < lerp(C.p[0], C.p[1], Math.min(1, this.kk(id))) * lz) { const M = near(q.x, q.z, C.d, .35).filter(e => { const v = at(e), d = v && hyp(v, q), u = v && Math.abs(wrap(Math.atan2(-(v.x - q.x), -(v.z - q.z)) - q.a)); return v && d > .6 && u < C.w + .45 / d && !(e.i !== undefined && e.i === S.tn?.i); }); if (M.length) { B.tg = { ...draw(M), t0: t + .05, u: t + 2.6, ok: .92, bl: 1 }; B.nx = t; } } } } // pokazao mu je cinkaroš
    if (!S.dk && !S.mp && !B.tg && t > Math.max(B.bl, B.nx || 0)) { const h = S.players[this.pid].bot ? 2 : 0, K9 = clamp((this.kk(id) - 1) / 1.1, 0, 1), wm = t - this.hT > lerp(STRIP.luck[h], STRIP.top[0], K9) ? lerp(STRIP.luck[h + 1], STRIP.top[1], K9) : 0, TP = this.tonyP({}), L = near(p.x, p.z, 13, .35).filter(q => (!q.me || wm) && !(TP && (q.i === S.tn.i ? t < S.tn.t + TONY.ok || R() > TONY.oops : R() < TONY.shy && hyp(at(q) || p, TP) < TONY.r))); for (const q of L) if (q.me) q.w *= wm; /* oko Big Tonyja računala radije ne pucaju */ if (L.length) B.tg = { ...draw(L), t0: t + .05, u: t + 2.4, ok: .92, bl: 1 }; else { B.nx = t + .4; B.gu = 0; } } // na slijepo: bilo koji golub u blizini
    if (S.dk && !B.tg && !B.lk && t > (B.nx || 0)) { let L = near(p.x, p.z, 11, 0); if (sq) { const M = L.filter(q => q.me || sq.includes(q.i)); if (M.length) L = M; } if (L.length) { const q = L[R() * L.length | 0], f = q.me ? S.eat : chub(q.i); B.lk = { ...q, u: t + .6 + R() * .8, p: lerp([.02, .14, .34, .5][Math.floor(f)], [.14, .34, .5, .5][Math.floor(f)], f % 1) * K }; } else B.nx = t + .5; }
    if (B.lk && t > B.lk.u) { const q = B.lk; B.lk = null; B.nx = t + .5 + R() * 1.1; if (R() < q.p) B.tg = { i: q.i, me: q.me, t0: t + .2, u: t + 4, ok: .75 }; }
    if (B.tg && t > B.tg.u && !B.wu) B.tg = null; let q = B.tg && at(B.tg); if (B.tg && !q) B.tg = B.wu = null;
    // kamo: u šetnji oko preostalih mrvica, a s metom na oku bliže njoj
    if (S.dk) { if (!B.go || t > B.gu || B.dq !== S.dk.t0) { B.dq = S.dk.t0; B.go = Disco.spot(this, p); B.gu = t + 2.6 + R() * 3; B.sp = .5 + R() * .35; } } else if (B.go && t < (B.sy || 0)) { /* stoji i gleda oko sebe */ } else if (B.hu && B.go && B.sg !== B.go && Math.hypot(B.go.x - p.x, B.go.z - p.z) < .8) { B.sg = B.go; B.sy = t + lerp(PEREC.st[0], PEREC.st[1], R()); } else if (!B.go || t > B.gu || Math.hypot(B.go.x - p.x, B.go.z - p.z) < .8) { const L = S.cr.filter(e => !e.e), sr = sq && R() < .75 ? R() * (sq.length + 1) | 0 : -1, e = sr >= 0 && at(sr < sq.length ? { i: sq[sr] } : { me: 1 }) || L[R() * L.length | 0] || c; for (let k = 0; k < 12; k++) { const a = R() * 6.283, d = 3.5 + R() * 4.5, x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d; if (Math.hypot(x - c.x, z - c.z) < SWAP.r + 1 && !hitBox(x, .3, z) && W.ray(p.x, p.y + .9, p.z, (x - p.x) / Math.hypot(x - p.x, z - p.z), 0, (z - p.z) / Math.hypot(x - p.x, z - p.z), Math.hypot(x - p.x, z - p.z)) >= Math.hypot(x - p.x, z - p.z) - .2) { B.go = { x, z }; break; } } B.go ??= { x: c.x, z: c.z }; B.gu = t + 2.5 + R() * 3.5; B.sp = .45 + R() * .35; }
    const lk = B.lk && at(B.lk), face = q || lk, eye = { x: p.x, y: p.y + EYE, z: p.z }, ru = bare(S), nr = ru ? RUKE.near : 9, far = q ? hyp(q, p) : 0, gx = q && far > nr ? q.x : B.go.x, gz = q && far > nr ? q.z : B.go.z, mv = Math.atan2(-(gx - p.x), -(gz - p.z)); let yaw = face ? Math.atan2(-(face.x - eye.x), -(face.z - eye.z)) : S.dk ? Math.atan2(-(S.dk.x - p.x), -(S.dk.z - p.z)) : mv, pitch = face ? Math.atan2(face.y + .35 - eye.y, Math.max(1, hyp(face, eye))) : -.12;
    if (B.wu?.l) { yaw = Math.atan2(-(B.wu.l.x - eye.x), -(B.wu.l.z - eye.z)); pitch = Math.atan2(B.wu.l.y + .35 - eye.y, Math.max(1, hyp(B.wu.l, eye))); } p.yaw = wrap(p.yaw + wrap(yaw - p.yaw) * damp(6, dt)); p.pitch = lerp(p.pitch || 0, pitch, damp(6, dt)); p.q = B.lk ? 1 : 0; p.aim = B.wu && !ru ? 1 : 0; if (ru && B.tg && !B.tg.x7) { B.tg.x7 = 1; B.tg.u += 2.5; }
    const f = B.wu || lk && !q || !q && t < (B.sy || 0) ? 0 : q && far <= nr ? 0 : ru && q ? 1 : S.dk && Math.hypot(gx - p.x, gz - p.z) < .5 ? 0 : (B.sp || .6), df = wrap(mv - p.yaw), x0 = p.x, z0 = p.z; stepHunter(p, { yaw: p.yaw, f: f * Math.cos(df), r: -f * Math.sin(df), sprint: ru && !!q, aim: 0, jump: B.jp > 0 }, dt, S.ev); B.jp = Math.max(0, (B.jp || 0) - dt); if (f && Math.hypot(p.x - x0, p.z - z0) < f * dt) { if ((B.st = (B.st || 0) + dt) > .5) { B.st = 0; B.gu = 0; B.jp = .3; } } else B.st = 0;
    // BOO! kad je među njima
    if (!S.dk && t > (B.bo ??= t + 1.5 + R() * 4) && !B.wu && t > (S.players[id].cd.boo || 0)) { const n = near(p.x, p.z, BOO.r * .75, 0).length; B.bo = t + (n > 3 ? 5.5 + R() * 5 : .8); if (n > 3) this.act(id, { a: "boo" }); }
    // nanišani, pa opali: tko se u međuvremenu makne za metar, izbjegne metak
    if (B.tg && !B.tg.bl && t < B.qs) { B.tg.t0 = Math.max(B.tg.t0, Math.min(B.qs, B.tg.t0 + 1.6)); }
    const bl = B.tg?.bl, W1 = bl && !B.tg.me ? STRIP.wind : WIND; if (q && !B.wu && t > B.tg.t0 && (bl || t > B.qs) && far < (ru ? RUKE.near + 1 : 15) && Math.abs(wrap(yaw - p.yaw)) < .25 && t > (this.wn || 0) && (bl || t > (B.cl || 0))) { const d = ru ? lerp(RUKE.wind[0], RUKE.wind[1], R()) : lerp(W1[0], W1[1], R()); B.wu = { t: t + d, l: null }; this.wn = t + (bl ? .12 : .45); this.emit({ k: "cilja", id, d: r1(d), x: r1(p.x), y: r1(p.y + EYE), z: r1(p.z), f: B.tg.me ? 0 : 1 }); }
    if (!B.tg) B.wu = null; if (B.wu && !B.wu.l && t > B.wu.t - .3 && q) B.wu.l = { ...q }; if (B.wu && t >= B.wu.t) { const l = B.wu.l || q, T = B.tg; B.wu = null; B.tg = null; B.nx = t + (S.dk ? 1 + R() * 1.4 : lerp(STRIP.bot[0], STRIP.bot[1], Math.min(1, this.kk(id))) * (.7 + R() * .5) - .45); B.cl = t + (T.bl && !T.me ? 0 : SHOT_GAP[0] * .7); if (!l || !q) return; if (ru) { /* baci se; pri padu vrijedi onaj koji je pod rukama */ const j = flop(p, l); if (R() > T.ok) j.yaw += .32 * (R() < .5 ? 1 : -1); leap(p, j); this.flop7(id, j.T); const F = this.fp7?.[id]; later(this, j.T, () => { if (S.end || S.ph !== "hide" || !S.players[id] || id === this.pid) return; const o = under(S, p, this.bird(), id); p.vx *= .5; p.vz *= .5; if (!o) return; if (F) F.hit = 1; o.me ? this.got6(id, B.w0 || t) : this.wrongBird(id, o.i); }); return; } const X = l.x - eye.x, Y = l.y + .35 - eye.y, Z = l.z - eye.z, D = Math.hypot(X, Y, Z), hit = hyp(l, q) < .75 && R() < T.ok; const j = hit ? 0 : .05 * (R() < .5 ? 1 : -1), d = [X / D + j, Y / D, Z / D - j]; this.emit({ k: "pucanj", id, w: S.players[id].role, o: [r1(eye.x + d[0] * .7), r1(eye.y - .1), r1(eye.z + d[2] * .7)], d }); if (hit) later(this, D / TYPES[S.players[id].role].weapon.speed, () => { if (S.end || S.ph !== "hide") return; T.me ? this.got6(id, t) : this.wrongBird(id, T.i); }); }
  }
  // računalo je pogodilo skrivenog igrača: tko u zadnji čas poskoči, izbjegne metak, a perje izgubi golub do njega
  got6(id, w) { const S = this.S, b = this.bird(), hp = (this.hopT || 0) - .55; if (this.br[this.pid] || S.hat || hp < w - STRIP.hop) return this.hurt(id, "metak"); const T = this.tonyP(); if (T && hyp(T, b) < 3.2 && S.t > S.tn.t + TONY.ok) return this.tony(id, 1); let n = -1, d = 3.2; for (let i = 0; i < COMMON_N; i++) if (commonAt(i, S.t, S.away, O) === 0) { const e = hyp(O, b); if (e < d) { d = e; n = i; } } if (n >= 0) this.wrongBird(id, n, 1); else this.emit({ k: "fijuk", id, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); }

  // ---------------- bot lovac u potjeri ----------------
  // trči pred goluba, digne pušku (golub to vidi), nanišani i opali; vještina mu skraćuje pripremu i smanjuje rasap
  // liga: kad igrač vodi, protivnici se trgnu, a kad gubi, malo popuste
  drift() { const S = this.S, L = Object.values(S.players), H = L.filter(p => !p.bot); if (!this.opt.lg || H.length !== 1) return 0; const v = p => S.mode === "vrijeme" ? (p.vr || 0) / (S.goal / 3) : p.pis || 0; const C = L.filter(p => p.bot), hit = clamp(((H[0].hits || 0) - C.reduce((a, p) => a + (p.hits || 0), 0) / (C.length || 1)) * RIV.dh, 0, 1); return clamp((v(H[0]) - Math.max(0, ...C.map(v)) + hit) * RIV.dr[0], RIV.dr[1], RIV.dr[2]) * clamp(1.6 - this.k * .6, .5, 1); }
  lead() { const S = this.S; if (this.opt.lg || S.les || S.end) return 0; const v = p => S.mode === "vrijeme" ? (p.vr || 0) / (S.goal / 3) : p.pis || 0, P = S.players[this.pid]; return clamp((v(P) - Math.max(0, ...Object.values(S.players).filter(p => p !== P).map(v))) * RIV.lf[0], -RIV.lf[1], RIV.lf[1]); }
  // tko sam uvjerljivo vodi protiv računala, dobije osobnog neprijatelja: do osvete lovi samo njega i trudi se više
  grudge() {
    const S = this.S, L = Object.values(S.players), H = L.filter(p => !p.bot), C = Object.keys(S.players).filter(k => S.players[k].bot && k !== this.pid); if (this.grN || S.les || S.end || H.length !== 1 || !C.length) return; const h = H[0], v = p => S.mode === "vrijeme" ? (p.vr || 0) / S.goal * 3 : p.pis || 0; if (v(h) - Math.max(...L.filter(p => p.bot).map(v)) < (S.mode === "vrijeme" ? 1.25 : 2)) return;
    const n = k => h.rob?.[S.players[k].pl] || 0, id = C.sort((a, b) => n(b) - n(a) || this.R() - .5)[0]; this.grN = 1; S.gr = S.players[id].pl; this.emit({ k: "zamjera", id, pl: S.gr });
  }
  kk(id) {
    const P = this.S.players; if (!this.nat) { const L = Object.values(P).filter(q => q.bot), v = L.map((q, i) => NAT[q.name] ?? [.2, 0, -.2][i % 3]), m = v.reduce((a, b) => a + b, 0) / (L.length || 1); this.nat = {}; L.forEach((q, i) => { this.nat[q.pl] = clamp(v[i] - m, -.3, .3); }); }
    return clamp(this.k + this.drift() + this.lead() * (id === this.pid ? -1 : 1) + (this.S.gr === P[id].pl && !P[this.pid].bot ? RIV.gr : 0) + (swell(this.S.crown, P[this.pid].pl) - 1) * SWELL.bot + (this.nat[P[id].pl] || 0) * lerp(.6, 1, Math.min(1, this.k)), 0, RIV.top);
  }
  chaseBot(id, dt) {
    const S = this.S, p = this.P[id], B = this.br[id], role = S.players[id].role, w = TYPES[role].weapon, b = this.bird(), t = S.t, R = Math.random, k0 = this.kk(id), k1 = clamp(k0 * (this.kr ?? 1), 0, RIV.top), k = S.players[this.pid].bot && !globalThis.__bb ? Math.min(lerp(.4, RIV.bb, clamp((k0 - .45) / .5, 0, 1)) + RIV.bb2 * clamp((k0 - 1.2) / 1.1, 0, 1), k1) : k1, F = !S.fin?.sh ? S.fin : S.players[this.pid].bot ? this.f9 || S.fin : { x: b.x + (b.vx || 0) * 3, z: b.z + (b.vz || 0) * 3 }, q = v => v[1] < v[0] ? Math.max(v[1] * .42, lerp(v[0], v[1], k)) : Math.min(1, lerp(v[0], v[1], k)), e = { x: p.x, y: p.y + EYE, z: p.z }, to = (x, z) => Math.atan2(-(x - p.x), -(z - p.z)); p.q = 0; p.aim = 0; p.nv = S.hot ? 1 : 2; p.ch = S.hot?.z ? zarV(S, id) * lerp(.86, .97, Math.min(1, k)) : S.hot ? S.players[this.pid].bot ? 1 : lerp(HOT.ch[0], HOT.ch[1], clamp(k / 1.5, 0, 1)) : trk(S, hyp(b, p)) * (bare(S) ? RUKE.run : 1);
    const ru = bare(S), hu = !S.players[this.pid].bot; if (p.fall > 0 || p.mob > 0 || p.launch) { B.wu = B.dw = null; B.see = 0; if (B.hb && p.fk === 4 && p.fall > 0 && !p.ground) hopSteer(p, b, B.hb.u - t, dt, B.hb.x, B.hb.z); else B.hb = null; stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev); if (p.fk === 4 && p.fall > 0 && !p.ground && t >= S.safe) this.grab(id); return; }
    const D = Math.hypot(b.x - e.x, b.y - e.y, b.z - e.z); if ((B.dl = (B.dl ?? R() * .1) - dt) < 0) { B.dl = .12; B.vis = D < 70 && W.sees(e, b); } B.see = B.vis ? (B.see || 0) + dt : Math.max(0, (B.see || 0) - dt * 2);
    if (t > (B.rp || 0) && S.hot) this.flee(p, B, b); else if (t > (B.rp || 0)) { B.rp = t + .45 + R() * .35; const dF = hyp(F, b) || 1, m = Math.min(1, clamp(D / 9, 0, 2.2) * q(RIV.lead) * 8 / dF), x = b.x + (F.x - b.x) * m, z = b.z + (F.z - b.z) * m, A = findPath(p.x, p.z, x, z); B.path = A.length ? A : [[x, z]]; }
    while (B.path.length && Math.hypot(B.path[0][0] - p.x, B.path[0][1] - p.z) < 1.5) B.path.shift();
    // trampolin na putu: tko ga primijeti i ima goluba ispred sebe, skrene na njega
    const TR = S.hot || F.sh ? null : S.fin?.T; if (TR && B.hrr !== S.fin.t) { B.hrr = S.fin.t; B.hch = TR.map(() => -1); B.hi = -1; B.hcd = 0; }
    if (TR && t > (B.hz || 0)) { B.hz = t + .25; B.hi = -1; TR.forEach((q, i) => { const X = q[0] - p.x, Z = q[1] - p.z, d = Math.hypot(X, Z); if (d > HOPS.see || D < 5 || D > HOPS.reach || X * (b.x - p.x) + Z * (b.z - p.z) < 0 || B.hch[i] === 0) return; if (B.hch[i] < 0) B.hch[i] = R() < (hu ? lerp(HOPS.bot[0], HOPS.bot[1], Math.min(1, k)) : HOPS.bb) ? 1 : 0; if (B.hch[i]) B.hi = i; }); }
    const tq = TR && B.hi >= 0 && !B.wu && !B.dw ? TR[B.hi] : null, mv = tq ? to(tq[0], tq[1]) : B.path.length ? to(...B.path[0]) : p.yaw; let f = tq || B.path.length ? 1 : 0;
    if (TR && p.ground && !B.dw && t > (B.hcd || 0)) { const i = hopAt(TR, p); if (i >= 0) { const q = hopTo(p, b, mv), m = Math.min(1, k), er = lerp(HOPS.er[0], HOPS.er[1], m), go = q.ok && t + q.T > S.safe + .15 && (hu ? t + q.T > (this.nx || 0) && t > (this.at6 || 0) : !(B.lt > t)); B.wu = null; B.hi = -1; B.hch[i] = 0; B.hcd = t + HOPS.again; B.lt = Math.max(B.lt || 0, t + q.T + 1.6);
      if (go) { if (hu) { this.ht6 = t + q.T; this.at6 = t + q.T + .4; this.nx = t + q.T + this.gap6(k); this.emit({ k: "zalet", id, d: r1(q.T), h: +q.T.toFixed(2), pw: this.pfw(), w: 0, tr: i + 1, x: r1(p.x), y: r1(p.y), z: r1(p.z) }); } B.hb = { u: t + q.T, x: (R() + R() - 1) * er, z: (R() + R() - 1) * er }; leap(p, q); p.y += .25; this.leapt(id, q.T, 1, 1, 0, i + 1); } else { hopUp(p, mv); this.hopped(id, i); }
      return; } }
    // nišan: kamo će golub stići dok metak leti; malo prije hica se zaključa, pa ga nagli zaokret izbjegne
    const tt = D / w.speed, L = q(RIV.lock), g = B.wu?.l || { x: b.x + (b.vx || 0) * (tt + (B.wu ? L : 0)), y: b.y + (b.vy || 0) * tt, z: b.z + (b.vz || 0) * (tt + (B.wu ? L : 0)) }, look = B.wu || B.vis && !S.hot, yaw = look ? to(g.x, g.z) : mv, pitch = look ? Math.atan2(g.y - e.y, Math.hypot(g.x - e.x, g.z - e.z)) : 0;
    p.yaw = wrap(p.yaw + wrap(yaw - p.yaw) * damp(9, dt)); p.pitch = lerp(p.pitch || 0, pitch, damp(9, dt)); if (B.wu) { p.aim = 1; f *= q(RIV.move); }
    if (f && p.y < 1.2 && [1.3, 2.4].some(d => wetAt(p.x - Math.sin(mv) * d, p.z - Math.cos(mv) * d))) { f = 0; B.path = []; B.rp = Math.min(B.rp, t + .3); }
    const df = wrap(mv - p.yaw), x0 = p.x, z0 = p.z; B.jp = Math.max(0, (B.jp || 0) - dt); let hop = 0; if (S.hot) { hop = this.zarJ(id, B, Math.min(1, k)); if (!hop && t > (B.gz || 0)) { B.gz = t + .1; const A = S.hot.last ? ZAR.armL : ZAR.arm; for (const o of [...this.hunters(), this.pid]) { const g = o === this.pid ? b : this.P[o], foe = o === this.pid || turned(S, o), gx = g.x - p.x, gz = g.z - p.z, gd = Math.hypot(gx, gz) || .01, cl = -(gx * ((g.vx || 0) - p.vx) + gz * ((g.vz || 0) - p.vz)) / gd; if (o === id || gd > A * (foe ? 1 : .8) || g.fall > 0 && g.fk !== 4 || R() > (foe ? lerp(ZAR.gu[0], ZAR.gu[1], Math.min(1, k)) * (cl > 0 || gd < 2 ? 1 : .2) : S.hot.z ? .012 : hyp(b, g) < 8 ? HOT.gu[S.players[o].bot ? 1 : 0] : 0)) continue; if (this.gura(id, o)) B.gz = t + ZAR.gap; break; } } } if (S.tw === "mjesec" && !S.hot) { if (!p.ground) { if (t > (this.swT || 0) && this.grab(id)) return; /* tijelo je možda već tuđe */ } else if (!B.wu && t > (B.mj || 0)) { const h = b.y - p.y - MOON.y, u = h > .2 && h < 6 ? (9.5 - Math.sqrt(90.25 - 13 * h)) / 6.5 : -1; B.mj = t + .14; if (u > 0 && Math.hypot(b.x + (b.vx || 0) * u - p.x - p.vx * u, b.z + (b.vz || 0) * u - p.z - p.vz * u) < 1.3) { if ((!hu || t + u > (this.nx || 0) && t > (this.at6 || 0) && t > S.safe && u > this.wrn6() * .5) && R() < .3 + .5 * Math.min(1, k)) { hop = 1; if (hu) { this.ht6 = t + u; this.at6 = t + u + .1; this.nx = t + u + this.gap6(k); this.emit({ k: "zalet", id, d: r1(Math.max(.3, u)), h: +u.toFixed(2), pw: this.pfw(), w: 0, x: r1(p.x), y: r1(p.y), z: r1(p.z) }); } } else B.mj = t + .7; } else if (D > 11 && B.path.length && Math.hypot(B.path[0][0] - p.x, B.path[0][1] - p.z) > 15) { hop = 1; B.mj = t + 3.6 + R() * 2.4; } } }
    // golub je na dohvatu: baci se na njega; slabiji igrač loše pogodi trenutak i smjer
    if (B.lq !== this.swT) { B.lq = this.swT; const q = S.players[this.pid].bot; B.lt = Math.max(q ? B.lt || 0 : 0, (this.swT || t) + (q ? R() * 2.5 : R() * lerp(7, 2.4, Math.min(1, k)) - 2.3)); } // ne skaču svi u istom trenu; na igrača nešto prije, jer njega dočeka upozorenje
    const u6 = clamp((k0 - 1.2) / .8, 0, 1); if ((hu || u6 > .4) && !S.hot && S.tw !== "mjesec" && p.ground && !B.wu && !B.dw && D < LEAP.see + 2 && t > B.lt - .5 && t > (this.dqn || 0)) { this.dqi = id; this.dq = t + RND.dq[0]; this.dqn = t + RND.dq[1]; } // tko je dovoljno blizu za skok, dobije prednost: ostali ga kratko puste da pokuša
    if (B.dw && t >= B.dw.t) { /* zalet je gotov: skok ide i kad je golub u međuvremenu skrenuo */ const q = leapAt(p, b, mv), m = Math.min(1, k), er = lerp(LEAP.err[0], LEAP.err[1], m); B.dw = null; B.lt = t + (k > 1 ? lerp(LEAP.bot[1], LEAP.bot[2], clamp(k - 1, 0, 1)) : lerp(LEAP.bot[0], LEAP.bot[1], m)) * (.7 + R() * .6) * (ru ? RUKE.cd : 1); if (ru) q.s = RUKE.slide; if (p.ground && q.T < 1.1 && S.ph === "race") { q.T = Math.min(q.T, LEAP.max); q.yaw += (R() + R() - 1) * er; q.vy += (R() + R() - 1) * er * 9; leap(p, q); this.leapt(id, q.T, 1, 1); return; } }
    if (hu && S.tw !== "mjesec" && !S.hot && p.ground && !B.wu && !B.dw && D < LEAP.see && t > B.lt && t > (this.at6 || 0) && t > S.safe) { B.lt = t + .1; const q = leapAt(p, b, mv), w = Math.max(clamp(lerp(LEAP.warn[0], LEAP.warn[1], clamp(k / 1.5, 0, 1)) - q.T, .2, .9), this.wrn6() - q.T, Math.max(S.safe + .1, this.nx || 0) + .02 - t - q.T), at = t + w + q.T; if (q.ok && w < 1.5) { /* na red čeka trčeći s podignutim rukama */ B.dw = { t: t + w }; this.ht6 = at; this.at6 = at + lerp(.4, .25, u6); this.nx = at + this.gap6(k); this.emit({ k: "zalet", id, d: r1(w + q.T), h: +(w + q.T).toFixed(2), pw: this.pfw(), w: r1(w), x: r1(p.x), y: r1(p.y), z: r1(p.z) }); } }
    if (!hu && S.tw !== "mjesec" && !S.hot && p.ground && !B.wu && D < LEAP.see && t > B.lt) { B.lt = t + .1; const q = leapAt(p, b, mv), m = Math.min(1, k), er = lerp(LEAP.err[0], LEAP.err[1], m) + .13; if (q.ok && t + q.T > Math.max(S.safe, this.one6(k0) - .8 * u6)) { this.s1 = t + q.T; B.lt = t + lerp(LEAP.bot[0], LEAP.bot[1], m) * (.7 + R() * .6) * lerp(1.5, .7, u6) * (ru ? RUKE.cd : 1); if (ru) q.s = RUKE.slide; q.yaw += (R() + R() - 1) * er; q.vy += (R() + R() - 1) * er * 9; leap(p, q); this.leapt(id, q.T, 1); return; } }
    stepHunter(p, { yaw: p.yaw, f: f * Math.cos(df), r: -f * Math.sin(df) + (B.jp ? B.sd : 0), sprint: !B.wu, aim: p.aim, jump: B.jp > 0 || !!hop }, dt, S.ev); if (S.hot) ringIn(p, S.circ);
    if (!p.fall && !p.launch && p.y < .6 && (wetAt(p.x + .6, p.z) || wetAt(p.x - .6, p.z)) && !(wetAt(x0 + .6, z0) || wetAt(x0 - .6, z0))) { p.x = x0; p.z = z0; p.vx = p.vz = 0; } if (p.high) { p.high = 0; this.act(id, { a: "pao" }); } if (p.fall || p.mob > 0) return;
    if (f && Math.hypot(p.x - x0, p.z - z0) < 1.2 * dt) { if ((B.st = (B.st || 0) + dt) > .45) { B.st = 0; B.jp = .4; B.sd = R() < .5 ? .8 : -.8; B.rp = 0; } } else B.st = 0;
    if (!ru && !B.wu && !B.dw && !S.hot && !((hu || u6 > .4) && t < (this.dq || 0) && this.dqi !== id) && S.safe - t < (hu ? 0 : .9) /* mjehur je mir: krug oko igrača krene tek kad pukne */ && (hu || t > (this.swT || 0) - 1.9) && !(D < 9 && S.tw !== "mjesec" && t > (B.lt || 0) - .5) && B.see > q(RIV.see) && D < Math.min(36, w.range * .8) && t > (B.cl || 0) && t > (this.wn || 0) && Math.abs(wrap(yaw - p.yaw)) < .3) { let d = Math.max(lerp(WIND[0], WIND[1], R()) * q(RIV.wind), S.safe - t); const z = hu && !S.hot ? (this.nx || 0) - t - tt : -9; if (z > d + .4 || hu && !S.hot && t < (this.at6 || 0)) return; d = Math.max(d, z, hu && !S.hot ? this.wrn6() - tt : 0); if (!hu) { const z1 = this.one6(k0) - t - tt; if (z1 > d + .5) return; d = Math.max(d, z1); this.s1 = t + d + tt; } if (hu && !S.hot) { this.ht6 = t + d + tt; this.at6 = t + d + tt + lerp(.4, .25, u6); this.nx = t + d + tt + this.gap6(k); } B.wu = { t: t + d, l: null }; this.wn = t + q(RIV.turn); this.emit({ k: "cilja", id, d: r1(d), h: hu && !S.hot ? +(d + tt).toFixed(2) : 0, pw: this.pfw(), x: r1(p.x), y: r1(p.y + EYE), z: r1(p.z), f: 0 }); }
    if (B.wu && !B.wu.l && t > B.wu.t - L) { const h = L + tt; B.wu.l = { x: b.x + (b.vx || 0) * h, y: b.y + (b.vy || 0) * h, z: b.z + (b.vz || 0) * h }; B.wu.see = W.sees(e, b); }
    if (B.wu && t >= B.wu.t) {
      const l = B.wu.l, see = B.wu.see; B.wu = null; B.cl = t + q(RIV.gap) * (.8 + R() * .4); if (!l || !see) return; const g3 = () => (R() + R() + R() - 1.5) * 1.15, r = Math.hypot(l.x - e.x, l.y - e.y, l.z - e.z), n = (.3 + r * .011) * q(RIV.miss), X = l.x + g3() * n - e.x, Y = l.y + g3() * n - e.y, Z = l.z + g3() * n - e.z, h = Math.hypot(X, Y, Z) || 1, d = [X / h, Y / h, Z / h];
      this.emit({ k: "pucanj", id, w: role, o: [r1(e.x + d[0] * .7), r1(e.y - .1), r1(e.z + d[2] * .7)], d }); const rad = RIV.rad * (S.ev.includes("div") ? 1.8 : 1) + (w.pellets > 1 ? .15 : 0) + (w.fat ? .2 : 0);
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
    const S = this.S, p = this.P[id], B = this.br[id], L = calm(S) ? S.lap : null, c = S.circ, b = L ? this.P[L.id] : S.ph === "res" ? this.bird() : c, t = S.t, R = Math.random; p.q = p.aim = 0; p.nv = 2; if (p.fall > 0 || p.mob > 0 || p.launch) return stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev);
    if (!(t < B.lu)) { B.lu = t + .45 + R() * .6; B.lg = null; const D = hyp(p, b), far = calm(S) && hyp(p, c) > SWAP.r - 2, run = L ? D < 13 && !far : S.ph === "res" ? S.res.lap ? D < 13 : D < 2.5 : D < 6, g = far ? c : b; if (!run && calm(S) && !far && R() < .6) return; for (let k = 0; k < 10 && !B.lg; k++) { const a = (run ? Math.atan2(p.x - b.x, p.z - b.z) : Math.atan2(g.x - p.x, g.z - p.z)) + (R() - .5) * (1.2 + k * .5), l = 4 + R() * 3, x = p.x + Math.sin(a) * l, z = p.z + Math.cos(a) * l; if (hitBox(x, p.y + .3, z) || wetAt(x, z) || W.ray(p.x, p.y + .9, p.z, Math.sin(a), 0, Math.cos(a), l) < l - .2) continue; B.lg = { x, z, s: run || far }; } }
    if (L && B.at !== L.t) { B.at = L.t; B.av = R() < (this.br[L.id] ? .34 : .16) ? t + .5 + R() * .7 : 0; } if (L && B.av && this.avenge(id, dt, L, b)) return;
    const g = B.lg, d = g ? hyp(g, p) : 0, yaw = g ? Math.atan2(-(g.x - p.x), -(g.z - p.z)) : p.yaw; p.yaw = wrap(p.yaw + wrap(yaw - p.yaw) * damp(9, dt)); p.pitch = 0; stepHunter(p, { yaw: p.yaw, f: d > .6 ? 1 : 0, r: 0, sprint: !!g?.s, aim: 0, jump: R() < dt * .7 }, dt, S.ev);
  }
  // naciljaj pobjednika u letu pa pucaj; hitac je neprecizan, a obore ga tek dva pogotka
  avenge(id, dt, L, b) {
    const S = this.S, t = S.t, p = this.P[id], B = this.br[id], R = Math.random, role = S.players[id].role, w = TYPES[role].weapon, e = { x: p.x, y: p.y + EYE, z: p.z }, D = Math.hypot(b.x - e.x, b.y - e.y, b.z - e.z); if (t > L.u - .1 || D > 24 || t < B.av - .45) return false;
    const T = D / w.speed, g = { x: b.x + (b.vx || 0) * T, y: b.y + (b.vy || 0) * T, z: b.z + (b.vz || 0) * T }; p.yaw = wrap(p.yaw + wrap(Math.atan2(-(g.x - p.x), -(g.z - p.z)) - p.yaw) * damp(11, dt)); p.pitch = lerp(p.pitch || 0, Math.atan2(g.y - e.y, Math.hypot(g.x - e.x, g.z - e.z)), damp(11, dt)); p.aim = 1; stepHunter(p, { yaw: p.yaw, f: 0, r: 0, aim: 1 }, dt, S.ev); if (t < B.av || !W.sees(e, b)) return true;
    B.av = t + GAP6[role] * (.9 + R() * .4); const g3 = () => (R() + R() + R() - 1.5) * 1.15, n = .6 + D * .04, X = g.x + g3() * n - e.x, Y = g.y + g3() * n - e.y, Z = g.z + g3() * n - e.z, h = Math.hypot(X, Y, Z) || 1, d = [X / h, Y / h, Z / h]; this.emit({ k: "pucanj", id, w: role, o: [r1(e.x + d[0] * .7), r1(e.y - .1), r1(e.z + d[2] * .7)], d });
    later(this, h / w.speed, () => { const q = S.lap && this.P[S.lap.id]; if (!q || S.end || S.t > S.lap.u) return; const s = clamp((q.x - e.x) * d[0] + (q.y - e.y) * d[1] + (q.z - e.z) * d[2], 0, w.range); if (Math.hypot(e.x + d[0] * s - q.x, e.y + d[1] * s - q.y, e.z + d[2] * s - q.z) < .75) this.shotDown(id); }); return true;
  }
  // računalni pobjednik istog igrača gađa najviše dvaput, a onda ga četiri runde pusti na miru: svaki put ista šala dosadi (prijatelji gađaju koga žele)
  lpOff(o) { const P = this.S.players[o], m = this.lpM?.[P.pl]; return !P.bot && !!m && (m.r === this.S.round ? m.n > 1 : this.S.round - m.r < 5); }
  // pobjednički let: iznad najbližeg lovca pa na idućeg, i gađa ih
  lapBird(id, dt) {
    const S = this.S, t = S.t, R = Math.random, p = this.P[id], B = this.br[id], q = p.ride; if (!B.lx || t > B.lu || !this.P[B.lx]) { const L = this.hunters().filter(o => o !== id && !this.P[o].launch && hyp(this.P[o], q) < q.r + 3 && !this.lpOff(o)).map(o => [hyp(this.P[o], p) - (S.players[o].bot ? 0 : 4) + R() * 5, o]).sort((a, b) => a[0] - b[0]); B.lx = L[0]?.[1]; B.lu = t + 1.3; } const h = this.P[B.lx], g = h || { x: q.x + Math.sin(t * .9) * 9, z: q.z + Math.cos(t * .9) * 9 }, d = hyp(g, p);
    if (h && d < 4.5 && t > (B.lp || 0)) { B.lp = t + .4 + R() * .3; { const P = S.players[B.lx], m = (this.lpM ??= {})[P.pl]; if (!P.bot) this.lpM[P.pl] = m?.r === S.round ? { r: m.r, n: m.n + 1 } : { r: S.round, n: 1 }; } this.act(id, { a: "izmet", x: p.x, y: p.y - .45, z: p.z, vx: p.vx * .5, vy: -3, vz: p.vz * .5 }); } stepHunter(p, { yaw: Math.atan2(-(g.x + (g.vx || 0) * .4 - p.x), -(g.z + (g.vz || 0) * .4 - p.z)), pitch: clamp((4.2 - p.y) * .3, -.5, .5) }, dt, S.ev);
  }

  // ---------------- bot golub ----------------
  // računalni golub izabere lovca koji stoji okrenut leđima (najradije čovjeka) i prišulja mu se; kad se lovac okrene prema njemu, stane i kljuca kao svi drugi
  sneak(p, dt, B, I) {
    const S = this.S, t = S.t, R = Math.random, C = PEREC.bot; if (S.les || S.hat || this.full || calm(S) || S.dk || S.ph !== "hide") return false; if (B.pn === undefined) { B.pn = this.hT + lerp(C.t[0], C.t[1], R()); B.pl = R() < C.p ? 1 : 0; } if (!B.pl || t < B.pn) return false;
    const off = (h, q) => Math.abs(wrap(Math.atan2(-(q.x - h.x), -(q.z - h.z)) - h.yaw)), spd = q => Math.hypot(q.vx || 0, q.vz || 0); let h = B.pt && hasPz(S, B.pt) ? this.P[B.pt] : null; if (h && (t > B.pu || h.fall > 0 || h.mob > 0 || h.launch || h.ride || hyp(h, p) > PEREC.see + 3)) h = null;
    if (!h) {
      B.pt = null; if (t < (B.pc || 0)) return false; B.pc = t + .4; let top = 1e9;
      for (const id of this.hunters()) { const q = this.P[id], d = hyp(q, p); if (!hasPz(S, id) || q.fall > 0 || q.mob > 0 || q.launch || q.ride || !q.ground || Math.abs(q.y + BR - p.y) > .8 || d > PEREC.see || !this.way({ x: p.x, y: p.y - BR, z: p.z }, q.x + Math.sin(q.yaw) * C.back, q.z + Math.cos(q.yaw) * C.back)) continue; const v = d + (S.players[id].bot ? 6 : 0) + (off(q, p) < 1 ? 4 : 0) + spd(q) * .8 + R() * 4; if (v < top) { top = v; B.pt = id; } }
      if (!B.pt) return false; h = this.P[B.pt]; B.pu = t + C.max; B.pf = 0;
    }
    // iza leđa ide u luku; stane čim ga žrtva pogleda ravno, a za lovcem koji hoda potrči
    const dh = hyp(h, p), w = wrap(Math.atan2(p.x - h.x, p.z - h.z) - h.yaw), ar = Math.abs(w) > 1.05 && dh < 7, k = h.yaw + (ar ? w - Math.sign(w) * .9 : 0), r = ar ? clamp(dh, 2.3, 4.6) : C.back, x = h.x + Math.sin(k) * r + (h.vx || 0) * .25, z = h.z + Math.cos(k) * r + (h.vz || 0) * .25, d = Math.hypot(x - p.x, z - p.z), see = dh < 9 && Math.abs(w) > Math.PI - (dh < 4 ? .8 : .4);
    if (see) { if ((B.pf += dt) > C.wait[S.players[B.pt].bot ? 0 : 1]) { B.pt = null; B.pn = t + 1.2 + R() * 1.4; return false; } } else B.pf = Math.max(0, B.pf - dt);
    if (d > .3) I.yaw = Math.atan2(-(x - p.x), -(z - p.z)); p.ws = clamp(C.v + spd(h) * .5, C.v, C.vm); I.fwd = d > .3 && !see; return true;
  }
  birdBot(p, dt) {
    const S = this.S, B = this.br[this.pid], t = S.t, R = Math.random, I = B.in ??= { yaw: p.yaw, pitch: 0 }; Object.assign(I, { up: false, boost: false, fwd: false, brake: false }); if (p.kf) return void Kip.flyB(p, dt); if (Kip.isKip(S)) return Kip.birdBot(this, p, dt, B, I); if (Egg.isEgg(S)) return Egg.birdBot(this, p, dt, B, I); if (Ball.isBall(S)) return Ball.birdBot(this, p, dt, B); if (S.ph === "hide" && S.dk && !S.wait) { danceBody(S, p); if (S.sus && B.sl !== S.sus.t && S.sus.L.length < 3) { B.sl = S.sus.t; if (R() < .5) { const n = S.round; later(this, 1.6 + R() * .8, () => { if (S.round === n) this.act(this.pid, { a: "leti" }); }); } } return; } if (S.ph === "race" && !S.wait) return S.hot ? this.hotBird(p, dt, B, I) : this.raceBot6(p, dt, B, I); if (S.ph === "res") { { p.ws = RND.walk; stepBird(p, { ...I, yaw: p.yaw + Math.sin(t * 2) * dt * 2, fwd: t % 1.6 > .7 }, dt, S.ev); } return; }
    // golub na glavi: računalo skoči onome tko mu priđe (najradije igraču i odmah nakon njegova BOO!), pokupi srce ili dva i siđe
    if (S.ph === "hide" && !S.wait) {
      if (S.hat) { if (B.hq !== S.hat.t) { B.hq = S.hat.t; B.hu = S.hat.t + TOP.eat * (1 + (R() < .65 ? 1 : 0) + (R() < .4 ? 1 : 0)) + .25 + R() * .5; } if (t > B.hu && !this.full) this.act(this.pid, { a: "glava" }); return; }
      if (t > this.hatT && ((this.opt.exp || 0) > 0 || S.round > 2)) for (const id of this.hunters()) { const h = this.P[id], hum = !S.players[id].bot, d = hyp(h, p); if (d < 7 && hum && B.wh === undefined) B.wh = R() < .5 ? 1 : 0; if (d > TOP.r - .4 || t < (B.ht?.[id] || 0)) continue; (B.ht ??= {})[id] = t + 1.1; const cd = (S.players[id].cd?.boo || 0) - t; if (R() < (hum ? (this.hcn || 0) < 2 * this.hunters().filter(i => !S.players[i].bot).length ? .55 * .35 ** (this.hcn || 0) : 0 : .2) * (cd > 1.6 ? 1.3 : .6)) { this.mount(id); if (S.hat) { if (hum) this.hcn = (this.hcn || 0) + 1; return; } } }
    }
    if (S.ph === "hide" && !calm(S) && (S.sus && B.sl !== S.sus.t && S.sus.L.length < 4 || S.red && B.sl !== S.red.t)) { B.sl = (S.red || S.sus).t; if (R() < (S.red ? .85 : .45) * lerp(.5, 1, Math.min(1, this.kk(this.pid)))) { const n = S.round, hu = this.hunters().some(id => !S.players[id].bot && hyp(this.P[id], p) < 14); later(this, hu ? S.red ? .9 + R() * .8 : HUM.wait[0] + R() * HUM.wait[1] : .5 + R() * .7, () => { if (S.round === n) this.act(this.pid, { a: "leti" }); }); } }
    if (this.bw && B.bw !== this.bw) { B.bw = this.bw; if (R() < lerp(RIV.hop[0], RIV.hop[1], this.kk(this.pid))) { const q = this.bw; later(this, .25 + R() * .4, () => { if (this.bw === q) this.act(this.pid, { a: "poskok" }); }); } }
    if (!S.wait && !this.bw && this.sneak(p, dt, B, I)) { /* na putu do nečijih leđa */ } else if (S.ph === "hide" && !S.wait || S.ph === "card" && S.pe - t < 1.6) { const L = S.cr.map((q, i) => ({ q, i, d: hyp(q, p) })).filter(e => !e.q.e), f = S.fan.find(f => t > f.t && t < f.t + 1.2 && f !== B.f && L.some(e => e.i === f.c && e.d < 12)), hm = this.hunters().some(id => !S.players[id].bot);
      if (f) { B.f = f; if (R() < (hm ? HUM.run : .85)) { B.c = f.c; B.go = t + .2 + R() * .5; } } if (B.c === undefined || S.cr[B.c].e) { B.c = L.sort((a, b) => a.d + R() * 5 - b.d - R() * 5)[0]?.i; B.go = Math.max(t + 1, (S.calm || 0) + FACE.lead) + R() * 2.2 + (hm ? HUM.slow[0] + R() * HUM.slow[1] : 0); }
      const q = S.cr[B.c]; if (q && (t > B.go || S.hg && S.hg - t < 4)) { const d = hyp(q, p), g = S.fan.find(f => f.c === B.c && t < f.u), hot = this.hunters().some(id => hyp(this.P[id], q) < 2.6), slow = !g && hot && S.pe - t > 8 && S.hg - t > 3.5; I.yaw = Math.atan2(-(q.x - p.x), -(q.z - p.z)); p.ws = g ? RUN : RND.walk; I.fwd = d > .25 && !(slow && d < 4);
        if (B.fcc !== S.round * 9 + B.c) { B.fcc = S.round * 9 + B.c; B.fc0 = 0; B.fcw = R() < lerp(FACE.sly[0], FACE.sly[1], Math.min(1, this.kk(this.pid))); } if (B.fcw && !g && d < 1.6 && d > RND.eat[0] && S.hg - t > 1.4 && this.hunters().some(id => !S.players[id].bot && eyesOn(this.P[id], p))) { B.fc0 ||= t; if (t - B.fc0 < FACE.wait) I.fwd = false; } /* čeka da čovjek pogleda drugamo */ } }
    p.pw = (p.pw || 0) + dt; I.brake = !I.fwd && p.pw % 2.3 < 1.5; stepBird(p, I, dt, S.ev);
  }
  // zadnje sekunde u Longest pigeon: teta Ruža je zatvorila, pa računalni golub bježi s trga na trg
  away9(p) {
    const S = this.S, k = this.pid + S.round; let F = this.f9; if (F && F.k === k && Math.hypot(F.x - p.x, F.z - p.z) > 7) return F; const L = []; W.QUARTERS.forEach((_, q) => arenas(q).forEach(c => { const D = Math.hypot(c.x - p.x, c.z - p.z); if (D > 24) L.push([Math.abs(D - 46) + this.R() * 14 + Math.abs(wrap(Math.atan2(-(c.x - p.x), -(c.z - p.z)) - p.yaw)) * 9, c]); }));
    const c = L.sort((x, y) => x[0] - y[0])[0][1]; return this.f9 = { k, x: c.x, z: c.z, P: route(p.x, p.z, c.x, c.z) };
  }
  raceBot6(p, dt, B, I) {
    const S = this.S, t = S.t, F = S.fin.sh ? this.away9(p) : S.fin, R = Math.random, kb = Math.min(1.1, this.kk(this.pid)), k2 = clamp((this.kk(this.pid) - 1) / .7, 0, 1.3), k3 = clamp((this.kk(this.pid) - 1.3) / .8, 0, 1); if (p.perched) flush(p); const g = raceAim(F, p); let foe = 99, fh = null, am = 0; for (const h of this.hunters()) { const q = this.P[h], e = hyp(q, p); if (e < foe) { foe = e; fh = q; } if (!S.players[h].bot && e < 46 && Math.abs(wrap(Math.atan2(-(p.x - q.x), -(p.z - q.z)) - q.yaw)) < .1 + 1.2 / Math.max(4, e) && !bare(S)) am = 1; }
    if (k2 > 0) p.cs = Math.max(p.cs || 0, k2 * RIV.fast); // jak golub leti brzo kao igrač koji kupi novčiće
    if (k2 > 0 && S.rl < 1) { if (B.rg === undefined || B.rg < t - 1) B.rg = t + lerp(RIV.back[0], RIV.back[1], k2) * (1 - RIV.bk2 * k3); if (t >= B.rg - .02) { S.rl = 1; B.rg = undefined; } } else B.rg = undefined; // jak golub s vremenom skupi snage za još jedan okret
    if (B.dr && t >= B.dr) { if (t < B.dr + .2) this.roll(R() < .5 ? 1 : -1); B.dr = 0; }
    // okret: računalnom lovcu pogleda kad će opaliti, a kad ga nišani čovjek, pogađa trenutak
    const spare = S.rl > (kb > .7 && k2 < .5 && S.tw !== "mjesec" ? 1 : 0); if (spare && t > (this.dsh || 0) && t > S.safe) for (const h of this.hunters()) { const q = this.br[h]?.wu; if (!q || q.t - t > .09) continue; if (B.wq === q) continue; B.wq = q; if (R() < lerp(.25, .9, Math.min(1, kb))) this.roll(R() < .5 ? 1 : -1); }
    if (am && spare && (B.am || 0) > lerp(.55, .2, Math.min(1, kb)) - .08 * k2 && t > (B.rk || 0) && t > S.safe) { B.rk = t + lerp(1.1, .8, k2) + R() * lerp(.9, .5, k2); if (R() < lerp(RIV.roll[0], RIV.roll[1], Math.min(1, kb))) this.roll(R() < .5 ? 1 : -1); }
    // netko skače za njim: u zadnji čas se okrene, a slabiji golub se ne snađe
    for (const h in this.lp || {}) { const q = this.lp[h]; if (q.r || t < q.t + (S.rl > 0 ? Math.max(.05, q.T - .26) : lerp(.35, .1, Math.min(1, kb))) || q.g) continue; q.r = 1; const c = lerp(LEAP.duck[0], LEAP.duck[1], Math.min(1, kb)) * (q.ld ? .9 : 1) + RIV.duk[S.players[h]?.bot ? 0 : 1] * k3 + (bare(S) && !S.players[h]?.bot ? RUKE.duk * Math.min(1, kb) : 0); if (R() > c) continue; if (S.rl > 0 && t > (this.dsh || 0) && t > S.safe) this.roll(R() < .5 ? 1 : -1); else { B.dg = t + .45; B.ds = (R() < .5 ? 1 : -1) * 1.2 / RIV.jig; B.dv = 1.8; } }
    // igrač ga nišani: nakon kratkog straha naglo skrene, pa neko vrijeme leti ravno i opet ga se može pogoditi
    B.am = am ? (B.am || 0) + dt : Math.max(0, (B.am || 0) - dt * 2); if (B.am > lerp(RIV.fear[0], RIV.fear[1], kb) * lerp(1, .6, k2) && t > (B.jk || 0)) { B.jk = t + lerp(RIV.jink[0], RIV.jink[1], kb) * lerp(1, .65, k2) * (.75 + R() * .5); B.dg = t + .3 + R() * .3; B.ds = (R() < .5 ? 1 : -1) * lerp(1.2, 1.7, kb); B.dv = R() < .5 ? 1.6 : -1; }
    const dg = t < (B.dg || 0); I.yaw = Math.atan2(-(g[0] - p.x), -(g[1] - p.z)) + Math.sin(t * lerp(2.3, 3.4, kb)) * lerp(.16, foe < 34 ? lerp(RIV.zig, RIV.zig2, k2) : .2, kb) + (dg ? B.ds * RIV.jig : 0); I.pitch = clamp((2.3 + Math.sin(t * 1.9) * lerp(RIV.bob[0], RIV.bob[1], kb) + (dg ? B.dv || 0 : 0) - p.y) * .35, -.5, .5); I.fwd = true;
    if (fh && foe < (S.tw === "glave" ? 7.5 : 6) && t > (B.poop || 0)) { B.poop = t + (S.tw === "glave" ? 1.6 : 4.5) + R() * 2; this.act(this.pid, { a: "izmet", x: p.x, y: p.y - .4, z: p.z, vx: p.vx * .3, vy: -1, vz: p.vz * .3 }); } p.cs = Math.max(0, (p.cs || 0) - dt * .4); p.hk = pace(S, p.cs) * (t < (p.wob || 0) ? WOB.k : 1) * (1 + RIV.spd * k3); p.tp = bare(S) ? RUKE.top : 0; p.en = 100; stepBird(p, I, dt, S.ev);
  }
}
