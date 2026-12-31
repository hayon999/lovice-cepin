// „Pigeon football” (lopta): golub je velika okrugla lopta s glavom svog igrača. Vrijedi svaki gol, a broji se onomu tko ju je zadnji udario.
// Tko prvi zabije BALL.to golova, dobiva pismo. Istekne li vrijeme, dobiva ga onaj tko vodi, a kod neriješenog lopta. Nakon gola lopta se vrati na sredinu. Svi gledaju teren iz istog kuta, kao na televiziji, pa W uvijek ide prema gore.
// S.hot.z === 4 je znak te runde. S.hot.f: 0 svi lete na teren, 1 igra se, 5 kraj; go: zvižduk; u: kad istekne vrijeme; by, bt: igrač koji je zadnji pucao i kada
// g: [{ id, pl, n: igrač koji je na početku ispred tog gola, a: kut }]; sc: golovi po igraču; gi, gt: u koji je gol lopta zadnje ušla i kada; ks: zadnji početak sa sredine; ko: do kada se poslije gola čeka. S.ln: x, y, z je sredina terena, a je smjer kamere.
import { BALL, ZAR, clamp, lerp, damp, wrap } from "./config.js";
import * as W from "./world.js";
import { lastS } from "./rounds.js";
import { toss, tossB, flyB } from "./statues.js";
import { BR, stepHunter, floorAt, hitBox, wetAt, r1, setTimeout2 as later } from "./sim.js";

const TAU = 6.2832, r2 = v => Math.round(v * 100) / 100, busy = p => !!p.launch || !!p.ride || p.fall > 0 || p.mob > 0;
export const isBall = S => S?.hot?.z === 4;
// gdje je golu sredina i u koji bi gol lopta s tog mjesta upala
export const goalAt = (S, q, R = BALL.R) => ({ x: S.ln.x + Math.cos(q.a) * R, z: S.ln.z + Math.sin(q.a) * R });
// golovi rastu dok netko ne zabije: koliko su puta već narasli, i pola širine
export const growN = S => { const Q = S.hot, G = BALL.gr, t = Q.end ? Q.u : S.t; return Q.go ? clamp(Math.floor((t - (Q.ks || Q.go) - G[0]) / G[1]) + 1, 0, G[3]) : 0; };
export const gwAt = S => BALL.gw + BALL.gr[2] * growN(S), ghAt = S => BALL.gh * (1 + (gwAt(S) / BALL.gw - 1) * .55);
const side = (S, q, x, z) => (z - S.ln.z) * Math.cos(q.a) - (x - S.ln.x) * Math.sin(q.a);
export const wait = S => S.t < (S.hot.ko || 0); // lopta se poslije gola vraća na sredinu
export function mouth(S, x, z, w = gwAt(S)) { return S.hot.g.findIndex(q => (x - S.ln.x) * Math.cos(q.a) + (z - S.ln.z) * Math.sin(q.a) > 0 && Math.abs(side(S, q, x, z)) < w); }
// koliko je lopta visoko iznad tla
export const up = p => p.y - BR - (p.gy ?? Math.max(0, floorAt(p.x, p.z, p.y + .5)));

