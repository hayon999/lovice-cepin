// „Disco” (disko): cijelo jato pleše u redovima, svi u istom taktu. Skriveni igrač mora pritisnuti Space na svaki korak; tko ne pogodi trenutak, spotakne se i na čas mu iskoči ljudska glava.
// Svako spoticanje suzi krug sumnjivih, a svakih nekoliko točnih koraka donese okret za bijeg. Kad pjesma završi, jato odleti i potjera počinje kao i inače.
import { DISKO as D, RND, clamp, lerp, wrap } from "./config.js";
import * as W from "./world.js";
import { place } from "./eggs.js";
import { ST, DUR, tOf, onS, freeAt, cellAt, meAt, tripAt, nextStep } from "./dance.js";
import { COMMON_N, EYE, commonAt, floorAt, hitBox, wetAt, setQ, r1 } from "./sim.js";
const O = {}, r2 = v => Math.round(v * 100) / 100, hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function start(G, c) {
  const S = G.S, t = S.t, b = G.bird(), A = place(c, () => G.R()), H = G.hunters(), L = H.some(i => !S.players[i].bot) ? H.filter(i => !S.players[i].bot) : H; let hx = 0, hz = 0; for (const i of L) { hx += (G.P[i].x - A.x) / L.length; hz += (G.P[i].z - A.z) / L.length; }
  const k = { q: S.q, ar: S.ar, x: r2(A.x), y: r2(A.y + D.fl), z: r2(A.z), a: r2(Math.hypot(hx, hz) > 1 ? Math.atan2(-hx, -hz) : G.R() * 6.283), n: D.n, m: D.m, ts: r2(t), t0: r2(t + D.in), C: {}, c: 0, p: [r2(b.x), r2(b.y - D.br), r2(b.z), r2(b.yaw)], K: {}, ms: [], wb: [], ok: 0, r: S.eat || 0 }; k.u = r2(k.t0 + DUR);
  let E = []; for (let j = 0; j < k.n * k.m; j++) { cellAt(k, j, 0, O); if (Math.abs(floorAt(O.x, O.z, A.y + 1.2) - A.y) > .2 || wetAt(O.x, O.z) || hitBox(O.x, A.y + .06, O.z, 1.2)) continue; E.push({ j, x: O.x, z: O.z, d: hyp(O, A) }); }
  // skriveni igrač dobije mjesto blizu onoga na kojem stoji, po mogućnosti ne na rubu
  const N = [...E].sort((x, y) => hyp(x, b) + (x.d > D.sp * 2.9 ? 3 : 0) - hyp(y, b) - (y.d > D.sp * 2.9 ? 3 : 0)), me = N[Math.min(N.length - 1, 1 + G.R() * 6 | 0)]; k.c = me.j; E = E.filter(e => e !== me).sort((x, y) => x.d - y.d);
  const F = []; for (let i = 0; i < COMMON_N; i++) if (commonAt(i, t, S.away, O) === 0) F.push({ i, x: O.x, z: O.z }); E = E.slice(0, F.length); for (const e of E.reverse()) { let m = 1e9, q = -1; F.forEach((f, n) => { const d = hyp(f, e); if (d < m) { m = d; q = n; } }); if (q < 0) break; k.C[F[q].i] = e.j; F.splice(q, 1); }
  for (const f of F) S.away[f.i] = { a: r1(t + G.R() * .6), b: t + 200, k: 1 }; // tko ne stane na podij, odleti
  Object.assign(S, { dk: k, cr: [], sus: null, red: null, fan: [], boo: null, eat: 0, hg: 1e9, pe: r1(k.u) }); setQ(S);
  G.nom = null; for (const i of H) if (G.br[i]) Object.assign(G.br[i], { tg: null, wu: null, lk: null, dkn: 0, coo: G.coo || 0 }); /* što su računala vidjela prije plesa, više ne vrijedi */
  G.dp = null; if (G.br[G.pid]) { const p = lerp(D.miss[0], D.miss[1], Math.min(1, G.kk(G.pid))), Q = ST.map((_, i) => i).filter(i => !ST[i][3]), f = 2 + G.R() * 4 | 0, s = Math.min(Q.length - 2, f + 3 + G.R() * 5 | 0); G.dp = { [Q[f]]: 1, [Q[s]]: 1 }; for (let i = f + 1; i < Q.length; i++) if (G.R() < p) G.dp[Q[i]] = 1; }
  { const m = H.some(i => !S.players[i].bot), B = H.filter(i => G.br[i]).sort(() => G.R() - .5).slice(0, m ? 1 : 2); G.cpT = {}; G.cpN = {}; B.forEach((i, j) => { G.cpN[i] = k.t0 + D.bt * (m ? 5 + G.R() * 4 : (j ? 6.4 : .2) + G.R() * 3); }); } // kad će pljesnuti računala; čovjeku ostave više mjesta
  // na kojim će se koracima računalni golub spotaknuti
  return { dk: k, away: S.away, pe: S.pe, hg: S.hg };
}
export function tick(G) {
  const S = G.S, t = S.t; if (t >= S.dk.u) return G.chase("song"); for (const i in G.cpN) if (t > G.cpN[i]) { delete G.cpN[i]; if (G.br[i]) clap(G, i); } const k = S.dk, bot = !!G.dp;
  for (let i = 0; i < ST.length; i++) { const T = tOf(k, i); if (T > t) break; if (!onS(k, i) || k.K[i] !== undefined || k.ms.some(m => T > m - .05 && T < m + D.tr - .12)) continue; if (bot ? !G.dp[i] : false) { step(G, i, G.R() < lerp(D.sl[0], D.sl[1], Math.min(1, G.kk(G.pid))) ? 1 : 2); return; } if (t > T + D.w + (bot ? 0 : .8)) { step(G, i, 0, 0); return; } }
}
// javio je igračev ekran: na kojem koraku i koliko točno
export function press(G, id, a) { const S = G.S, k = S.dk, n = a.n | 0; if (!k || id !== G.pid || S.ph !== "hide" || !ST[n] || !onS(k, n) || k.K[n] !== undefined || Math.abs(S.t - tOf(k, n)) > 1.6 || tripAt(k, S.t) >= 0 && !a.q) return; step(G, n, clamp(a.q | 0, 0, 2), a.e ? 1 : 0); }
function step(G, n, q, e) {
  const S = G.S, t = S.t, k = { ...S.dk, K: { ...S.dk.K, [n]: q } }, P = S.players[G.pid]; let up = 0; meAt(k, t, O); const at = { x: r2(O.x), y: r2(O.y), z: r2(O.z) };
  if (q === 1) k.wb = [...k.wb, r2(t)].slice(-3); if (q) { k.ok++; P.korak = (P.korak || 0) + 1; if (k.ok % D.roll === 0 && k.r < RND.need) { k.r++; up = 1; } } else { k.ms = [...k.ms, r2(t)]; P.spot = (P.spot || 0) + 1; }
  S.dk = k; if (!q) narrow(G, at); G.emit({ k: "ples", id: G.pid, n, q, e, up, ks: k.K, ms: k.ms, wb: k.wb, ok: k.ok, r: k.r, sus: q ? undefined : S.sus, ...at });
}
// lovac pljesne: jato skoči na prvi slobodan otkucaj. Ako slobodnog nema, čuje se samo pljesak
export function clap(G, id) {
  const S = G.S, k = S.dk, t = S.t, p = G.P[id], P = S.players[id], Q = D.cp; if (!k || S.ph !== "hide" || id === G.pid || !p || p.fall > 0 || p.launch || t < (G.cpT?.[id] || 0)) return; const n = freeAt(k, t); (G.cpT ??= {})[id] = t + (n < 0 ? .5 : Q.cd - .15);
  if (n >= 0) { S.dk = { ...k, cp: { ...k.cp, [n]: P.pl } }; P.pljes = (P.pljes || 0) + 1; if (G.dp && G.R() < lerp(Q.miss[0], Q.miss[1], Math.min(1, G.kk(G.pid)))) G.dp[n] = 1; } G.emit({ k: "pljes", id, n, cp: S.dk.cp || {}, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
}
// spoticanje suzi krug: upitnici ostanu nad onima koji plešu oko njega, ali on nije uvijek u sredini
function narrow(G, at) {
  const S = G.S, t = S.t, o = S.sus?.L, R = () => (G.R() - .5) * 2.2 * D.sp, e = { x: at.x + R(), z: at.z + R() }, n = o ? Math.max(2, Math.ceil((o.length + 1) * D.sus[1])) : D.sus[0], L = []; for (let i = 0; i < COMMON_N; i++) if ((!o || o.includes(i)) && commonAt(i, t, S.away, O) === 0) L.push([hyp(O, e), i]);
  S.sus = { t: r1(t), u: r1(S.dk.u + 9), L: L.sort((x, y) => x[0] - y[0]).slice(0, n - 1).map(q => q[1]) };
}
// računalni lovac: stoji uz podij, a spoticanje primijeti samo ako gleda onamo
export function eye(G, id, p, B) {
  const S = G.S, k = S.dk, t = S.t, n = k.ms.length; if ((B.dkn ?? n) >= n) { B.dkn = n; return; } B.dkn = n; const b = G.bird(), v = Math.abs(wrap(Math.atan2(-(b.x - p.x), -(b.z - p.z)) - p.yaw)) < D.fov && W.sees({ x: p.x, y: p.y + EYE, z: p.z }, b);
  const w = D.see[n > 1 ? 1 : 0]; if (!B.tg?.me && Math.random() < (v ? lerp(w[0], w[1], Math.min(1, G.kk(id))) : D.blind)) { B.tg = { me: 1, t0: t + D.wait + B.rt + Math.random() * .8, u: t + 4.8, ok: .8 }; B.wu = B.lk = null; }
}
export function spot(G, p) { const k = G.S.dk, a = Math.atan2(p.x - k.x, p.z - k.z), R = Math.random; for (let i = 0; i < 14; i++) { const q = a + (R() - .5) * (1.1 + i * .25), d = k.n * D.sp * .5 + 1.1 + R() * 2.2, x = k.x + Math.sin(q) * d, z = k.z + Math.cos(q) * d; if (!hitBox(x, k.y + .3, z) && Math.abs(floorAt(x, z, k.y + 1) - k.y) < .5) return { x, z }; } return { x: p.x, z: p.z }; }
