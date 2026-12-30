// Držanje goluba na tlu.
import { clamp, lerp } from "./config.js";
import { pose } from "./dance.js";
const peckTilt = (k, t) => k < .02 ? 0 : k * (.45 + .33 * Math.sin(t * 11));
// Držanje na tlu: ista računica za igrača i za jato, da se po pokretu ne vidi tko je tko.
// s: {walk, pk kljucanje 0..1, coo, pz poza (1 spava, 2 sunča se, 3 pleše), k 0..1}
export const PZ = { 2: 1, 3: 2, 5: 3 }, PZ_IN = .5;
const Q0 = {}; export const sm = k => k * k * (3 - 2 * k), hsh = n => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
export function stance(s, t, o = Q0) {
  const w = s.walk ? 1 : 0, tilt = peckTilt(s.pk, t); o.y = Math.max(0, Math.sin(t * (w ? 13 : 2.4))) * (w ? .025 : .008); o.tilt = tilt; o.roll = o.yaw = o.hy = o.hp = o.hz = o.nk = o.sun = 0; o.bs = s.coo ? 1.1 : 1; o.l1 = (w ? Math.sin(t * 13) * .55 : 0) - tilt; o.l2 = (w ? -Math.sin(t * 13) * .55 : 0) - tilt; o.s1 = o.s2 = 1; if (s.pz > 5) return pose(s, o);
  if (w) { const u = (t * 13 / Math.PI % 1 + 1) % 1; o.hz = .03 * (u < .3 ? sm(u / .3) * 2 - 1 : 1 - (u - .3) / .7 * 2); } // glava stoji pa se trzne naprijed
  else if (s.pk < .1) { const a = t * .9, n = Math.floor(a), l = m => (hsh(m) - .5) * 1.5; o.hy = lerp(l(n - 1), l(n), sm(clamp((a - n) * 7, 0, 1))); } // kratki pogledi lijevo i desno
  const e = s.pz ? sm(clamp(s.k, 0, 1)) : 0; if (!e) return o; const mix = (k, v) => o[k] = lerp(o[k], v, e);
  if (s.pz === 1) { mix("bs", 1.17 + Math.sin(t * 1.7) * .022); mix("y", -.022); mix("hy", 2.75); mix("hp", .2); mix("hz", -.012); mix("nk", .012); mix("l1", 0); o.s1 = lerp(1, .9, e); o.s2 = lerp(1, .25, e); }
  else if (s.pz === 2) { mix("roll", .42); mix("y", -.072); mix("yaw", Math.sin(t * .23) * .12); mix("hy", -.35 + Math.sin(t * .6) * .3); mix("hp", -.12); mix("bs", 1.05); o.sun = e * (1 + Math.sin(t * 1.3) * .03); o.s1 = o.s2 = lerp(1, .3, e); }
  else { const c = t * .42 % 1, bow = Math.max(0, Math.sin(c * 6.283)), tr = Math.sin(t * 1.32); mix("nk", .03); mix("bs", 1.07); mix("yaw", tr * 1.9); mix("tilt", .5 * bow - .16); mix("hp", .35 * bow + Math.sin(t * 9) * .1); mix("hy", 0); mix("y", Math.abs(Math.sin(t * 8)) * .014); mix("l1", Math.sin(t * 8) * .5 - o.tilt); mix("l2", -Math.sin(t * 8) * .5 - o.tilt); }
  return o;
}
export const danceCoo = t => t * .42 % 1 < .28;