// najbliže ravno i prazno mjesto: na terenu ne smije stajati ništa, a oko njega što manje
export function field(c, R) {
  let best = null, top = 1e9; for (const r of [0, 2.5, 5, 7.5, 10, 12.5]) { if (top < 1.1) break; for (let i = 0, n = r ? 10 : 1; i < n; i++) { const a = (i + r * .3) / n * TAU, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = Math.max(0, floorAt(x, z, c.y + 2.4)); let bad = r * .07 + R() * .2;
    for (const q of [0, 1.2, 2.4, 3.6, 4.8, 6, 6.9, 7.8, 8.8]) for (let k = 0, m = q ? 6 + q * 3 | 0 : 1; k < m && bad < top; k++) { const w = k / m * TAU, u = x + Math.cos(w) * q, v = z + Math.sin(w) * q, g = q < 7 ? 3 : .3; if (Math.abs(floorAt(u, v, y + 2.4) - y) > .07 || wetAt(u, v)) bad += g * (q < 7 ? .5 : 1); if (hitBox(u, y + .5, v) || hitBox(u, y + 1.4, v)) bad += g; } if (bad < top) { top = bad; best = { x, y, z }; } } }
  return { ...best, bad: top };
}
// odakle se teren najbolje vidi: bez zida i krošnje ispred kamere
function eye(A) {
  let best = 0, top = 1e9; const C = BALL.cam;
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, x = A.x + Math.sin(a) * C.d * Math.cos(C.e), z = A.z + Math.cos(a) * C.d * Math.cos(C.e), y = A.y + C.d * Math.sin(C.e); let bad = i % 4 * .05;
    for (let k = 0; k < 9; k++) { const b = k / 8 * TAU, r = k === 8 ? 0 : BALL.R * .85, px = A.x + Math.cos(b) * r, pz = A.z + Math.sin(b) * r, dx = x - px, dy = y - A.y - 1, dz = z - pz, L = Math.hypot(dx, dy, dz); if (W.ray(px, A.y + 1, pz, dx / L, dy / L, dz / L, L) < L - .3) bad += 3; for (let s = 3; s < L; s += 1.5) if (W.leafy(px + dx / L * s, A.y + 1 + dy / L * s, pz + dz / L * s, .4)) { bad += 1; break; } }
    if (bad < top) { top = bad; best = a; } }
  return best;
}
export function start(G, c) {
  const S = G.S, t = S.t, b = G.bird(), { F, ...go } = G.leave6(b); Object.assign(S, { fin: null, hat: null, rl: 0, rol: null, nk: 0, safe: 0, circ: null, pe: r1(t + 99) }); G.kbT = 0; b.kb = null; b.lop = b.inG = 0; G.lp = {}; G.ku = {}; G.gu = {}; G.zn = 0;
  const A = field(c, () => G.R()), L = G.hunters(), n = L.length, H = {}, a = eye(A), u0 = Math.atan2(-Math.cos(a), -Math.sin(a)); for (let i = n - 1; i > 0; i--) { const j = G.R() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; }
  S.ln = { x: r2(A.x), y: r2(A.y), z: r2(A.z), a: r2(a), sx: r2(A.x), sz: r2(A.z), n }; /* golovi su uvijek na istom mjestu na ekranu: gore, dolje lijevo i dolje desno */
  const g = L.map((id, i) => ({ id, pl: S.players[id].pl, n: S.players[id].name, a: r2(u0 + (n === 2 ? .5 : n === 4 ? i / n + .125 : i / n) * TAU + (n === 2 ? i * Math.PI : 0)) }));
  for (const q of g) { const x = A.x + Math.cos(q.a) * (BALL.R - 2), z = A.z + Math.sin(q.a) * (BALL.R - 2); H[q.id] = [r2(x), r2(Math.max(0, floorAt(x, z, A.y + 1.6))), r2(z)]; } H[G.pid] = [r2(A.x), r2(A.y), r2(A.z)];
  S.hot = { z: 4, u: r1(t + BALL.st + BALL.max), t0: r1(t), go: r1(t + BALL.st), ks: r1(t + BALL.st), ko: 0, sc: {}, by: "", bt: 0, iu: 0, n: 0, L: {}, last: "", f: 0, g };
  for (const id in H) if (G.br[id]) { const y = id === G.pid ? a : Math.atan2(-(A.x - H[id][0]), -(A.z - H[id][2])); id === G.pid ? tossB(b, H[id], y, BALL.fly) : toss(G.P[id], H[id], y, BALL.fly); }
  G.emit({ k: "vruce", id: G.pid, x: r1(b.x), y: r1(b.y), z: r1(b.z), ...go, hot: S.hot, circ: null, pe: S.pe, ln: S.ln, H });
}
export function step(G) {
  const S = G.S, t = S.t, Q = S.hot, b = G.bird(); if (Q.end) return; S.reveal = t + .3;
  if (!Q.f) { if (t >= Q.go) { S.hot = { ...Q, f: 1 }; G.emit({ k: "lopta", f: 1, hot: S.hot }); } return; }
  if (wait(S)) return;
  if (!b.kf && Math.hypot(b.x - S.ln.x, b.z - S.ln.z) > BALL.R - BALL.r + .3 && up(b) < ghAt(S)) { const i = mouth(S, b.x, b.z); if (i >= 0) return goal(G, i); }
  if (t >= Q.u) { const L = Object.entries(Q.sc).sort((x, y) => y[1] - x[1]); finish(G, Q, "", L[0] && L[0][1] > (L[1]?.[1] || 0) ? L[0][0] : ""); }
}
// gol: broji se onomu tko je loptu zadnji udario, a ako je nitko nije, najbližem lovcu
function goal(G, i) {
  const S = G.S, t = S.t, Q = S.hot, b = G.bird(), re = BALL.re; let by = Q.by; if (!by) { let d = 1e9; for (const o of G.hunters()) { const l = Math.hypot(G.P[o].x - b.x, G.P[o].z - b.z); if (l < d) { d = l; by = S.players[o].pl; } } }
  const who = Object.keys(S.players).find(o => S.players[o].pl === by), sc = { ...Q.sc, [by]: (Q.sc[by] || 0) + 1 }, H = { ...Q, sc, gi: i, gt: r1(t) }; if (who) S.players[who].gol = (S.players[who].gol || 0) + 1; if (sc[by] >= BALL.to) return finish(G, H, by);
  const ko = r1(t + re[0] + re[1]); S.hot = { ...H, by: "", bt: 0, ko, ks: ko, u: r1(Math.max(Q.u + ko - t, ko + 3)) }; S.slow = { k: .4, u: r1(t + .25) }; G.emit({ k: "gol", r: 1, id: Q.g[i].id, by, who, c: sc[by], hot: S.hot, slow: S.slow, x: r1(b.x), y: r1(b.y), z: r1(b.z) });
  later(G, re[0], () => { if (isBall(S) && !S.hot.end && G.br[G.pid]) back(S, G.bird()); });
}
// lopta izleti iz mreže i doleti na sredinu; igraču koji je lopta to napravi njegov ekran
export function back(S, p) { const A = S.ln; tossB(p, [A.x, A.y, A.z], A.a, BALL.re[1], 2.6); p.lop = p.inG = 0; }
function finish(G, H, by, ld = "") { // ld: vrijeme je isteklo, a on vodi
  const S = G.S, t = S.t, id = by || ld ? Object.keys(S.players).find(o => S.players[o].pl === (by || ld)) : G.pid, V = S.players[id], b = G.bird(); if (S.mode === "vrijeme") V.vr = Math.max(V.vr || 0, Math.min((V.vr || 0) + ZAR.sec, S.goal - lastS(V))); else V.pis = Math.min(S.need, V.pis + 1); V.golW = (V.golW || 0) + 1;
  S.hot = { ...H, end: 1, f: 5, u: r1(t), w: id }; S.slow = by ? { k: .35, u: r1(t + .3) } : null;
  G.emit({ k: "gol", id: by ? H.g[H.gi].id : "", w: V.pl, by, who: by ? id : "", n: V.pis, v: r1(V.vr || 0), hot: S.hot, slow: S.slow, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); G.result("gol", V.pl, { lp: V.pl, by, g: by ? 1 : ld ? 2 : 0 });
}

// kamo bi lopta otišla: od mene, a ako je neki gol blizu i otprilike iza nje, ravno u njega. Isto računaju domaćin i strelica na travi
export function aim(S, me, b, id, k = -1, hu = 0) {
  const D = BALL, x = b.x - me.x, z = b.z - me.z, d = Math.hypot(x, z) || .01, fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), bot = k >= 0; if (!(d < D.arm + (bot ? 0 : .35) && ((x * fx + z * fz) / d > -.2 || d < 1.5))) return null;
  let a = Math.atan2(z / d * .65 + fz * .35, x / d * .65 + fx * .35), v = D.kick[0], own = 0, G = null; for (const q of S.hot.g) { const g = goalAt(S, q, D.R + .6), w = Math.atan2(g.z - b.z, g.x - b.x), e = Math.hypot(g.x - b.x, g.z - b.z), da = wrap(w - a), c = Math.abs(da) + Math.max(0, e - D.sh) * .4; if (!G || c < G.c) G = { w, e, da, c }; }
  if (G.e < D.sh && Math.abs(G.da) < (bot ? D.as * 1.2 : D.as)) { own = 1; const E = hu ? D.errH : D.err; a = G.w + (bot ? (Math.random() - .5) * lerp(E[0], E[1], k) : 0); v = clamp(D.kick[1] + G.e * D.kick[2], 7, D.kick[3]) * (bot && hu ? D.kH : 1); } else a += bot ? clamp(G.da, -.5, .5) + (Math.random() - .5) * .5 : clamp(G.da, -.25, .25); return { a, v, own };
}
// Tko udari dok je lopta u zraku, promaši i padne
export function kick(G, id) {
  const S = G.S, t = S.t, Q = S.hot, D = BALL, me = G.P[id], b = G.bird(); if (Q.end || Q.f !== 1 || wait(S) || !me || id === G.pid || busy(me) || t < (G.gu[id] || 0)) return false; G.gu[id] = t + D.cd - .1;
  const bot = !!G.br[id], h = up(b), fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), P = S.players[id], w = aim(S, me, b, id, bot ? Math.min(1, G.kk(id)) : -1, G.br[G.pid] ? 0 : 1);
  if (w) {
    if (h > D.over) { P.zrak = (P.zrak || 0) + 1; G.emit({ k: "sut", id, ok: 0, x: r1(b.x), y: r1(b.y), z: r1(b.z) }); G.trip(id, "promasaj", .9, 1, fx * 3, 3.2, fz * 3, "", true); return false; }
    const o = { vx: r2(Math.cos(w.a) * w.v), vy: D.kick[4], vz: r2(Math.sin(w.a) * w.v) }; S.hot = { ...Q, by: P.pl, bt: r2(t), n: Q.n + 1 }; P.sut = (P.sut || 0) + 1; if (G.br[G.pid]) kicked(b, o, t, id); G.emit({ k: "sut", id, ok: 1, ...o, hot: S.hot, x: r2(b.x), y: r2(b.y), z: r2(b.z) }); return true;
  }
  let g = null; for (const o of G.hunters()) { if (o === id || busy(G.P[o]) || t < (G.ku[o] || 0)) continue; const q = G.P[o], X = q.x - me.x, Z = q.z - me.z, l = Math.hypot(X, Z) || .01, u = l - (X * fx + Z * fz) / l * .8; if (l < D.arm && (!g || u < g.u)) g = { o, u, x: X / l, z: Z / l }; }
  G.emit({ k: "gurni", id, to: g ? g.o : "", n: g ? 1 : 0, w: 0, f: 1, x: r1(me.x), y: r1(me.y), z: r1(me.z) }); if (!g) return false; G.ku[g.o] = t + 2; P.gurn = (P.gurn || 0) + 1; return G.trip(g.o, "gurnut", .7, 1, g.x * 6, 3.2, g.z * 6, id, true);
}
// tko vodi loptu, primi udarac: neko vrijeme se slabije upravlja
export function kicked(p, e, t, id) { p.vx = e.vx; p.vz = e.vz; p.vy = Math.max(p.vy > 0 ? p.vy : 0, e.vy); p.kkT = t; p.kkI = id; p.spun = 0; }
// lopta je nekoga pregazila ili mu skočila na glavu
export function flat(G, o, how) { const S = G.S, t = S.t, h = G.P[o], b = G.bird(); if (!isBall(S) || S.hot.end || !h || o === G.pid || busy(h) || t < (G.ku[o] || 0) || Math.hypot(h.x - b.x, h.z - b.z) > 3) return false; G.ku[o] = t + BALL.imm; const v = Math.hypot(b.vx, b.vz) || 1; S.players[G.pid].gaz = (S.players[G.pid].gaz || 0) + 1; G.emit({ k: "pregazen", id: o, how, by: S.hot.by, x: r1(h.x), y: r1(h.y), z: r1(h.z) }); return G.trip(o, "lopta", .9, 1, b.vx / v * 4, 3, b.vz / v * 4, G.pid, true); }

