// „Statues” (kipovi): trči dok teta Ruža pleše okrenuta leđima, smrzni se kad se okrene. Tko prvi dođe do nje, dobiva pismo.
// S.hot.z === 2 je znak te runde. S.hot.f: 0 svi lete na start, 1 Ruža pleše (trči), 2 okreće se (stani), 3 gleda, 4 kraj; S.hot.nx: kad se to mijenja; S.hot.n: koji put već pleše.
// Staza je u S.ln: x, y, z je Ruža, a je smjer trčanja, sx i sz je sredina starta.
import { KIP, ZAR, clamp, lerp, damp, wrap } from "./config.js";
import { lastS } from "./rounds.js";
import { BR, stepHunter, stepBird, findPath, wetAt, floorAt, hitBox, setTimeout2 as later, r1 } from "./sim.js";

export const isKip = S => S?.hot?.z === 2;
// poza u kojoj se tko smrzne (1 do 8), svaki put druga; golub se pravi da spava, sunča se ili pleše
export const poseOf = (S, id) => { const Q = S?.hot; if (Q?.z !== 2 || Q.f !== 2 && Q.f !== 3 || Q.end) return 0; let h = Q.n * 3 + (Q.t0 | 0); for (const c of String(id)) h = h * 31 + c.charCodeAt(0) | 0; return 1 + (h >>> 0) % 8; };
// svaki put se okrene malo brže
export const turnT = n => lerp(KIP.tu[0], KIP.tu[1], clamp((n - 1) / 4, 0, 1));
// tko zaostaje za prvim, trči malo brže, pa je kraj tijesan i nakon jednog udarca torbom; P su tijela, me je moje
export const pace = (S, P, me, b) => { const A = S.ln, p = P[me]; if (!A || !p) return 1; const d = q => Math.hypot(q.x - A.x, q.z - A.z), o = d(p); let m = o; for (const i in P) if (i !== me && P[i]) m = Math.min(m, d(P[i])); if (b) m = Math.min(m, d(b)); return 1 + KIP.rb * clamp((o - m) / 10, 0, 1); };
const r2 = v => Math.round(v * 100) / 100, busy = p => !!p.launch || !!p.kf || !!p.ride || p.fall > 0 || p.mob > 0;

// najčišći ravni prolaz kroz trg
export function lane(c, R) {
  let best = null, top = 1e9;
  // prvo kroz sredinu trga, a ako ondje smeta zid, malo ustranu
  for (const [u, l] of [[0, 0], [0, 4], [0, -4], [5, 0], [-5, 0], [5, 4], [5, -4], [-5, 4], [-5, -4], [0, 8], [0, -8]]) if (top > 1.5) for (let i = 0; i < 32; i++) {
    const a = i / 32 * 6.2832, dx = -Math.sin(a), dz = -Math.cos(a), ox = c.x + dx * u - dz * l, oz = c.z + dz * u + dx * l; let bad = R() * .9 + (u || l ? .5 : 0);
    for (let s = -5.8; s <= KIP.L + 1.6 && bad < top; s += .8) for (let w = -5; w <= 5.01; w += 1) {
      const q = s - KIP.L / 2, x = ox + dx * q - dz * w, z = oz + dz * q + dx * w, y = floorAt(x, z, c.y + 2.4), m = s < -1.2 ? .5 : Math.abs(w) < 3.4 ? 1 : .35;
      if (Math.abs(y - c.y) > .4 || wetAt(x, z)) bad += 2 * m; else if (hitBox(x, y + .5, z) || hitBox(x, y + 1.4, z)) bad += m * (s > KIP.L - 1 || s < 1 ? 3 : 1);
    }
    if (bad < top) { top = bad; best = { a, dx, dz, x: ox, z: oz }; }
  }
  const h = KIP.L / 2; return { ...best, x0: best.x - best.dx * h, z0: best.z - best.dz * h, x1: best.x + best.dx * h, z1: best.z + best.dz * h, bad: top };
}
// jato te baci na mjesto: lovac leti kao s trampolina, golub u luku
export function toss(p, q, a, d = KIP.fly) { Object.assign(p, { ride: null, mob: 0, fall: 0, fk: 0, stun: 0, yaw: a ?? p.yaw, vx: 0, vy: 0, vz: 0, ground: false, launch: { x0: p.x, y0: p.y, z0: p.z, x: q[0], y: q[1], z: q[2], t: 0, d, top: Math.max(p.y, q[1]) + 5 } }); }
export function tossB(b, q, a, d = KIP.fly, h = 4) { b.kf = { x0: b.x, y0: b.y, z0: b.z, x: q[0], y: q[1] + BR, z: q[2], t: 0, d, h }; Object.assign(b, { perched: 0, act: 0, sp: 0, vx: 0, vy: 0, vz: 0, bank: 0, pitch: 0, kb: null, turbo: 0 }); if (a !== undefined) b.yaw = a; }
export function flyB(b, dt) { const k = b.kf; if (!k) return false; k.t += dt; const u = clamp(k.t / k.d, 0, 1), e = u * u * (3 - 2 * u); b.x = lerp(k.x0, k.x, e); b.z = lerp(k.z0, k.z, e); b.y = lerp(k.y0, k.y, u) + Math.sin(u * Math.PI) * k.h; b.flap = 1; b.vx = b.vy = b.vz = 0; if (u >= 1) { b.kf = null; Object.assign(b, { perched: 1, act: 1, flap: 0, y: k.y }); } return true; }

