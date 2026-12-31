// „Showdown”: zadnja prilika goluba. Kad ga lovac uhvati dok nosi zadnje pismo (ili mu teku zadnje sekunde), tijelo ne prelazi odmah, nego o njemu odluči dvoboj. Tko do pobjede dođe neuhvaćen, pobijedio je bez dvoboja.
// Stoje jedno nasuprot drugome i čekaju NOW!: tko prvi pritisne, dobiva (golub leti dalje, lovac dobiva tijelo), a tko pritisne prerano, gubi. Ostali smiju jednom povikati krivu riječ.
// S.du: a i b su sjedala goluba i lovca; f: 0 dolazak, 1 čekanje, 2 NOW!, 3 ishod; t je kad je ta faza počela, t0 početak, L trajanje dolaska;
// c: [x, y, z, dx, dz, nx, nz] sredina, smjer od goluba prema lovcu i smjer prema kameri; H: {sjedalo: [x, y, z, yaw]} gdje stoje ostali;
// w: [riječ, tko, kad] zadnja podvala; T: {igrač: 1} tko je svoju već potrošio; r: {sjedalo: sekunde ili -1 prerano}; win: sjedalo; how: time, early ili none; by: čija je podvala uspjela
import * as W from "./world.js";
import { DUEL, clamp, lerp } from "./config.js";
import { BR, EYE, COMMON_N, commonAt, floorAt, hitBox, wetAt, arenas, r1 } from "./sim.js";

const PI = Math.PI, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, sm = (x, a, b) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const WORDS = ["COW!", "WOW!", "MEOW!", "SNOW!", "NOPE!", "NOODLES!", "KNOW?", "NO!", "NEW!", "GROW!"];
// koju riječ ima tko nije u dvoboju: svaki put drugu, svatko svoju
export const wordOf = (D, id) => { let h = Math.floor(D.t0 * 7) | 0; for (const c of String(id)) h = h * 31 + c.charCodeAt(0) | 0; return WORDS[(h >>> 0) % WORDS.length]; };
export const inDuel = (D, id) => id === D.a || id === D.b;

// ---------------- gdje se stoji ----------------
const SUNX = -.66, SUNZ = .75; // odakle dolazi sunce, da lica ne budu u sjeni
const free = (x, z, y) => { const f = floorAt(x, z, y + 1); return Math.abs(f - y) < .3 && !wetAt(x, z) && !hitBox(x, f + .5, z) && !hitBox(x, f + 1.4, z) ? 0 : 1; };
export function site(c, R = Math.random) {
  let best = null, top = 1e9; const g = DUEL.gap / 2; W.nearby(c.x - 24, c.z - 24, c.x + 24, c.z + 24); // gleda se samo okolica, pa sve stane u nekoliko milisekundi
  for (const [u, v] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [5, 4], [-5, 4], [5, -4], [-5, -4], [0, 8], [8, 0], [-8, 0], [0, -8]]) {
    if (top < 1.4) break; const x = c.x + u, z = c.z + v, y = Math.max(0, floorAt(x, z, c.y + 2)); if (Math.abs(y - c.y) > 1.2 || free(x, z, y)) continue;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * 2 * PI, nx = Math.sin(a), nz = Math.cos(a), dx = nz, dz = -nx; /* n prema kameri, d udesno na slici */ let bad = R() * .5 + (u || v ? .4 : 0) + (1 - (nx * SUNX + nz * SUNZ)) * .8;
      for (let s = -g - 1.6; s <= g + 1.61 && bad < top; s += .8) for (const w of [-1, 0, 1]) bad += free(x + dx * s + nx * w, z + dz * s + nz * w, y) * (Math.abs(Math.abs(s) - g) < .9 ? 3 : 1.2);
      for (let w = -4.4; w < -1.5 && bad < top; w += 1.4) for (const s of [-g, 0, g]) bad += free(x + dx * s + nx * w, z + dz * s + nz * w, y) * (s ? .8 : .35);
      if (bad >= top) continue; // ništa ne smije stajati između kamere i njih
      for (const [e, k, m] of [[DUEL.cam + 1.4, 1, 1.75], [DUEL.cam - .2, 1, 1.12], [3.4, .8, 1]]) { const q = { x: x + nx * e, y: y + 1.4, z: z + nz * e }; if (hitBox(q.x, y + .6, q.z) || hitBox(q.x, q.y, q.z)) bad += 4 * k; for (const s of [0, -1, 1, -.5, .5, -m, m]) for (const h of [.5, 1.7]) { const S = s * g, p = { x: x + dx * S, y: y + h, z: z + dz * S }; if (!W.sees(q, p)) bad += (Math.abs(s) > 1 ? 1.5 : 2) * k; if (W.crownBetween(q, p) > .15) bad += .9 * k; } if (bad >= top) break; }
      if (bad >= top) continue; { const q = { x: x - dx * (g + 3.6) + nx * 1.5, y: y + 1.3, z: z - dz * (g + 3.6) + nz * 1.5 }; if (hitBox(q.x, q.y, q.z)) bad += 2; for (const s of [-g, 0, g]) for (const h of [.6, 1.6]) { const p = { x: x + dx * s, y: y + h, z: z + dz * s }; if (!W.sees(q, p)) bad += 1; if (W.crownBetween(q, p) > .15) bad += .6; } } /* mobitel uspravno gleda iza goluba */
      for (const s of [-1, 1]) if (free(x + dx * s * (g + 2.7) + nx * .95, z + dz * s * (g + 2.7) + nz * .95, y)) bad += .5;
      for (const s of [-1, 1]) for (const h of [.6, 1.6]) { const X = x + dx * s * (g + 1.9) + nx * .8, Z = z + dz * s * (g + 1.9) + nz * .8; if (!W.sees({ x: X, y: y + h, z: Z }, { x: x - dx * s * g, y: y + 1, z: z - dz * s * g })) bad += 1.2; }
      if (bad < top) { top = bad; best = [x, y, z, dx, dz, nx, nz]; }
    }
  }
  W.nearby(); return best && { c: best.map(r2), bad: top };
}
// ostali stoje iza, licem prema njima
const crowdAt = (c, i) => { const s = [-1.7, 1.75, -3.1][i % 3], w = [-2.9, -2.8, -2.2][i % 3], x = c[0] + c[3] * s + c[5] * w, z = c[2] + c[4] * s + c[6] * w; return [r2(x), r2(Math.max(0, floorAt(x, z, c[1] + 1))), r2(z), r2(Math.atan2(-(c[0] - x), -(c[2] - z)))]; };

