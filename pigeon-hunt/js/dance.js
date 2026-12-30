// Ples u „Disco” rundi: gdje je koji plesač i kako stoji. Sve ovisi samo o S.dk i o vremenu, pa domaćin, gosti i isječak vide točno isto.
// S.dk: q, ar trg; x, y, z, a sredina podija i kamo svi gledaju; n, m stupci i redovi; ts kad su krenuli u redove; t0 prvi otkucaj; u kraj pjesme;
// C: { golub iz jata: mjesto }, c mjesto skrivenog igrača, p [x, y, z, yaw] odakle je krenuo;
// K: { korak: 2 točno, 1 malo krivo, 0 spotaknuo se }, ms: trenuci spoticanja, wb: trenuci kad se zanio jer je korak bio malo kriv, ok koliko je koraka pogodio, r koliko je okreta zaradio.
import { DISKO as D, FACE, clamp, lerp, wrap } from "./config.js";
const sm = k => k * k * (3 - 2 * k);
// koraci: [otkucaj, pokret, kamo se red pomakne]. h poskok u stranu, j skok uvis, s okret, p krilo uvis
// četvrti broj 1: skok koji se pleše samo ako ga neki lovac zatraži pljeskom (S.dk.cp: { korak: tko })
export const ST = [[0, "h", 1], [1, "j", 1, 1], [2, "p", 1], [3, "j", 1, 1], [4, "h", 0], [5, "j", 0, 1], [6, "p", 0], [7, "j", 0, 1], [8, "h", -1], [9, "j", -1, 1], [10, "h", 0], [11, "j", 0], [12, "h", 1], [13, "j", 1, 1], [14, "h", 0], [15, "s", 0], [16, "h", 1], [17, "h", 0], [18, "h", -1], [19, "h", 0], [20, "s", 0], [21, "j", 0], [22, "s", 0], [23, "p", 0]], DUR = 25 * D.bt;
export const tOf = (k, i) => k.t0 + ST[i][0] * D.bt, onS = (k, i) => !ST[i][3] || !!k.cp?.[i];
// na koji bi se korak skočilo da netko sad pljesne; -1: jato je već zauzeto
export function freeAt(k, t) { const Q = D.cp; for (let i = 0; i < ST.length; i++) { if (!ST[i][3] || k.cp?.[i]) continue; const l = tOf(k, i) - t; if (l < Q.lead) continue; if (l > Q.far) return -1; if (!Object.keys(k.cp || {}).some(j => Math.abs(ST[j][0] - ST[i][0]) < Q.gap)) return i; } return -1; }
// otkucaj po kojem lovci cupkaju dok jato pleše; -1: nema glazbe
export const groove = S => S.dk && S.ph === "hide" && !S.end && S.t > S.dk.t0 - 1 && S.t < S.dk.u ? (S.t - S.dk.t0) / D.bt : -1;
// zajednički pomak cijelog jata u trenutku t (računa se jednom, a vrijedi za sve)
const M = { t: NaN, k: NaN, c: 0 }, C0 = {};
export function beatAt(k, t) {
  if (M.t === t && M.k === k.t0 && M.c === k.cp) return M; const b = (t - k.t0) / D.bt; let i = -1; for (let j = 0; j < ST.length && ST[j][0] <= b + 1e-6; j++) if (onS(k, j)) i = j; const s = ST[i], a = i > 0 ? ST[i - 1][2] : 0, u = s ? t - tOf(k, i) : 9, e = s ? sm(clamp(u / D.ht, 0, 1)) : 1;
  M.t = t; M.k = k.t0; M.c = k.cp; M.i = i; M.u = u; M.m = s ? s[1] : ""; M.off = s ? lerp(a, s[2], e) * D.side : 0; M.dir = s ? Math.sign(s[2] - a) : 0; M.y = s && u < D.ht ? Math.sin(u / D.ht * Math.PI) * D.up[s[1]] : 0; M.bp = (b % 1 + 1) % 1; return M;
}
export function cellAt(k, j, off, o) { const u = (j % k.n - (k.n - 1) / 2) * D.sp + off, v = ((j / k.n | 0) - (k.m - 1) / 2) * D.sp, c = Math.cos(k.a), s = Math.sin(k.a); o.x = k.x + u * c - v * s; o.z = k.z - u * s - v * c; return o; }
// o ulazi s mjestom na kojem bi golub inače stajao: odande dotrči u svoj red i pleše. Vraća 0 još stoji, 1 trči, 2 pleše
export function danceAt(k, j, i, t, o) {
  const r = clamp((t - k.ts - .12 - (i * .37) % .4) / D.run, 0, 1); if (r <= 0) return 0; const q = beatAt(k, t); cellAt(k, j, q.off, C0); o.hop = o.peck = o.coo = 0; o.pz = o.pk = 0;
  if (r < 1) { const x = C0.x - o.x, z = C0.z - o.z, y = Math.hypot(x, z) > .15 ? Math.atan2(-x, -z) : k.a; o.x += x * r; o.z += z * r; o.y = lerp(o.y, k.y, Math.min(1, r * 1.6)); o.walk = o.run = 1; o.yaw = r > .8 ? y + wrap(k.a - y) * (r - .8) / .2 : y; return 1; }
  o.x = C0.x; o.z = C0.z; o.y = k.y + q.y; o.yaw = k.a; o.walk = o.run = 0; o.pz = 6; o.pk = q.u; o.dm = q.m; o.dd = q.dir; o.bp = q.bp; o.dl = q.i === ST.length - 1 ? 1 : 0; return 2;
}
// koliko već traje spoticanje skrivenog igrača; -1: stoji na nogama
export const tripAt = (k, t) => { for (let i = k.ms.length - 1; i >= 0; i--) if (t >= k.ms[i]) return t - k.ms[i] < D.tr ? t - k.ms[i] : -1; return -1; };
// malo krivi korak: golub se na tren zanese. Sitan trag za onoga tko dobro gleda
export const wobAt = (k, t) => { const L = k.wb || []; for (let i = L.length - 1; i >= 0; i--) if (t >= L[i]) return t - L[i] < D.wob ? t - L[i] : -1; return -1; };
// skriveni igrač pleše kao i ostali, osim dok se spotiče
export function meAt(k, t, o) {
  o.x = k.p[0]; o.y = k.p[1]; o.z = k.p[2]; o.yaw = k.p[3]; o.walk = 0; const f = danceAt(k, k.c, 5, t, o), a = f === 2 ? tripAt(k, t) : -1; o.tr = a; o.wb = 0; if (a < 0) { const w = f === 2 ? wobAt(k, t) : -1; o.wb = w < 0 ? 0 : D.wob - w; return f; }
  const m = t - a, q0 = beatAt(k, m), off = q0.off, y0 = q0.y, q = beatAt(k, t); cellAt(k, k.c, lerp(off, q.off, sm(clamp((a - D.tr * .66) / (D.tr * .3), 0, 1))), C0); o.x = C0.x; o.z = C0.z; o.y = k.y + y0 * Math.max(0, 1 - a / .16); o.pz = 7; o.pk = a; return f;
}
// ljudska glava iskoči čim se spotakne: koliko će je se još vidjeti
export const slipAt = (S, t = S.t) => { const k = S.dk; if (!k || S.ph !== "hide") return 0; const a = tripAt(k, t); return a < 0 ? 0 : Math.max(0, FACE.s - a); };
export const dancing = S => !!S.dk && S.ph === "hide" && !S.end;
// idući korak koji skriveni igrač mora pogoditi (-1: nema ga više); koraci dok leži se preskaču
export function nextStep(k, t, done = k.K) { for (let i = 0; i < ST.length; i++) { const T = tOf(k, i); if (onS(k, i) && done[i] === undefined && T + D.w >= t && !k.ms.some(m => T > m - .05 && T < m + D.tr - .12)) return i; } return -1; }
export function body(S, p, t = S.t) { const o = B0; meAt(S.dk, t, o); Object.assign(p, { x: o.x, y: o.y + D.br, z: o.z, yaw: o.yaw, perched: 1, act: 1, walk: o.walk ? 1 : 0, peck: 0, flap: 0, lift: 0, pitch: 0, bank: 0, sp: 0, vx: 0, vy: 0, vz: 0 }); return o; }
const B0 = {};
// poza na podiju (stance.js): s.pz 6 pleše, 7 spotiče se; s.k vrijeme od zadnjeg koraka ili od spoticanja
export function pose(s, o) {
  const u = s.k; if (s.pz === 7) {
    const f = clamp(u / .15, 0, 1), up = clamp((u - D.tr * .72) / (D.tr * .28), 0, 1), h = f * (1 - sm(up)), w = Math.exp(-Math.max(0, u - .15) * 5) * Math.cos((u - .15) * 24), kick = Math.sin(u * 27) * .42;
    o.tilt = h * (.16 + .3 * w); o.roll = h * (.34 * w + Math.sin(u * 21) * .07); o.yaw = h * .5; o.y = -.07 * h; o.hp = -.2 * h; o.l1 = h * (1.25 + kick); o.l2 = h * (1.25 - kick); o.bs = 1 + .06 * h; return o;
  }
  const c = Math.cos(s.bp * 6.2832), k = clamp(u / D.ht, 0, 1), e = Math.sin(k * Math.PI); o.y = .006 * (1 - c); o.tilt = -.05 + .06 * c; o.hp = .2 * c; o.hz = .024 * c; o.nk = .02; o.bs = 1.05; o.l1 = o.l2 = -o.tilt;
  if (s.dm === "h") { o.roll = -(s.dd || 1) * .42 * e; o.l1 += .7 * e; o.l2 -= .7 * e; }
  else if (s.dm === "j") { o.tilt -= .5 * e; o.hp -= .3 * e; o.l1 += .9 * e; o.l2 += .9 * e; }
  else if (s.dm === "s") o.yaw = 6.2832 * sm(clamp(u / D.spin, 0, 1));
  else if (s.dm === "p") { const h = sm(clamp(u / .13, 0, 1)) * (s.dl ? 1 : 1 - sm(clamp((u - D.hold) / .16, 0, 1))); o.roll = .44 * h; o.sun = 1.12 * h; o.hy = -.45 * h; o.hp = lerp(o.hp, -.3, h); o.y -= .03 * h; o.s1 = o.s2 = 1 - .35 * h; o.l1 += .1 * h; }
  if (s.wb > 0) { const a = D.wob - s.wb, h = Math.sin(clamp(a / .1, 0, 1) * 1.571) * Math.exp(-a * 4.2); o.roll += .34 * h * Math.sin(a * 25); o.tilt += .16 * h * Math.cos(a * 19); o.hy += .3 * h * Math.sin(a * 22); }
  return o;
}