export function start(G, c) {
  const S = G.S, t = S.t, b = G.bird(), { F, ...go } = G.leave6(b); Object.assign(S, { fin: null, hat: null, rl: 0, rol: null, nk: 0, safe: 0, circ: null, pe: r1(t + 99) }); G.kbT = 0; b.kb = null; G.lp = {}; G.kp = {}; G.ku = {}; G.kz = {};
  const A = lane(c, () => G.R()), ids = Object.keys(G.P), H = {}; for (let i = ids.length - 1; i > 0; i--) { const j = G.R() * (i + 1) | 0; [ids[i], ids[j]] = [ids[j], ids[i]]; }
  S.ln = { x: r2(A.x1), y: r2(floorAt(A.x1, A.z1, c.y + 2.4)), z: r2(A.z1), a: +A.a.toFixed(4), sx: r2(A.x0), sz: r2(A.z0), n: ids.length };
  ids.forEach((id, i) => { const w = (i - (ids.length - 1) / 2) * KIP.w, x = A.x0 - A.dz * w, z = A.z0 + A.dx * w; H[id] = [r2(x), r2(Math.max(0, floorAt(x, z, c.y + 1.6))), r2(z)]; });
  S.hot = { z: 2, u: r1(t + KIP.max), t0: r1(t), go: r1(t + KIP.st), by: "", iu: 0, n: 0, L: {}, last: "", f: 0, nx: r2(t + KIP.st), r: 0 };
  for (const id in H) if (G.br[id]) id === G.pid ? tossB(b, H[id], S.ln.a) : toss(G.P[id], H[id], S.ln.a);
  G.emit({ k: "vruce", id: G.pid, x: r1(b.x), y: r1(b.y), z: r1(b.z), ...go, hot: S.hot, circ: null, pe: S.pe, ln: S.ln, H });
}
export function step(G, b) {
  const S = G.S, t = S.t, Q = S.hot, A = S.ln; if (Q.end) return; S.reveal = t + .3;
  if (t >= Q.nx) {
    const f = Q.f === 1 ? 2 : Q.f === 2 ? 3 : 1, n = Q.n + (f === 1 ? 1 : 0), u = G.R(), d = f === 1 ? n === 1 ? KIP.g[0] : lerp(KIP.g[1], KIP.g[2], u) : f === 2 ? turnT(n) : lerp(KIP.re[0], KIP.re[1], u);
    S.hot = { ...Q, f, n, nx: r2(t + d), r: f === 3 ? r2(t) : Q.r }; G.kp = {}; G.emit({ k: "kip", f, d: r2(d), hot: S.hot }); return;
  }
  for (const id of Object.keys(G.P)) {
    const p = id === G.pid ? b : G.P[id]; if (!p || busy(p)) { delete G.kp[id]; continue; }
    if (Q.f && Math.hypot(p.x - A.x, p.z - A.z) < KIP.r) return finish(G, id);
    if (Q.f !== 3 || t < Q.r + (G.br[id] ? KIP.gr[0] : KIP.gr[1]) || t < (G.ku[id] || 0)) continue; const o = G.kp[id]; if (!o) G.kp[id] = { x: p.x, z: p.z }; else if (Math.hypot(p.x - o.x, p.z - o.z) > KIP.mv + (G.br[id] ? 0 : .1)) caught(G, id, "");
  }
  if (t > Q.u) finish(G, Object.keys(G.P).sort((i, j) => far(G, i) - far(G, j))[0], 1);
}
const far = (G, id) => { const p = id === G.pid ? G.bird() : G.P[id], A = G.S.ln; return Math.hypot(p.x - A.x, p.z - A.z); };
// teta Ruža je u tren oka iza njega i zamahne torbom: odleti natrag, ali ne dalje od starta
export function caught(G, id, by, loud = 0, ct = 0) {
  const S = G.S, t = S.t, A = S.ln, bird = id === G.pid, p = bird ? G.bird() : G.P[id]; if (!p || S.hot?.end || !bird && (p.launch || p.ride) || bird && p.kf) return; const dx = -Math.sin(A.a), dz = -Math.cos(A.a), s = (p.x - A.sx) * dx + (p.z - A.sz) * dz, back = clamp(s + .4, 1.2, KIP.back), V = S.players[id];
  V.kip = (V.kip || 0) + 1; if (by) S.players[by].kipG = (S.players[by].kipG || 0) + 1; G.ku[id] = t + 1.9; delete G.kp[id]; const to = [r2(p.x - dx * back), 0, r2(p.z - dz * back)]; to[1] = r2(Math.max(0, floorAt(to[0], to[2], p.y + 1)));
  delete G.kz?.[id]; G.emit({ k: "kipudar", id, by, ct, n: V.kip, v: loud, x: r2(p.x), y: r2(bird ? p.y - BR : p.y), z: r2(p.z), to: bird ? to : null });
  later(G, KIP.hit, () => { if (!isKip(G.S) || G.S.hot.end) return; if (id === G.pid) { if (G.br[id]) tossB(G.bird(), to, undefined, .95, 3); } else G.trip(id, "kip", 1.15, 1, -dx * back * 1.2, 6.2, -dz * back * 1.2, by, true); });
}
// Loud mode: tko se nasmije ili progovori dok teta Ruža gleda, čula ga je
export function heard(G, id) { const S = G.S; if (S.hot?.f === 3 && !S.hot.end && S.players[id]?.mic && S.t > (G.ku[id] || 0) && S.t > S.hot.r + .3) caught(G, id, "", 1); }
function finish(G, id, late = 0) {
  const S = G.S, t = S.t, W = S.players[id], p = id === G.pid ? G.bird() : G.P[id]; if (S.mode === "vrijeme") W.vr = Math.max(W.vr || 0, Math.min((W.vr || 0) + ZAR.sec, S.goal - lastS(W))); else W.pis = Math.min(S.need, W.pis + 1); W.kipW = (W.kipW || 0) + 1;
  S.hot = { ...S.hot, end: 1, f: 4, u: r1(t) }; S.slow = null; G.bird().kf = null; G.emit({ k: "kipkraj", id, w: W.pl, n: W.pis, v: r1(W.vr || 0), late, hot: S.hot, x: r1(p.x), y: r1(p.y), z: r1(p.z) }); G.result("kip", W.pl, { lp: W.pl, by: "", late });
}
// koga bih gurnuo: najbliži u dosegu ruku, radije onaj ispred mene; on: točno taj
function target(G, id, me, on) {
  const t = G.S.t, sn = -Math.sin(me.yaw), cs = -Math.cos(me.yaw); let g = null;
  for (const o of on ? [on] : Object.keys(G.P)) { if (o === id) continue; const q = o === G.pid ? G.bird() : G.P[o]; if (!q || busy(q) || !on && G.br[id] && !G.br[o] && t < (G.hu?.[o] || 0)) continue; const x = q.x - me.x, z = q.z - me.z, d = Math.hypot(x, z) || .01; if (d > KIP.arm + (on ? .8 : 0)) continue; const v = d - (x * sn + z * cs) / d * .8; if (!g || v < g.v) g = { o, v, x: x / d, z: z / d }; }
  return g;
}
// računalo prvo digne ruke: tko to vidi, može gurnuti prvi. Ruža gleda dok se to ne riješi
function wind(G, id) {
  const S = G.S, t = S.t, me = id === G.pid ? G.bird() : G.P[id], g = target(G, id, me); if (!g) return; const d = G.br[g.o] ? .35 : KIP.wu; (G.kz ??= {})[id] = { o: g.o, u: t + d }; if (!G.br[g.o]) (G.hu ??= {})[g.o] = t + KIP.hum;
  if (S.hot.f === 3 && S.hot.nx < t + d + .4) S.hot = { ...S.hot, nx: r2(t + d + .4) }; G.emit({ k: "kipzam", id, to: g.o, d, hot: S.hot, x: r1(me.x), y: r1(me.y), z: r1(me.z) });
}
// zamah je gotov: gurne ako je još ondje i ako Ruža još gleda
function swing(G, id, p) { const z = G.kz?.[id], q = z && (z.o === G.pid ? G.bird() : G.P[z.o]); if (!z) return false; p.yaw = wrap(p.yaw + wrap(Math.atan2(-(q.x - p.x), -(q.z - p.z)) - p.yaw) * .2); if (G.S.t < z.u) return true; delete G.kz[id]; if (G.S.hot.f === 3) push(G, id, z.o); return true; }
// guranje: dok pleše, susjed samo posrne; dok gleda, Ruža vidi njega, a ne tebe
export function push(G, id, on = null) {
  const S = G.S, t = S.t, Q = S.hot, me = id === G.pid ? G.bird() : G.P[id]; if (Q.end || !Q.f || !me || busy(me)) return false; const th = Object.keys(G.kz ??= {}).find(i => G.kz[i].o === id && t < G.kz[i].u + .05); if (!th && t < ((G.gu ??= {})[id] || 0)) return false; (G.gu ??= {})[id] = t + KIP.cd - .1; let g = target(G, id, me, th || on);
  G.emit({ k: "gurni", id, to: g ? g.o : "", n: g ? 1 : 0, w: 0, f: Q.f, x: r1(me.x), y: r1(me.y), z: r1(me.z) }); if (!g) return false; const P = S.players[id]; P.gurn = (P.gurn || 0) + 1; const hot = Q.f === 3 || Q.f === 2 && Q.nx - t < .2, o = g.o, q = o === G.pid ? G.bird() : G.P[o];
  if (o === G.pid) { const L = hot ? 1 : 2.2, to = [r2(q.x + g.x * L), 0, r2(q.z + g.z * L)]; to[1] = r2(Math.max(0, floorAt(to[0], to[2], q.y + 1))); G.emit({ k: "kipgur", id: o, by: id, to }); if (G.br[o]) tossB(q, to, undefined, .4, .7); }
  else G.trip(o, "gurnut", hot ? .4 : .75, 1, g.x * (hot ? 4 : 6.4), hot ? 2.2 : 3.4, g.z * (hot ? 4 : 6.4), id, true);
  if (hot) later(G, .3, () => { if (G.S.hot === Q || G.S.hot?.z === 2 && !G.S.hot.end) { const c = o === G.pid ? G.bird() : G.P[o]; if (c) { if (o === G.pid) c.kf = null; caught(G, o, id, 0, th ? 1 : 0); } } }); return true;
}
// računalo: krene malo nakon drugih, a ponekad prekasno stane
function mind(G, id, B) {
  const Q = G.S.hot, t = G.S.t, k = Math.min(1, G.kk(id)), R = Math.random, key = Q.n * 10 + Q.f; if (B.kn !== key) { B.kn = key; if (Q.f === 1) { B.ks = t + lerp(.2, .08, k) + R() * lerp(.6, .24, k); B.ke = 1e9; B.kw = (R() - .5) * 1.4; } if (Q.f === 2) { const late = R() < lerp(.32, .05, k); B.ke = t + (late ? turnT(Q.n) + KIP.gr[0] + .15 + R() * .35 : .1 + R() * .3); B.kg = R() < lerp(.14, .42, k) ? t + turnT(Q.n) + .15 + R() * .4 : 0; } }
  return Q.f === 1 ? t > (B.ks || 0) : (Q.f === 2 || Q.f === 3) && t < (B.ke || 0);
}
function aim(G, p, B) { const A = G.S.ln, d = Math.hypot(A.x - p.x, A.z - p.z), t = G.S.t; if (t > (B.kr || 0)) { B.kr = t + .5; const s = Math.min(d, 7), a = d < 8 ? Math.atan2(-(A.x - p.x), -(A.z - p.z)) : A.a, x = p.x - Math.sin(a) * s, z = p.z - Math.cos(a) * s, L = findPath(p.x, p.z, x, z); B.kq = L.length ? L : [[x, z]]; } while (B.kq?.length > 1 && Math.hypot(B.kq[0][0] - p.x, B.kq[0][1] - p.z) < 1.1) B.kq.shift(); const g = B.kq?.[0] || [A.x, A.z]; return Math.atan2(-(g[0] - p.x), -(g[1] - p.z)); }
export function bot(G, id, dt) {
  const S = G.S, t = S.t, Q = S.hot, p = G.P[id], B = G.br[id]; p.q = p.aim = 0; p.nv = 1; p.ch = KIP.v / 8.7 * pace(S, G.P, id, G.bird()); B.wu = B.dw = null; const go = !Q.end && mind(G, id, B) && !busy(p); if (busy(p)) { stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev); return; }
  if (Q.end) { const w = Object.keys(S.players).find(i => S.players[i].pl === S.res?.w), q = w === G.pid ? G.bird() : G.P[w]; if (q && w !== id) p.yaw = wrap(p.yaw + wrap(Math.atan2(-(q.x - p.x), -(q.z - p.z)) - p.yaw) * damp(5, dt)); stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev); return; }
  if (go) p.yaw = wrap(p.yaw + wrap(aim(G, p, B) - p.yaw) * damp(8, dt)); p.pitch = 0; stepHunter(p, { f: go ? 1 : 0, r: 0, yaw: p.yaw, sprint: true }, dt, S.ev);
  if (swing(G, id, p)) return; if (B.kg && t > B.kg && Q.f === 3) { B.kg = 0; wind(G, id); }
}
export function birdBot(G, p, dt, B, I) {
  const S = G.S, t = S.t, Q = S.hot; if (flyB(p, dt)) return; if (p.perched !== 1) Object.assign(p, { perched: 1, act: 1, y: Math.max(0, floorAt(p.x, p.z, p.y + .5)) + BR }); const go = !Q.end && mind(G, G.pid, B); p.act = 1; p.ws = KIP.v * pace(S, G.P, G.pid); I.fwd = go; I.brake = false; I.yaw = go ? aim(G, p, B) : p.yaw; stepBird(p, I, dt, S.ev); if (swing(G, G.pid, p)) return; if (B.kg && t > B.kg && Q.f === 3) { B.kg = 0; wind(G, G.pid); }
}
// golub kojim upravlja igrač: hoda po tlu kao u jatu, samo brže
export function steer(S, p, m, yaw, dt, k = 1) { if (flyB(p, dt) || !S.hot) return; if (p.perched !== 1) Object.assign(p, { perched: 1, act: 1, sp: 0, pitch: 0, bank: 0, y: Math.max(0, floorAt(p.x, p.z, p.y + .5)) + BR }); p.act = 1; p.ws = KIP.v * k * Math.min(1, m + .1); stepBird(p, { yaw, pitch: 0, fwd: m > .25 && S.hot.f > 0 && !S.hot.end, brake: false, up: false, boost: false }, dt, S.ev); }
