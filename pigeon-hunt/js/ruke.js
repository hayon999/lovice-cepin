// „Bare hands” (ruke): cijelu rundu nema pušaka. U traženju se lovac baci na goluba kojeg gleda, a u letu ga hvata samo skokom. Sve se gleda izvana.
import { RUKE, LEAP, clamp, wrap } from "./config.js";
import { COMMON_N, BR, commonAt } from "./sim.js";
const O = {};
// golub kojeg lovac id gleda i do kojeg može skočiti: { i } iz jata ili { me: 1 } skriveni igrač. Oba se mjere jednako, pa krug oko nogu ništa ne oda
export function aim7(S, p, b, yaw, id) {
  let top = 1e9, q = null; const test = (x, y, z, o) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < .8 || d > RUKE.see || Math.abs(y - p.y) > 2.5) return; const a = Math.abs(wrap(Math.atan2(-dx, -dz) - yaw)); if (a > RUKE.cone + .35 / d) return; const v = d * .3 + a * 7; if (v < top) { top = v; q = { ...o, x, y, z, d }; } };
  if (S.hat ? S.hat.id !== id : b.perched === 1) test(b.x, b.y - BR, b.z, { me: 1 });
  for (let k = 0; k < COMMON_N; k++) if (commonAt(k, S.t, S.away, O) === 0) test(O.x, O.y, O.z, { i: k });
  return q;
}
// niski skok koji rukama padne točno na to mjesto
export function flop(p, q) {
  const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || .01, T = clamp((d - RUKE.f) / RUKE.v, RUKE.T[0], RUKE.T[1]);
  return { yaw: Math.atan2(-dx, -dz), T, vy: 11 * T + clamp(q.y - p.y, -1, 1.2) / T * .9, v: Math.max(.6, (d - RUKE.f) / T), s: RUKE.slide, ok: 1 };
}
// tko je pod rukama kad lovac padne
export function under(S, p, b, id) {
  const l = Math.hypot(p.vx, p.vz) || 1, x = p.x + p.vx / l * RUKE.f, z = p.z + p.vz / l * RUKE.f, hat = S.hat && S.hat.id !== id; let top = RUKE.r, q = null;
  if (hat || !S.hat && b.perched === 1) { const d = Math.hypot(b.x - x, b.z - z); if (d < top && (hat ? p.y + LEAP.y + .9 > b.y : Math.abs(b.y - BR - p.y) < 1.3)) { top = d; q = { me: 1 }; } }
  for (let k = 0; k < COMMON_N; k++) if (commonAt(k, S.t, S.away, O) === 0 && Math.abs(O.y - p.y) < 1.3) { const d = Math.hypot(O.x - x, O.z - z); if (d < top) { top = d; q = { i: k }; } }
  return q;
}
