// „Musical eggs” (jaja): dok gramofon svira, golema jaja kruže oko tete Ruže i svi trče uz njih. Kad glazba stane, sjedne se na jaje, a jaja je uvijek premalo.
// Tko ostane bez jajeta, dobije sirovo na glavu i dalje smije gurati druge. Zadnji koji sjedi dobiva pismo, a iz jajeta izađe pile.
// S.hot.z === 3 je znak te runde. S.hot.f: 0 svi lete na podij, 1 glazba svira, 3 glazba je stala (sjedni), 4 sirovo jaje pada na onoga tko je ostao, 5 kraj; S.hot.nx: kad se to mijenja; n: koji put svira.
// E: koliko je jaja, O: { jaje: tijelo koje na njemu sjedi }, X: { tijelo: krug u kojem je ispalo }, a0, w, ts, te: vrtnja. S.ln: x, y, z je teta Ruža u sredini.
import { EGG, KIP, ZAR, clamp, lerp, damp, wrap } from "./config.js";
import { lastS } from "./rounds.js";
import { toss, tossB, flyB } from "./statues.js";
import { BR, stepHunter, stepBird, wetAt, floorAt, hitBox, setTimeout2 as later, r1 } from "./sim.js";
import { boxes } from "./world.js";

const TAU = 6.2832, r2 = v => Math.round(v * 100) / 100, busy = p => !!p.launch || !!p.kf || !!p.ride || p.fall > 0 || p.mob > 0, who = (G, id) => id === G.pid ? G.bird() : G.P[id];
export const isEgg = S => S?.hot?.z === 3;
// gdje je koje jaje
export function eggAt(S, i, t = S.t, o = {}) { const Q = S.hot, A = S.ln, a = Q.a0 + Q.w * (Q.f === 1 ? Math.max(0, t - Q.ts) : Q.te - Q.ts) + i / Q.E * TAU; o.a = a; o.x = A.x + Math.cos(a) * EGG.R; o.z = A.z + Math.sin(a) * EGG.R; o.y = A.y; return o; }
// na kojem jajetu tko sjedi (-1: ni na kojem)
export const seatOf = (S, id) => { const Q = S?.hot; if (Q?.z === 3 && Q.f > 1) for (const i in Q.O) if (Q.O[i] === id) return +i; return -1; };
// kad se sirovo jaje razbije, ostane na glavi do kraja runde
export const yolk = (S, id) => { const Q = S?.hot, n = Q?.z === 3 ? Q.X[id] : undefined; return n !== undefined && (n < Q.n || Q.f !== 4 && !Q.end || S.t > (Q.end ? Q.u : Q.nx - EGG.out) + EGG.hit); };
export const outOf = (S, id) => S?.hot?.z === 3 && S.hot.X[id] !== undefined;
const inward = (A, x, z) => Math.atan2(-(A.x - x), -(A.z - z));

