// Pucnji: svaki se jednom izračuna u memoriju (suhi udar + odjek), pa ga tijekom igre samo puštamo. Nema snimki.
import { rng } from "./config.js";
const TAU = Math.PI * 2;
// spremnik uzoraka s nekoliko slojeva
class Buf {
  constructor(sr, t, seed) { this.sr = sr; this.d = new Float32Array(sr * t | 0); this.r = rng(seed); }
  // šum kroz pojasni filtar: f sredina, q oštrina, tau trajanje, at početak, hold: ravni dio prije gašenja
  noise(v, f, q, tau, at = 0, f2 = f, atk = .0004) { const { sr, d, r } = this, i0 = at * sr | 0, n = Math.min(d.length - i0, tau * 7 * sr | 0); v *= Math.sqrt(8000 / f); let lo = 0, bp = 0; for (let i = 0; i < n; i++) { const t = i / sr, fr = f2 + (f - f2) * Math.exp(-t / tau), k = 2 * Math.sin(Math.PI * Math.min(.22, fr / sr)); lo += k * bp; bp += k * ((r() * 2 - 1) - lo - bp / q); d[i0 + i] += v * bp * Math.exp(-t / tau) * Math.min(1, t / atk); } return this; }
  // ton koji pada s f na f2
  tone(v, f, f2, tau, at = 0, glide = tau, vib = 0) { const { sr, d } = this, i0 = at * sr | 0, n = Math.min(d.length - i0, tau * 7 * sr | 0); let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr; ph += TAU * (f2 + (f - f2) * Math.exp(-t / glide)) * (1 + vib * Math.sin(TAU * 31 * t)) / sr; d[i0 + i] += v * Math.sin(ph) * Math.exp(-t / tau) * Math.min(1, t / .0006); } return this; }
  drive(k) { const d = this.d, n = Math.tanh(k); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k) / n; return this; }
  norm(v) { const d = this.d; let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); const e = Math.min(d.length, .012 * this.sr | 0); for (let i = 0; i < d.length; i++) d[i] *= v / m; for (let i = 0; i < e; i++) d[d.length - 1 - i] *= i / e; return d; }
}
// odbijanja od zgrada: utišane i sve tuplje kopije udara, pa razliven rep
function echo(src, sr, t, taps, tail, seed) {
  const o = new Buf(sr, t, seed), d = o.d; for (const [at, g, fc] of taps) { const i0 = at * sr | 0, a = 1 - Math.exp(-TAU * fc / sr); let y = 0, z = 0; for (let i = 0; i < src.length && i0 + i < d.length; i++) { y += a * (src[i] - y); z += a * (y - z); d[i0 + i] += g * z; } }
  for (const [v, f, q, tau, at, f2] of tail) o.noise(v, f, q, tau, at, f2, .03); return o;
}
export function renderShots(sr) {
  const out = {};
  { // Buck: oštar prasak i dug odjek po gradu
    const s = new Buf(sr, .5, 11).noise(1.7, 5200, .7, .0035).noise(1.8, 2300, .9, .022).noise(1.5, 1500, .8, .05, .002).noise(.7, 420, .7, .06, .001, 200).tone(.5, 210, 70, .045, .0005, .03).drive(1.9).norm(1);
    const w = (g, seed) => echo(s, sr, 2.7, [[.12 + g, .5, 2600], [.235 - g, .45, 2200], [.38 + g * 2, .52, 1900], [.6 - g, .42, 1600], [.88 + g, .3, 1300], [1.25, .18, 1000]], [[.16, 1500, .6, .62, .08, 800], [.1, 2300, .6, .4, .04, 1300]], seed).norm(.74);
    out.strijelac = { dry: s, tail: [w(.004, 21), w(-.006, 22)], v: 1, vt: .86, ref: 42, rt: 130 };
  }
  { // Zora: dubok i širok udar, kratak rep
    const s = new Buf(sr, .75, 12).noise(.55,1500,.9,.007,0,900,.0015).noise(1.7,1350,1.3,.055,.001,1000,.002).noise(1.55,300,.9,.09,.002,210,.003).noise(1.1,1600,1.5,.045,.012).tone(.72,165,58,.08,.001,.05).drive(1.3).norm(1);
    const w = (g, seed) => echo(s, sr, 1.1, [[.075 + g, .4, 1200], [.15 - g, .26, 800], [.26 + g, .14, 600]], [[.22, 800, .6, .15, .03, 300]], seed).norm(.5);
    out.zamkar = { dry: s, tail: [w(.004, 31), w(-.005, 32)], v: 1, vt: .7, ref: 40, rt: 80 };
  }
  { // Steve: suh "pok" i elektronički zvižduk
    const s = new Buf(sr, .2, 13).noise(1.6, 3600, .8, .0025).noise(1.1, 1500, 1.6, .012).tone(1.3, 1250, 430, .017, .0004, .012).tone(.8, 260, 95, .03, .0005, .02).drive(1.6).norm(1);
    const w = seed => { const o = new Buf(sr, .5, seed).tone(.5, 4200, 1150, .075, .016, .06, .02).tone(.24, 6300, 1720, .06, .016, .06, .03).tone(.2, 2300, 2900, .045, .15, .03); const e = echo(s, sr, .5, [[.06, .3, 1500]], [], seed).d; for (let i = 0; i < e.length; i++) o.d[i] += e[i]; return o.norm(.34); }, a = w(41);
    out.tehnicar = { dry: s, tail: [a, a], v: .72, vt: 1, ref: 34, rt: 55 };
  }
  { // Betty: pneumatski "tump" i pucanj čepa, pa siktaj zraka
    const s = new Buf(sr, .6, 14).tone(1.5, 240, 92, .075, .001, .045).tone(.55, 480, 190, .04, .001, .03).noise(1.1, 620, 2.2, .05, .001, 330, .002).noise(.7, 2600, 1.6, .006).tone(.4, 1500, 520, .012, .012, .01).noise(.4, 3800, .8, .1, .05, 1800, .02).drive(1.35).norm(1);
    const w = seed => echo(s, sr, .8, [[.07, .32, 900], [.16, .16, 600]], [[.1, 4200, .7, .16, .08, 2400]], seed).norm(.4);
    out.pekarica = { dry: s, tail: [w(51), w(52)], v: .95, vt: .8, ref: 36, rt: 60 };
  }
  { // Hank: stari top iz kojeg pukne pol dućana, najglasniji i najdublji
    const s = new Buf(sr, 1.1, 15).noise(.9, 3400, .8, .004).noise(1.9, 760, .9, .09, .001, 330, .002).noise(1.5, 210, .9, .16, .003, 120, .004).tone(1.35, 120, 36, .19, .001, .07).noise(.6, 1900, 1.2, .05, .02).noise(.3, 5200, 2, .012, .055).noise(.24, 4600, 2, .012, .1).drive(1.7).norm(1);
    const w = (g, seed) => echo(s, sr, 2.4, [[.1 + g, .5, 900], [.21 - g, .42, 700], [.36 + g, .4, 600], [.58 - g, .28, 500], [.95 + g, .18, 420]], [[.3, 420, .6, .5, .04, 180]], seed).norm(.7);
    out.kaskader = (() => { // Rocco: revolver, suh i oštar pucanj s kratkom jekom
      const s = new Buf(sr, .7, 21).noise(1.2, 4200, .8, .003).noise(1.6, 1500, .9, .035, .001, 700, .002).noise(.9, 420, .9, .07, .002, 200, .003).tone(.9, 210, 70, .09, .001, .04).noise(.3, 6000, 2, .01, .03).drive(1.5).norm(1);
      const w = (g, seed) => echo(s, sr, 1.8, [[.09 + g, .45, 1400], [.19 - g, .36, 1100], [.33 + g, .3, 900], [.52 - g, .2, 700]], [[.25, 700, .6, .4, .03, 300]], seed).norm(.6);
      return { dry: s, tail: [w(.004, 71), w(-.005, 72)], v: 1, vt: .8, ref: 44, rt: 110 }; })();
    out.sokolar = { dry: s, tail: [w(.005, 61), w(-.006, 62)], v: 1.15, vt: .95, ref: 50, rt: 130 };
  }
  return out;
}