// položaji svih tijela u času S.t, isti na svakom uređaju i u isječku; P su tijela, pid sjedalo goluba
const still = p => Object.assign(p, { vx: 0, vz: 0, launch: null, ride: null, mob: 0, soft: 0, drop: 0, up: 0, stun: 0, rush: 0, aim: 0, q: 0, rel: 0, pitch: 0 });
export const GO = .42, LAND = .3; // koliko lovac leti na goluba, koliko golub leti na njegovu glavu
export function pose(S, P, pid) {
  const D = S.du, [x, y, z, dx, dz] = D.c, g = DUEL.gap / 2, t = S.t, u = t - D.t, yb = Math.atan2(-dx, -dz), yh = Math.atan2(dx, dz), b = P[pid], h = P[D.b], ax = x - dx * g, az = z - dz * g, hx = x + dx * g, hz = z + dz * g;
  for (const id in D.H) { const p = P[id], q = D.H[id]; if (p) Object.assign(still(p), { x: q[0], y: q[1], z: q[2], yaw: q[3], vy: 0, ground: true, fall: 0, fk: 0 }); }
  // lovac padne s neba
  if (h) { Object.assign(still(h), { x: hx, y, z: hz, yaw: yh, vy: 0, ground: true, fall: 0, fk: 0 }); if (D.f === 0 && u < DUEL.drop) { const k = Math.max(0, u - .12) / (DUEL.drop - .12); h.y = y + 9 * (1 - k * k); h.ground = false; h.vy = -9; } }
  if (b) { Object.assign(b, { x: ax, y: y + BR, z: az, yaw: yb, pitch: 0, bank: 0, vx: 0, vy: 0, vz: 0, sp: 0, perched: 1, act: 0, walk: 0, peck: 0, run: 0, flap: 0, lift: 0, turbo: 0, stun: 0, kb: null, kf: null, rol: 0, dive: 0, brake: 0 });
    if (D.f === 0 && u < .34) { const k = u / .34, e = 1 - (1 - k) * (1 - k); b.x = ax - dx * 3.4 * (1 - e); b.z = az - dz * 3.4 * (1 - e); b.y = y + BR + 1.7 * (1 - e); Object.assign(b, { perched: 0, flap: 1, brake: 1, pitch: .2 }); } }
  if (D.f !== 3 || !b || !h) return; const early = D.how === "early", q = u - DUEL.hold;
  if (D.win === D.a) { // golub mu sleti na glavu, a tko je krenuo prerano, prvo tresne na trbuh
    if (early) { const k = clamp(u / GO, 0, 1); h.x = hx - dx * 2.3 * k; h.z = hz - dz * 2.3 * k; Object.assign(h, { fall: 3, fk: 4, ground: k >= 1, y: y + Math.sin(k * PI) * .55 }); }
    const T = early ? .55 : .1, k = clamp((u - T) / LAND, 0, 1); if (k > 0) { const e = k * k * (3 - 2 * k), Y = early ? .62 : HAT; b.x = lerp(ax, h.x, e); b.z = lerp(az, h.z, e); b.y = lerp(y + BR, y + Y + .3, e) + Math.sin(k * PI) * 1.1; b.perched = k < 1 ? 0 : 3; b.flap = k < 1 ? 1 : 0; }
  } else { // lovac se baci na goluba; tko je krenuo prerano, skoči u prazno
    if (early && q < 0) { const k = clamp(u / .4, 0, 1); b.y = y + BR + Math.sin(k * PI) * .9; b.perched = k < 1 ? 0 : 1; b.flap = k < 1 ? 1 : 0; b.bank = Math.sin(k * 9) * .5 * (1 - k); }
    if (q > 0) { const k = clamp(q / GO, 0, 1), l = DUEL.gap - .75; h.x = hx - dx * l * k; h.z = hz - dz * l * k; Object.assign(h, { fall: 2, fk: 4, ground: k >= 1, y: y + Math.sin(k * PI) * .8 }); }
  }
}
export const HAT = 1.86;
// kako tko stoji: 10 spreman za potez, 5 ruke na obrazima (izgubio); 0 nitko posebno
export const standOf = (S, id) => { const D = S?.du; if (!D) return 0; const u = S.t - D.t; if (id === D.b) return D.f === 0 && u < DUEL.drop + .12 ? 0 : D.f === 3 && D.win === D.a && u > .1 + LAND ? 5 : 10; return 0; };

