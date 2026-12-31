// Uvrijeđeni golub: tko pogodi krivog, tome taj golub dotrči u lice, ošamari ga i do kraja meča gega za njim s povezom na glavi.
// Domaćin javi samo „samar”; kolonu svatko vodi sam, za lovcima koje ionako crta.
import { clamp, lerp, damp, wrap } from "./config.js";
import { floorAt } from "./sim.js";

export const OFF_N = 12; const MAX = 4, GAP = .85, STEP = .25;
let L = []; const TR = new Map(); // L: golubovi, TR: trag svakog igrača [x, z], najnoviji prvi
export function offReset() { L = []; TR.clear(); }
export const offCount = pl => L.filter(q => q.pl === pl).length;
// golub s mjesta x, y, z kreće prema licu igrača pl i stigne za T sekundi
export function offend(pl, x, y, z, t, T) {
  const own = L.filter(q => q.pl === pl); if (own.length >= MAX) L.splice(L.indexOf(own[0]), 1); const used = new Set(L.map(q => q.n)); let n = 0; while (used.has(n)) n++; if (n >= OFF_N) n = L.shift().n;
  L.push({ pl, n, x, y, z, x0: x, y0: y, z0: z, yaw: 0, t, T, s: 0, sp: 0, hop: 0, v: 1 });
}
// pratitelji ne staju pred pušku: tko bi bio ispred mene, otrči mi iza leđa (kut od leđa, udaljenost)
const REAR = [[.38, 1.3], [-.38, 1.35], [.98, 1.55], [-.98, 1.6]];
const back = (P, d) => { for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d <= l) return [lerp(P[i - 1][0], P[i][0], d / (l || 1)), lerp(P[i - 1][1], P[i][1], d / (l || 1))]; d -= l; } return P[P.length - 1]; };
// seat(pl): { x, y, z, yaw } lovca, null dok je golub ili u rundi bez kolone, undefined dok ga jato nosi; slap(pl, golub): šamar je pao
export function offStep(dt, t, seat, slap) {
  if (!L.length) return; const H = new Map(), K = new Map();
  for (const { pl } of L) { if (H.has(pl)) continue; const h = seat(pl); H.set(pl, h); if (!h) continue; let P = TR.get(pl); if (!P) TR.set(pl, P = [[h.x, h.z], [h.x + Math.sin(h.yaw) * 6, h.z + Math.cos(h.yaw) * 6]]); const d = Math.hypot(P[0][0] - h.x, P[0][1] - h.z); if (d > 12) TR.set(pl, [[h.x, h.z], [h.x + Math.sin(h.yaw) * 6, h.z + Math.cos(h.yaw) * 6]]); else if (d > STEP) { P.unshift([h.x, h.z]); if (P.length > 44) P.pop(); } }
  for (const q of L) {
    const h = H.get(q.pl); if (h === null) { q.v = 0; if (q.s !== 1) q.s = 1; continue; } if (!h) { q.sp = 0; q.hop = 0; continue; }
    if (q.s === 0) { // trči pa skoči u visinu lica
      const u = clamp((t - q.t) / q.T, 0, 1), a = Math.atan2(q.x0 - h.x, q.z0 - h.z), X = h.x + Math.sin(a) * .98, Z = h.z + Math.cos(a) * .98, e = u * u * (1.6 - .6 * u), k = clamp((u - .62) / .38, 0, 1); q.x = lerp(q.x0, X, e); q.z = lerp(q.z0, Z, e); q.y = Math.max(floorAt(q.x, q.z, q.y + .5), lerp(q.y0, h.y, u)) + Math.sin(k * 1.571) * .74; q.yaw = Math.atan2(-(h.x - q.x), -(h.z - q.z)); q.sp = 9; q.hop = k > 0 ? 1 : 0;
      if (u >= 1) { slap(q.pl, q); q.s = 2; q.vy = 2.6; q.vx = Math.sin(a) * 2.2; q.vz = Math.cos(a) * 2.2; } continue;
    }
    if (q.s === 2) { q.vy -= 16 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt; q.sp = 4; q.hop = 1; const f = floorAt(q.x, q.z, q.y + .3); if (q.y <= f) { q.y = f; q.s = 1; q.hop = 0; } continue; }
    const k = K.get(q.pl) || 0; K.set(q.pl, k + 1); const [X, Z] = back(TR.get(q.pl), 1.15 + GAP * k); { const ax = X - h.x, az = Z - h.z, ar = Math.hypot(ax, az) || 1, bx = q.x - h.x, bz = q.z - h.z, br = Math.hypot(bx, bz), sy = Math.sin(h.yaw), cy = Math.cos(h.yaw), [ro, rr] = REAR[k % 4]; // koliko je mjesto na tragu ispred mene
      if (q.v && ar < 5 && br < 6 && (ax * sy + az * cy) / ar < .45) { const a0 = Math.atan2(bx, bz), w = wrap(h.yaw + ro - a0), a = a0 + clamp(w * damp(9, dt), -9 * dt, 9 * dt), r = lerp(br, rr, damp(6, dt)), nx = h.x + Math.sin(a) * r, nz = h.z + Math.cos(a) * r, m = Math.hypot(nx - q.x, nz - q.z); q.sp = lerp(q.sp, m / Math.max(dt, .001), damp(12, dt)); if (m > .004) q.yaw = wrap(q.yaw + wrap((q.sp > .7 ? Math.atan2(-(nx - q.x), -(nz - q.z)) : Math.atan2(-(h.x - q.x), -(h.z - q.z))) - q.yaw) * damp(11, dt)); q.x = nx; q.z = nz; q.hop = q.sp > 6 ? 1 : 0; q.y = lerp(q.y, floorAt(q.x, q.z, q.y + .7), damp(16, dt)); continue; } }
    let x = X - q.x, z = Z - q.z, d = Math.hypot(x, z); if (!q.v || d > 13) { q.x = X; q.z = Z; q.y = floorAt(X, Z, h.y + 1); q.v = 1; d = 0; q.yaw = h.yaw; }
    q.sp = lerp(q.sp, d < .14 ? 0 : clamp(d * 4.5, .9, 11.5), damp(9, dt)); if (d > .05) { const m = Math.min(d, q.sp * dt); q.x += x / d * m; q.z += z / d * m; } q.yaw = wrap(q.yaw + wrap((q.sp > .5 && d > .14 ? Math.atan2(-x, -z) : Math.atan2(-(h.x - q.x), -(h.z - q.z))) - q.yaw) * damp(11, dt)); q.hop = q.sp > 6 ? 1 : 0; q.y = lerp(q.y, floorAt(q.x, q.z, q.y + .7), damp(16, dt)) + 0;
  }
}
// za crtanje i za snimku isječka: [mjesto, x, y, z, yaw, hod, trk]
export const offSnap = t => L.filter(q => q.v).map(q => [q.n, q.x, q.y + (q.s === 1 && q.sp > 6 ? Math.abs(Math.sin(t * 13 + q.n * 1.7)) * .16 : 0), q.z, q.yaw, q.sp > .4 ? 1 : 0, q.sp > 3 ? 1 : 0]);
export const offMix = (A, B, k) => !B ? A : A.map(q => { const r = B.find(w => w[0] === q[0]); return !r || Math.hypot(r[1] - q[1], r[3] - q[3]) > 4 ? q : [q[0], lerp(q[1], r[1], k), lerp(q[2], r[2], k), lerp(q[3], r[3], k), q[4] + wrap(r[4] - q[4]) * k, q[5], q[6]]; });