// najčišći krug na trgu: bez zidova, vode i stuba
export function place(c, R) {
  let best = null, top = 1e9; const T = boxes.filter(b => b.x1 - b.x0 < 1.7 && b.z1 - b.z0 < 1.7 && b.y1 > c.y + 1.3 && b.y0 < c.y + 1.5 && Math.hypot((b.x0 + b.x1) / 2 - c.x, (b.z0 + b.z1) / 2 - c.z) < 23).map(b => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]); // debla i stupovi: u krugu zaklanjaju pogled
  for (const r of [0, 3, 6, 9, 12]) { if (top < 1.2) break; for (let i = 0, n = r ? 8 + (r > 6 ? 4 : 0) : 1; i < n; i++) {
    const a = i / n * TAU, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = Math.max(0, floorAt(x, z, c.y + 2.4)); let bad = r * .12 + R() * .3; for (const [u, w] of T) { const d = Math.hypot(u - x, w - z); if (d < 8.6) bad += d < 7.4 ? 2.6 : 1; }
    for (const q of [0, 1.5, 3, 4.5, 6, 7.5, 9.5, 11.5]) for (let k = 0, m = q ? 6 + q * 2 | 0 : 1; k < m && bad < top; k++) { const b = k / m * TAU, u = x + Math.cos(b) * q, w = z + Math.sin(b) * q, g = q < 5 ? 1 : q < 8 ? .6 : .18; if (Math.abs(floorAt(u, w, c.y + 2.4) - y) > .4 || wetAt(u, w)) bad += 2 * g; else if (hitBox(u, y + .5, w) || hitBox(u, y + 1.4, w)) bad += 1.4 * g; }
    if (bad < top) { top = bad; best = { x, y, z }; }
  } }
  return { ...best, bad: top };
}
export function start(G, c) {
  const S = G.S, t = S.t, b = G.bird(), { F, ...go } = G.leave6(b); Object.assign(S, { fin: null, hat: null, rl: 0, rol: null, nk: 0, safe: 0, circ: null, pe: r1(t + 99) }); G.kbT = 0; b.kb = null; G.lp = {}; G.ku = {};
  const A = place(c, () => G.R()), ids = Object.keys(G.P), H = {}, a0 = G.R() * TAU; for (let i = ids.length - 1; i > 0; i--) { const j = G.R() * (i + 1) | 0; [ids[i], ids[j]] = [ids[j], ids[i]]; }
  S.ln = { x: r2(A.x), y: r2(A.y), z: r2(A.z), a: 0, sx: r2(A.x), sz: r2(A.z), n: ids.length };
  ids.forEach((id, i) => { const a = a0 + (i + .5) / ids.length * TAU, x = A.x + Math.cos(a) * EGG.r0, z = A.z + Math.sin(a) * EGG.r0; H[id] = [r2(x), r2(Math.max(0, floorAt(x, z, A.y + 1.6))), r2(z)]; });
  S.hot = { z: 3, u: r1(t + EGG.max), t0: r1(t), go: r1(t + EGG.st), by: "", iu: 0, n: 0, L: {}, last: "", f: 0, nx: r2(t + EGG.st), E: Math.ceil(ids.length / 2), a0: r2(a0), w: 0, ts: r2(t), te: r2(t), O: {}, X: {} };
  for (const id in H) if (G.br[id]) { const y = inward(S.ln, H[id][0], H[id][2]); id === G.pid ? tossB(b, H[id], y, EGG.fly) : toss(G.P[id], H[id], y, EGG.fly); }
  G.emit({ k: "vruce", id: G.pid, x: r1(b.x), y: r1(b.y), z: r1(b.z), ...go, hot: S.hot, circ: null, pe: S.pe, ln: S.ln, H });
}
export function step(G) {
  const S = G.S, t = S.t, Q = S.hot; if (Q.end) return; S.reveal = t + .3;
  if (Q.f === 3) { if (Object.keys(Q.O).length >= Q.E ? t >= Q.fu : t >= Q.nx) over(G); return; }
  if (t < Q.nx) return; if (Q.f !== 1) return music(G);
  S.hot = { ...Q, f: 3, te: r2(t), nx: r2(t + EGG.sit), O: {}, fu: 0 }; G.emit({ k: "jaj", f: 3, hot: S.hot });
}
// glazba krene, a jaje je jedno manje
function music(G) {
  const S = G.S, t = S.t, Q = S.hot, n = Q.n + 1, E = Q.n ? Q.E - 1 : Q.E, d = n === 1 ? lerp(EGG.g0[0], EGG.g0[1], G.R()) : lerp(EGG.g[0], EGG.g[1], G.R()), old = Object.values(Q.O), a0 = eggAt(S, 0, t).a % TAU;
  S.hot = { ...Q, f: 1, n, E, O: {}, a0: r2(a0), w: EGG.w[E < 2 ? 2 : Math.min(n, 2) - 1] * (G.R() < .5 ? -1 : 1), ts: r2(t), te: r2(t + d), nx: r2(t + d) };
  for (const id of old) if (G.br[id]) hopOff(S, who(G, id), id === G.pid); G.emit({ k: "jaj", f: 1, d: r2(d), hot: S.hot, L: old });
}
// skok na jaje i s njega
export function hopOn(S, p, i, bird) { const e = eggAt(S, i), q = [e.x, e.y + EGG.top, e.z], y = Math.atan2(-Math.cos(e.a), -Math.sin(e.a)); if (bird) tossB(p, q, y, .3, .9); else { toss(p, q, y, .3); p.launch.top = Math.max(p.y, q[1]) + .7; } }
export function hopOff(S, p, bird) { const A = S.ln, a = Math.atan2(p.z - A.z, p.x - A.x), x = A.x + Math.cos(a) * (EGG.R + 1.9), z = A.z + Math.sin(a) * (EGG.R + 1.9), q = [r2(x), r2(Math.max(0, floorAt(x, z, A.y + 1))), r2(z)]; if (bird) tossB(p, q, undefined, .4, .8); else { toss(p, q, undefined, .4); p.launch.top = p.y + .8; } }
// tko sjedi, gleda van, prema svojoj kameri
export const outYaw = (S, i) => { const a = eggAt(S, i).a; return Math.atan2(-Math.cos(a), -Math.sin(a)); };
// na kraju jaje pukne pod onim tko sjedi, pa on sleti u gnijezdo
const topAt = S => { const Q = S.hot, w = Q.end ? S.t - Q.u - EGG.pop : -1; return w > 0 ? Math.max(.12, EGG.top - w * w * 9) : EGG.top; };
// 9: kokoš na jajetu; 5: ruke na obrazima, jer mu na glavi stoji pile
export const hen = (S, id) => seatOf(S, id) < 0 ? 0 : S.hot.end && S.t - S.hot.u > EGG.pop ? 5 : 9;
// sjedi: ne miče se s jajeta
export function pin(S, p, i, bird) { const e = eggAt(S, i); p.x = e.x; p.z = e.z; p.y = e.y + topAt(S) + (bird ? BR : 0); p.vx = p.vy = p.vz = 0; p.yaw = outYaw(S, i); if (bird) Object.assign(p, { perched: 1, act: 2, sp: 0, walk: 0, pitch: 0, bank: 0, flap: 0 }); else p.ground = true; }
// javi se tko je prvi dotaknuo slobodno jaje
export function sit(G, id, i) {
  const S = G.S, Q = S.hot, t = S.t, p = who(G, id); if (!isEgg(S) || Q.f !== 3 || Q.end || Q.X[id] !== undefined || !(i >= 0 && i < Q.E) || Q.O[i] !== undefined || seatOf(S, id) >= 0 || !p || busy(p)) return false; const e = eggAt(S, i); if (Math.hypot(p.x - e.x, p.z - e.z) > EGG.rs + 1.7) return false;
  put(G, id, i); return true;
}
function put(G, id, i) { const S = G.S, Q = S.hot, t = S.t, O = { ...Q.O, [i]: id }, p = who(G, id); S.hot = { ...Q, O, fu: Object.keys(O).length >= Q.E ? r2(t + EGG.full) : 0 }; if (G.br[id]) hopOn(S, p, i, id === G.pid); G.emit({ k: "sjeo", id, i, hot: S.hot, x: r1(p.x), y: r1(p.y), z: r1(p.z) }); }
// jaja su puna ili je vrijeme isteklo: prazna dobiju najbliži, ostali su bez jajeta
function over(G) {
  const S = G.S, t = S.t, al = () => Object.keys(G.P).filter(id => S.hot.X[id] === undefined && seatOf(S, id) < 0);
  for (let i = 0; i < S.hot.E; i++) if (S.hot.O[i] === undefined) { const e = eggAt(S, i), L = al().sort((a, b) => Math.hypot(who(G, a).x - e.x, who(G, a).z - e.z) - Math.hypot(who(G, b).x - e.x, who(G, b).z - e.z)); if (L[0]) { const p = who(G, L[0]); if (id0(G, L[0])) { p.kf = null; } else Object.assign(p, { launch: null, fall: 0, mob: 0 }); put(G, L[0], i); } }
  const Q = S.hot, out = al(), X = { ...Q.X }, L = out.map(id => { const p = who(G, id); X[id] = Q.n; const P = S.players[id]; P.jajX = (P.jajX || 0) + 1; return [id, r2(p.x), r2(id === G.pid ? p.y - BR : p.y), r2(p.z)]; }), end = Q.E === 1; S.hot = { ...Q, X, f: 4, nx: r2(t + EGG.out) };
  if (end) finish(G, Q.O[0], L); else G.emit({ k: "jajout", L, hot: S.hot });
  for (const [id] of L) later(G, EGG.hit, () => { if (!isEgg(G.S)) return; if (id !== G.pid) G.trip(id, "jaje", .95, 1, 0, 1.5, 0, "", true); });
}
const id0 = (G, id) => id === G.pid;
function finish(G, id, L) {
  const S = G.S, t = S.t, W = S.players[id], e = eggAt(S, 0); if (S.mode === "vrijeme") W.vr = Math.max(W.vr || 0, Math.min((W.vr || 0) + ZAR.sec, S.goal - lastS(W))); else W.pis = Math.min(S.need, W.pis + 1); W.jajW = (W.jajW || 0) + 1;
  S.hot = { ...S.hot, end: 1, f: 5, u: r1(t) }; S.slow = null; G.emit({ k: "jajkraj", id, w: W.pl, n: W.pis, v: r1(W.vr || 0), L, hot: S.hot, x: r1(e.x), y: r1(e.y), z: r1(e.z) }); G.result("jaj", W.pl, { lp: W.pl, by: "" });
}
// guranje: susjed odleti dva-tri metra. Tko sjedi, siguran je
export function push(G, id) {
  const S = G.S, t = S.t, Q = S.hot, me = who(G, id); if (Q.end || !Q.f || Q.f === 4 || !me || busy(me) || seatOf(S, id) >= 0 || t < ((G.gu ??= {})[id] || 0)) return false; G.gu[id] = t + EGG.cd - .1; const sn = -Math.sin(me.yaw), cs = -Math.cos(me.yaw); let g = null;
  for (const o of Object.keys(G.P)) { if (o === id || seatOf(S, o) >= 0) continue; const q = who(G, o); if (!q || busy(q) || G.br[id] && (t < (G.hu?.[o] || 0) || Q.X[o] !== undefined)) continue; const x = q.x - me.x, z = q.z - me.z, d = Math.hypot(x, z) || .01; if (d > EGG.arm) continue; const v = d - (x * sn + z * cs) / d * .8 + (Q.X[o] !== undefined ? 1.5 : 0); if (!g || v < g.v) g = { o, v, x: x / d, z: z / d }; }
  G.emit({ k: "gurni", id, to: g ? g.o : "", n: g ? 1 : 0, w: 0, f: Q.f, x: r1(me.x), y: r1(me.y), z: r1(me.z) }); if (!g) return false; (G.hu ??= {})[g.o] = t + EGG.hum; const P = S.players[id]; P.gurn = (P.gurn || 0) + 1; const o = g.o, q = who(G, o);
  if (id0(G, o)) { const to = [r2(q.x + g.x * 2.6), 0, r2(q.z + g.z * 2.6)]; to[1] = r2(Math.max(0, floorAt(to[0], to[2], q.y + 1))); G.emit({ k: "kipgur", id: o, by: id, to }); if (G.br[o]) tossB(q, to, undefined, .5, .9); }
  else G.trip(o, "gurnut", .6, 1, g.x * 6, 3.1, g.z * 6, id, true); return true;
}
// jaja i gramofon su tvrdi: nitko ne prolazi kroz njih
export function bump(S, p, id, r = .35) {
  const Q = S.hot, A = S.ln; if (!isEgg(S) || !A || busy(p) || seatOf(S, id) >= 0) return; const off = (x, z, R) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || .01; if (d < R) { p.x = x + dx / d * R; p.z = z + dz / d * R; } }; off(A.x, A.z, EGG.mid + r);
  for (let i = 0; i < Q.E; i++) if (Q.f !== 3 || Q.O[i] !== undefined || Q.X[id] !== undefined) { const e = eggAt(S, i); off(e.x, e.z, EGG.rb + r); }
}
// koje slobodno jaje dotičem (igrač na svom uređaju, računalo kod domaćina)
export function touch(S, p, id) { const Q = S.hot; if (!isEgg(S) || Q.f !== 3 || Q.end || Q.X[id] !== undefined || busy(p) || seatOf(S, id) >= 0) return -1; let g = -1, m = EGG.rs; for (let i = 0; i < Q.E; i++) if (Q.O[i] === undefined) { const e = eggAt(S, i), d = Math.hypot(p.x - e.x, p.z - e.z); if (d < m) { m = d; g = i; } } return g; }