// ---------------- kamera ----------------
// W sa strane, P iza goluba, K iza lovčeva boka, H lice lovca, B lice goluba, T lovac s golubom na glavi; vraća gdje je, kamo gleda i kut
const CUTS = [["K", 1.05], ["H", .9], ["B", .9], ["W", .8], ["h", .8], ["b", .8], ["K", .9], ["B", .7], ["H", .7]];
export function shotAt(D, t, ver) {
  const u = t - D.t; if (D.f === 0) return [ver ? "P" : "W", u, 0]; if (D.f === 2) return [ver ? "P" : "W", u, 1]; if (D.f === 3) return D.win === D.a && u > .1 + LAND + (D.how === "early" ? .5 : .05) ? ["T", u, 2] : [ver ? "P" : "W", u + 1, 1];
  let a = 0; for (let i = 0; ; i++) { const [k, l] = CUTS[i % CUTS.length]; if (u < a + l || i > 40) return [k === "W" && ver ? "P" : k, u - a, 1]; a += l; }
}
export const cam = (S, P, pid, t, asp) => { const ver = asp < 1, [k, u, z] = shotAt(S.du, t, ver); return view(S.du, P[S.du.b], k, u, z, ver, asp); };
export function view(D, h, k, u, z, ver, asp) { // h je lovac; k kadar, u koliko već traje, z faza
  const [x, y, zz, dx, dz, nx, nz] = D.c, g = DUEL.gap / 2, at = (s, w, h) => [x + dx * s + nx * w, y + h, zz + dz * s + nz * w], push = Math.min(u, 3);
  if (k === "P") return { k, e: at(-g - 3.5 + push * .12, 1.5, 1.3), a: at(g * .2, -.12, 1.02), fov: 44 };
  if (k === "K") return { k, e: at(g + 1.15 - push * .06, .62, 1.02), a: at(-g, -.05, .62), fov: ver ? 60 : 44 };
  if (k === "H" || k === "h") { const c = k === "h" ? 1 : 0, l = (c ? 1.05 : 1.5) - push * .1; return { k, e: at(g - l, .3, 1.5), a: at(g, 0, 1.66), fov: (c ? 26 : 36) * (ver ? 1.35 : 1) }; }
  if (k === "B" || k === "b") { const c = k === "b" ? 1 : 0, l = (c ? 1.35 : ver ? 2.15 : 1.9) - push * .1; return { k, e: at(-g + l, .34, .78), a: at(-g, 0, ver ? .86 : .8), fov: (c ? 28 : 38) * (ver ? 1.35 : 1) }; }
  if (k === "T") { const q = h || { x: x + dx * g, y, z: zz + dz * g }, E = D.how === "early", l = E ? 3.3 : ver ? 4.7 : 4.1; return { k, e: [q.x - dx * l * .8 + nx * l * .6, y + (E ? .95 : 1.7), q.z - dz * l * .8 + nz * l * .6], a: [q.x - dx * .15, y + (E ? 1.1 : ver ? 2.4 : 2.62), q.z - dz * .15], fov: ver ? 48 : 46 }; }
  const m = z === 0 ? Math.max(0, 1 - u / 1.2) : 0, l = DUEL.cam + m * 1.4 - (z ? Math.min(u, 4) * .12 : 0); return { k: "W", e: at(0, l, 1.3), a: at(0, 0, .98), fov: clamp(Math.atan(DUEL.half / asp / DUEL.cam) * 360 / PI, 26, 56) };
}