// kotrljanje: računa ga onaj tko upravlja loptom. mx, mz: kamo želi; hop: skok. Vraća što se dogodilo
export function roll(S, p, mx, mz, hop, dt, P, id) {
  if (flyB(p, dt) || !isBall(S)) return null; const D = BALL, Q = S.hot, A = S.ln, gy = p.gy = Math.max(0, floorAt(p.x, p.z, p.y + .5)); let ev = null;
  if (p.perched !== 1 || !p.lop) Object.assign(p, { perched: 1, sp: 0, pitch: 0, bank: 0, y: gy + BR, vx: 0, vy: 0, vz: 0, lop: 1, inG: 0, kkT: -9, phT: -9 }); p.act = 1; p.walk = p.flap = p.lift = 0; const fl = p.y > gy + BR + .03, v0 = Math.hypot(p.vx, p.vz), on = Q.f === 1 && !Q.end;
  if (on) { const m = Math.hypot(mx, mz); if (m > .15) { const q = D.own[1] * (S.t - p.kkT < D.dz ? D.dk : fl ? .6 : 1) * dt, al = (p.vx * mx + p.vz * mz) / m; if (al < D.own[0]) { p.vx += mx * q; p.vz += mz * q; } } if (hop && !fl && S.t > (p.hpT || 0)) { p.vy = D.hop[0]; p.hpT = S.t + D.hop[1]; ev = { k: "hop" }; } }
  if (!fl) { const v = Math.hypot(p.vx, p.vz), w = Math.max(0, v * Math.exp(-D.dr[0] * dt) - D.dr[1] * dt); if (v > .001) { p.vx *= w / v; p.vz *= w / v; } }
  p.vy -= D.g * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; if (p.y <= gy + BR) { p.y = gy + BR; p.vy = p.vy < -3 ? -p.vy * .42 : 0; } p.yaw = v0 > .4 ? Math.atan2(-p.vx, -p.vz) : p.yaw;
  // mreža, stativa i rub
  const dx = p.x - A.x, dz = p.z - A.z, d = Math.hypot(dx, dz) || .01; if (p.inG) { const k = Math.exp(-7 * dt); if (d > D.R + .75) { p.vx *= k * .9; p.vz *= k * .9; const l = D.R + .95; if (d > l) { p.x = A.x + dx / d * l; p.z = A.z + dz / d * l; } } return ev; }
  if (d > D.R - D.r) { const i = on && p.y - gy - BR < ghAt(S) && (S.t - p.kkT < 1.7 || S.t - (p.phT || -9) < .9) ? mouth(S, p.x, p.z, gwAt(S) - .12) : -1; if (i >= 0) { if (d > D.R - .2) p.inG = i + 1; } else { const nx = dx / d, nz = dz / d, vn = p.vx * nx + p.vz * nz; if (vn > 0) { p.vx -= (1 + D.bo) * vn * nx; p.vz -= (1 + D.bo) * vn * nz; if (vn > 3) ev = { k: mouth(S, p.x, p.z, gwAt(S) + .45) >= 0 ? "stativa" : "rub", v: vn }; } p.x = A.x + nx * (D.R - D.r); p.z = A.z + nz * (D.R - D.r); } }
  // tijela: tko naleti, gura loptu pred sobom; brza lopta ga pregazi, a lopta koja padne odozgo mu skoči na glavu
  for (const o in P) { const h = P[o]; if (o === id || !h || h.launch || h.ride || h.fall > 0 || o === p.kkI && S.t - p.kkT < .22) continue; const x = p.x - h.x, z = p.z - h.z, l = Math.hypot(x, z) || .01, y = p.y - BR - (h.y || 0), r = D.r + .34; if (l > r || y > 1.75) continue; const nx = x / l, nz = z / l;
    if (y > .55 && p.vy < 0) { p.vy = 6; ev = { k: "sudar", o, how: "glava" }; continue; }
    if (y > 1.1) continue; p.x = h.x + nx * r; p.z = h.z + nz * r; const bv = p.vx * nx + p.vz * nz, hv = (h.vx || 0) * nx + (h.vz || 0) * nz; if (-bv > D.hit && on) { ev = { k: "sudar", o, how: "strike" }; p.vx -= nx * bv * .5; p.vz -= nz * bv * .5; continue; } if (bv < hv + .3) { const w = Math.max(hv * 1.1, -bv * .45) - bv; p.vx += nx * w; p.vz += nz * w; if (hv > 1) p.phT = S.t; } }
  return ev;
}
// igrač je lopta: smjer je onakav kakav se vidi na ekranu
export function steer(S, p, m, yaw, dt, P, id, hop) { const k = Math.min(1, m); return roll(S, p, -Math.sin(yaw) * k, -Math.cos(yaw) * k, hop, dt, P, id); }