// računalo: trči uz svoje jaje, a kad glazba stane, treba mu trenutak da shvati
function goal(G, id, p, B) {
  const S = G.S, Q = S.hot, A = S.ln, t = S.t, k = Math.min(1, G.kk(id)), R = Math.random, key = Q.n * 10 + Q.f;
  if (B.kn !== key) { B.kn = key; if (Q.f === 1) { let m = 99; for (let i = 0; i < Q.E; i++) { const e = eggAt(S, i, t + .8), d = Math.hypot(p.x - e.x, p.z - e.z) + R() * 3; if (d < m) { m = d; B.ei = i; } } B.eo = (R() - .5) * lerp(1.5, .5, k); B.er = EGG.R + lerp(2.1, 1.25, k) + R() * .5; B.kg = R() < lerp(.25, .6, k) ? t + .7 + R() * 1.6 : 0; } if (Q.f === 3) B.ks = t + lerp(lerp(EGG.re[0], EGG.re[1], k), EGG.re[2], clamp(G.kk(id) - 1, 0, 1)) * (.6 + R() * .8) + (EGG.rn[Q.n - 1] || 0); }
  if (Q.X[id] !== undefined) { // ispao je, pa gnjavi one koji još igraju
    let g = null, m = 99; for (const o of Object.keys(G.P)) if (o !== id && Q.X[o] === undefined && seatOf(S, o) < 0) { const q = who(G, o), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < m) { m = d; g = q; } }
    if (g && m < EGG.arm - .4 && t > (B.kr || 0)) { B.kr = t + 1.9 + R() * 2.2; push(G, id); } return g && m > 1.2 ? [g.x, g.z] : null;
  }
  if (B.kg && t > B.kg && Q.f === 1) { B.kg = 0; push(G, id); }
  if (Q.f === 1) { const e = eggAt(S, B.ei % Q.E, t + .3), a = e.a + B.eo * Math.sign(Q.w || 1); return [A.x + Math.cos(a) * B.er, A.z + Math.sin(a) * B.er]; }
  if (Q.f === 3 && !Q.end && t > B.ks) { let g = null, m = 1e9; for (let i = 0; i < Q.E; i++) if (Q.O[i] === undefined) { const e = eggAt(S, i), d = Math.hypot(p.x - e.x, p.z - e.z); let n = 99; for (const o of Object.keys(G.P)) if (o !== id && Q.X[o] === undefined && seatOf(S, o) < 0) n = Math.min(n, Math.hypot(who(G, o).x - e.x, who(G, o).z - e.z)); const v = d + (n < d ? k * 1.4 : 0); if (v < m) { m = v; g = e; } } const i = touch(S, p, id); if (i >= 0) { sit(G, id, i); return null; } return g && [g.x, g.z]; }
  return null;
}
// oko gramofona se ide u krug, ne kroza nj
function round(S, p, g) { const A = S.ln, d = Math.hypot(p.x - A.x, p.z - A.z), a = Math.atan2(p.z - A.z, p.x - A.x), b = Math.atan2(g[1] - A.z, g[0] - A.x), w = wrap(b - a); if (Math.abs(w) < .7) return g; const r = Math.max(EGG.R + 1, Math.min(d, 6)), c = a + Math.sign(w) * .6; return [A.x + Math.cos(c) * r, A.z + Math.sin(c) * r]; }
export function bot(G, id, dt) {
  const S = G.S, p = G.P[id], B = G.br[id], s = seatOf(S, id); p.q = p.aim = 0; p.nv = 1; p.ch = EGG.v / 8.7; p.pitch = 0; B.wu = B.dw = null; if (busy(p)) return void stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev); if (s >= 0) return void pin(S, p, s);
  let g = S.hot.end || !S.hot.f ? null : goal(G, id, p, B); if (busy(p)) return; if (g) { g = round(S, p, g); if (Math.hypot(g[0] - p.x, g[1] - p.z) < .35) g = null; } const y = g ? Math.atan2(-(g[0] - p.x), -(g[1] - p.z)) : inward(S.ln, p.x, p.z); p.yaw = wrap(p.yaw + wrap(y - p.yaw) * damp(g ? 12 : 6, dt)); stepHunter(p, { f: g ? 1 : 0, r: 0, yaw: p.yaw, sprint: true }, dt, S.ev); bump(S, p, id);
}
export function birdBot(G, p, dt, B, I) {
  const S = G.S, id = G.pid; if (flyB(p, dt)) return; const s = seatOf(S, id); if (s >= 0) return pin(S, p, s, 1); if (p.perched !== 1) Object.assign(p, { perched: 1, y: Math.max(0, floorAt(p.x, p.z, p.y + .5)) + BR });
  let g = S.hot.end || !S.hot.f ? null : goal(G, id, p, B); if (p.kf) return; if (g) { g = round(S, p, g); if (Math.hypot(g[0] - p.x, g[1] - p.z) < .35) g = null; } p.act = 1; p.ws = EGG.v; I.fwd = !!g; I.brake = false; I.yaw = g ? Math.atan2(-(g[0] - p.x), -(g[1] - p.z)) : p.yaw; stepBird(p, I, dt, S.ev); bump(S, p, id, .3);
}
// golub kojim upravlja igrač
export function steer(S, p, m, yaw, dt, id) { if (flyB(p, dt) || !isEgg(S)) return; const s = seatOf(S, id); if (s >= 0) return pin(S, p, s, 1); if (p.perched !== 1) Object.assign(p, { perched: 1, sp: 0, pitch: 0, bank: 0, y: Math.max(0, floorAt(p.x, p.z, p.y + .5)) + BR }); p.act = 1; p.ws = EGG.v * Math.min(1, m + .1); stepBird(p, { yaw, pitch: 0, fwd: m > .25 && S.hot.f > 0 && !S.hot.end, brake: false, up: false, boost: false }, dt, S.ev); bump(S, p, id, .3); }
// kamera stoji iza igrača i uvijek gleda u sredinu, pa se jaja i prijatelji stalno vide
export function lookIn(S, p, yaw, dt) { const A = S.ln, d = Math.hypot(p.x - A.x, p.z - A.z); return d < 1.2 ? yaw : wrap(yaw + wrap(inward(A, p.x, p.z) - yaw) * damp(clamp(d * 1.6, 2, 9), dt)); }