// ---------------- tijek (samo domaćin) ----------------
// smije li biti dvoboja: ne u satu, ne u igrama između rundi, svakome najviše jednom u meču i najviše dvaput u rundi
// na koliko decimala: kad je razlika sitna, tek tisućinke pokažu tko je bio brži
export const dec = (a, b) => a > 0 && b > 0 && Math.abs(a - b) < .015 ? 3 : 2;
export const can = G => { const S = G.S; return !globalThis.__nodu && !S.les && !S.hot && !S.du && !S.end && S.tw !== "div" && !G.duL?.[S.players[G.pid]?.pl] && (G.duR !== S.round || (G.duN || 0) < DUEL.max) && Object.keys(S.players).length > 1; };
const hyp = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
export function start(G, b, id) { // id: tko ga je uhvatio
  const S = G.S, t = S.t, F = S.fin, at = c => site(c, () => G.R()); let s = at({ x: b.x, y: Math.max(0, floorAt(b.x, b.z, 1.5)), z: b.z }); // najradije ondje gdje je uhvaćen, inače na najbližem trgu
  if (!s || s.bad > 1.8) { const C = []; W.QUARTERS.forEach((_, q) => arenas(q).forEach(c => C.push(c))); for (const c of C.sort((p, q) => hyp(p, b) - hyp(q, b)).slice(0, 3)) { const q = at(c); if (q && (!s || q.bad < s.bad - 1)) s = q; if (s && s.bad < 1.8) break; } } if (!s) return false;
  if (G.duR !== S.round) { G.duR = S.round; G.duN = 0; } G.duN = (G.duN || 0) + 1; const n = Object.values(S.players).reduce((m, p) => m + (p.mej || 0), 0), H = {}, o = {}; S.players[id].mej = (S.players[id].mej || 0) + 1;
  G.hunters().filter(i => i !== id).forEach((i, k) => H[i] = crowdAt(s.c, k)); G.gr6 = null; G.bl = []; G.poops.length = 0; G.lp = {}; for (const i in G.br) Object.assign(G.br[i], { dw: null, wu: null, dr: 0 });
  S.lap = null; S.slow = null; S.rol = null; S.safe = 1e9; S.boo = S.sus = null; S.pe = r1(t + 99);
  for (let i = 0; i < COMMON_N; i++) for (const e of [0, 1.5, 3.2, 5, 7]) { if (commonAt(i, t + e, S.away, o) !== 0) continue; const X = o.x - s.c[0], Z = o.z - s.c[2], w = X * s.c[5] + Z * s.c[6]; if (w < -4.6 || w > DUEL.cam + 3 || Math.abs(X * s.c[3] + Z * s.c[4]) > 6) continue; S.away[i] = { a: r1(Math.max(t + DUEL.drop + (i % 5) * .03, t + e - 1.4)), b: r1(t + 26) }; break; } // jato se razbježi kad lovac tresne, a tko tek dolijeće, odmah digne opet
  S.du = { a: G.pid, b: id, f: 0, t: r2(t), t0: r2(t), L: n ? DUEL.in[1] : DUEL.in[0], c: s.c, H, w: null, T: {}, r: {}, win: "", how: "", by: "", n }; G.duB = {}; pose(S, G.P, G.pid); send(G); return true;
}
const send = (G, more) => { const S = G.S; G.emit({ k: "duel", f: S.du.f, du: S.du, x: S.du.c[0], y: S.du.c[1], z: S.du.c[2], ...(S.du.f === 0 ? { away: S.away, pe: S.pe } : {}), ...more }); };
const plan = (G, id) => G.duB[id] ??= { e: 0, r: 0, w: G.R() < DUEL.trick ? .7 + G.R() * 2 : 0 };
// koliko računalu treba: početnicima puno, najjačima malo; ako igrač inače pritišće sporo (mobitel), i ono uspori
const react = (G, id) => { const k = clamp(G.kk(id) / 2.2, 0, 1), o = G.S.players[id === G.S.du.a ? G.S.du.b : G.S.du.a], m = clamp((o?.bot ? .4 : o?.rea || .42) - .4, 0, .3); return Math.max(DUEL.bot[2], lerp(DUEL.bot[0], DUEL.bot[1], k) + m + (G.R() + G.R() - 1) * DUEL.bot[3]); };
export function trick(G, id, w) {
  const S = G.S, D = S.du, t = S.t, pl = id ? S.players[id]?.pl : ""; if (!D || D.f !== 1 || id && inDuel(D, id) || D.T[pl || "ruza"] || t < D.t + .45 || t > D.t + DUEL.top || D.w && t < D.w[2] + .95 || t > G.duX - .12) return false;
  S.du = { ...D, w: [w || wordOf(D, id), pl, r2(t)], T: { ...D.T, [pl || "ruza"]: 1 } }; G.duX = Math.max(G.duX, t + .95 + G.R() * .7); if (id) S.players[id].varka = (S.players[id].varka || 0) + 1;
  for (const i of [D.a, D.b]) if (G.br[i] && G.R() < lerp(DUEL.fall[0], DUEL.fall[1], clamp(G.kk(i) / 2, 0, 1))) plan(G, i).e = t + .3 + G.R() * .25; send(G, { tr: 1 }); return true;
}
export function step(G, b) {
  const S = G.S, t = S.t; let D = S.du; S.safe = 1e9; S.reveal = t + .3; for (const id of [D.a, D.b]) if (!S.players[id]) return over(G); if (D.a !== G.pid) return over(G); const u = t - D.t;
  if (D.f === 0 && u >= D.L) { G.duX = t + lerp(DUEL.wait[0], DUEL.wait[1], G.R()); G.duZ = !Object.keys(D.H).length && G.R() < DUEL.rose ? t + .7 + G.R() * 1.4 : 0; S.du = D = { ...D, f: 1, t: r2(t) }; send(G); }
  else if (D.f === 1) {
    for (const i of [D.a, D.b]) { const q = G.br[i] && plan(G, i); if (q && q.e && t >= q.e) return decide(G, D.a === i ? D.b : D.a, "early", i); }
    for (const i in D.H) if (G.br[i]) { const q = plan(G, i); if (q.w && u > q.w) { if (trick(G, i) || u > q.w + 1.5) q.w = 0; } } if (G.duZ && t > G.duZ) { G.duZ = 0; trick(G, "", WORDS[G.R() * WORDS.length | 0]); } D = S.du;
    if (t >= G.duX) { S.du = D = { ...D, f: 2, t: r2(t), w: null }; for (const i of [D.a, D.b]) if (G.br[i]) plan(G, i).r = react(G, i); send(G); }
  } else if (D.f === 2) {
    const L = {}; for (const i of [D.a, D.b]) { if (G.br[i]) { const q = plan(G, i); q.r ||= u + react(G, i); if (u >= q.r) L[i] = q.r; } else if (D.r[i] !== undefined) L[i] = D.r[i]; } const A = L[D.a], B = L[D.b];
    if (A !== undefined && B !== undefined) return decide(G, r3(B) < r3(A) ? D.b : D.a, "time", "", { [D.a]: A, [D.b]: B });
    const m = A ?? B; if (m !== undefined) { const i = A === undefined ? D.a : D.b, w = G.br[i] ? 0 : S.players[i].pl === "ja" ? .02 : DUEL.lag; if (u > m + w && !(G.br[i] && plan(G, i).r < m)) return decide(G, A === undefined ? D.b : D.a, "time", "", { ...D.r, ...L }); }
    else if (u > DUEL.now) return decide(G, D.a, "none", "");
  } else if (D.f === 3 && u >= (D.win === D.a ? DUEL.res[0] : DUEL.res[1])) return finish(G, b);
  pose(S, G.P, G.pid);
}
function decide(G, win, how, who, r = {}) { // who: tko je krenuo prerano
  const S = G.S, D = S.du, t = S.t, w = how === "early" && D.w && t - D.w[2] < 1.4 ? D.w[1] || "ruza" : ""; const R = {}; for (const i of [D.a, D.b]) { const v = r[i] ?? D.r[i]; if (v !== undefined) R[i] = r3(v); else if (how === "time" && G.br[i]) R[i] = r3(Math.max(plan(G, i).r || 0, (r[win] || 0) + .03)); } if (who) R[who] = -1;
  if (w && w !== "ruza") { const k = G.seat(w); if (k) S.players[k].navuk = (S.players[k].navuk || 0) + 1; } S.players[win].dvo = (S.players[win].dvo || 0) + 1; if (R[win] > 0) S.players[win].brz = Math.min(S.players[win].brz || 9, R[win]);
  for (const i of [D.a, D.b]) if (!S.players[i].bot && R[i] > .1) S.players[i].rea = r2(lerp(S.players[i].rea || R[i], R[i], .5)); S.du = { ...D, f: 3, t: r2(t), win, how, by: w, r: R }; S.slow = { k: .35, u: r1(t + .12) }; send(G, { slow: S.slow }); pose(S, G.P, G.pid);
}
// javljanje igrača: r su sekunde od trena kad je NOW! vidio na svom ekranu, -1 prerano; w je kriva riječ
export function act(G, id, a) {
  const S = G.S, D = S.du; if (!D) return; if (D.f === 3 && D.how === "time" && inDuel(D, id) && D.r[id] === undefined && a.r > 0) { S.du = { ...D, r: { ...D.r, [id]: r3(clamp(a.r, D.r[D.win] + .001, 9)) } }; return send(G, { sl: 1 }); } if (a.w !== undefined) return void trick(G, id); if (!inDuel(D, id) || D.f !== 1 && D.f !== 2 || D.r[id] !== undefined) return;
  if (a.r < 0) return decide(G, id === D.a ? D.b : D.a, "early", id); if (D.f !== 2 || !Number.isFinite(a.r)) return; S.du = { ...D, r: { ...D.r, [id]: clamp(a.r - (a.m ? DUEL.mic : 0), .08, DUEL.now) } };
}
// sat potjere stoji dok traje dvoboj
const shift = G => { const S = G.S, F = S.fin, d = S.t - S.du.t0; if (!F) return; F.u = r1(F.u + d); F.t = r1(F.t + d); if (F.rt) F.rt = r1(F.rt + d); if (F.mv) F.mv = { ...F.mv, t: r1(F.mv.t + d) }; S.pe = F.u; };
function over(G) { const S = G.S; shift(G); S.du = null; S.safe = r1(S.t + 1); G.emit({ k: "duel", f: 9, du: null, sf: S.safe, F: S.fin, pe: S.pe }); } // netko je otišao iz sobe
function finish(G, b) {
  const S = G.S, D = S.du, A = S.players[D.a], B = S.players[D.b]; S.slow = null; shift(G); (G.duL ??= {})[A.pl] = 1; /* svatko u meču ima jednu takvu priliku */ S.du = null; S.safe = 0;
  if (D.win === D.a) { A.spas = (A.spas || 0) + 1; return G.escape6(b, D.b); }
  // lovac ga je zadržao: tijelo prelazi, a tko ga je izgubio dobije pero, pa mu za osvetu treba samo jedan pogodak
  G.duF = { how: D.how, by: D.by, r: [D.r[D.a] ?? null, D.r[D.b] ?? null] }; (G.gp ??= {})[B.pl] = 0; b.perched = 0; B.hits = Math.max(0, B.hits - 1); /* isti ulov ne broji se dvaput */ if (!G.steal(D.b, "skok", 1)) over(G); G.duF = null;
}