// ---------------- računalo ----------------
// lovac: dođe iza lopte tako da mu je najbliži gol ispred nje, digne nogu i udari
export function bot(G, id, dt) {
  const S = G.S, t = S.t, Q = S.hot, D = BALL, p = G.P[id], B = G.br[id], b = G.bird(), A = S.ln, k = Math.min(1, G.kk(id)), hu = !G.br[G.pid], R = Math.random; p.q = p.aim = 0; p.nv = 1; p.ch = D.v / 8.7 * lerp(.86, 1, k); p.pitch = 0; B.wu = B.dw = null; if (busy(p)) return void stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev);
  let g = null; if (Q.f === 1 && !Q.end) {
    if (B.lz) { /* noga je već u zraku: prati loptu i udari kad dođe vrijeme */ g = [b.x, b.z]; if (t >= B.lz.u) { B.lz = null; B.ln = t + lerp(1.7, 1, k) + R() * .7; p.yaw = Math.atan2(-(b.x - p.x), -(b.z - p.z)); kick(G, id); if (busy(p)) return; } }
    else {
      if (t > (B.lr || 0)) { B.lr = t + lerp(.32, .14, k) + R() * .1; const e = .3, bx = b.x + b.vx * e, bz = b.z + b.vz * e; let c0 = 99; Q.g.forEach((o, i) => { const g = goalAt(S, o), c = Math.abs(wrap(Math.atan2(bz - g.z, bx - g.x) - Math.atan2(p.z - bz, p.x - bx))) + Math.hypot(g.x - bx, g.z - bz) * .3 - (B.gq === i ? .5 : 0); if (c < c0) { c0 = c; B.gn = i; } }); B.gq = B.gn; const q = goalAt(S, Q.g[B.gq]), ux = bx - q.x, uz = bz - q.z, ul = Math.hypot(ux, uz) || 1, me = Math.atan2(p.z - bz, p.x - bx), to = Math.atan2(uz, ux), da = wrap(to - me), d = Math.hypot(p.x - bx, p.z - bz); B.la = Math.abs(da); if (Math.abs(da) > .6) { const a = me + Math.sign(da) * Math.min(Math.abs(da), 1), r = clamp(d, 1.7, 3); B.lg = [bx + Math.cos(a) * r, bz + Math.sin(a) * r]; } else B.lg = [bx + ux / ul * .9, bz + uz / ul * .9]; }
      g = B.lg; const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < D.arm + .5 && B.la < lerp(.95, .6, k) + (t - (B.ln || 0) > 2.5 ? .7 : 0) && t > (B.ln ??= t + .3 + R() * .8) && !wait(S) && up(b) < .4 && (!hu || t > G.zn)) { const T = hu ? lerp(D.wu[0], D.wu[1], G.jak ? G.jak(id) : k) : .22 + R() * .1; B.lz = { u: t + T }; if (hu) G.zn = t + T + D.zg; G.emit({ k: "zamah", id, d: r2(T), x: r1(p.x), y: r1(p.y), z: r1(p.z) }); }
    }
  }
  const l = g ? Math.hypot(g[0] - p.x, g[1] - p.z) : 0, y = l > .15 ? Math.atan2(-(g[0] - p.x), -(g[1] - p.z)) : Math.atan2(-(b.x - p.x), -(b.z - p.z)); p.yaw = wrap(p.yaw + wrap(y - p.yaw) * damp(11, dt)); stepHunter(p, { f: l > .3 && !(B.lz && l < 1.25) ? 1 : 0, r: 0, yaw: p.yaw, sprint: true }, dt, S.ev); inside(S, p);
}
// lopta: bježi od nogu i golova, a kad joj se netko približi, zna poskočiti
export function birdBot(G, p, dt, B) {
  const S = G.S, t = S.t, Q = S.hot, D = BALL, A = S.ln, k = Math.min(1, G.kk(G.pid)), R = Math.random; let x = (A.x - p.x) * .1, z = (A.z - p.z) * .1, hop = 0, near = 9; if (p.kf || !Q.f || Q.end) return void act(G, roll(S, p, 0, 0, 0, dt, G.P, G.pid));
  for (const o of G.hunters()) { const h = G.P[o], dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz) || .1; if (!busy(h)) { near = Math.min(near, l); x += dx / l * 3 / l; z += dz / l * 3 / l; } } for (const q of Q.g) { const e = goalAt(S, q), dx = p.x - e.x, dz = p.z - e.z, l = Math.hypot(dx, dz) || .1; if (l < 5) { x += dx / l * 5 / l; z += dz / l * 5 / l; } }
  if (near < 2.3 && t > (B.lh ??= t + 1)) { B.lh = t + lerp(1.6, .9, k) + R() * .8; hop = R() < lerp(.2, .55, k) ? 1 : 0; } const l = Math.hypot(x, z) || 1, m = lerp(.65, 1, k); act(G, roll(S, p, x / l * m, z / l * m, hop, dt, G.P, G.pid));
}
// što se lopti dogodilo, domaćin javi svima
export function act(G, e) { if (!e) return; if (e.k === "sudar") flat(G, e.o, e.how); }
// golubovi s trga sjede oko terena i navijaju, a Teta Ruža sudi
const O9 = { n: 0 }; export function fan(S, i, t, o) {
  const A = S.ln, Q = S.hot, n = Q.g.length, s = i % n, j = i / n | 0, g0 = Math.asin((BALL.gw + .75) / BALL.R), w = TAU / n - 2 * g0, m = 15, a = Q.g[s].a + g0 + w * ((j + .5 + (i * .37 % .5 - .25)) / m), r = BALL.R + 1.05 + (j % 2) * .75 + i * .61 % .3, u = S.t - Q.t0 - .3 - i * .017; if (u < 0) return false;
  o.x = A.x + Math.cos(a) * r; o.z = A.z + Math.sin(a) * r; o.y = Math.max(0, floorAt(o.x, o.z, A.y + .7)); o.yaw = Math.atan2(Math.cos(a), Math.sin(a)) + Math.sin(t * .7 + i) * .15; o.walk = o.peck = o.pz = o.pk = o.ft = o.hop = 0; o.coo = (t * .5 + i * .37) % 1 < .3 ? 1 : 0;
  const e = Q.end ? t * 9 + i * 1.3 : (t * 1.1 + i * .73) % 5 * Math.PI, y = Q.end ? Math.abs(Math.sin(e)) * .55 : e < Math.PI ? Math.sin(e) * .3 : 0; o.y += y + Math.max(0, 1 - u * 2.4) ** 2 * 6; o.hop = y > .05 || u < .4 ? 1 : 0; if (Q.end) o.yaw += Math.sin(e * .5) * .5; return true;
}
export const refAt = (S, o = O9) => { const A = S.ln, Q = S.hot, a = Q.g[0].a + Math.PI / Q.g.length, r = BALL.R + 2.1; o.x = A.x + Math.cos(a) * r; o.z = A.z + Math.sin(a) * r; o.y = Math.max(0, floorAt(o.x, o.z, A.y + 1.2)); return o; };
// lovci ostaju na terenu
export function inside(S, p) { const A = S.ln, dx = p.x - A.x, dz = p.z - A.z, d = Math.hypot(dx, dz), R = BALL.R - .35; if (d > R && !p.launch) { p.x = A.x + dx / d * R; p.z = A.z + dz / d * R; } }
