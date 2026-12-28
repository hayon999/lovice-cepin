// Glazba: jedan ritam, četiri razine napetosti. Instrumenti su izračunati jednom, a razina se mijenja na početku takta.
const BPM = [104, 104, 138, 156], UP = [0, 0, 0, 2], LEV = [.9, .85, .9, 1];
const mid = n => 440 * 2 ** ((n - 69) / 12);
export function makeMusic(A, out) {
  const sr = A.sampleRate, buf = (sec, f) => { const b = A.createBuffer(1, sec * sr | 0, sr), d = b.getChannelData(0); f(d, d.length); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= .9 / m * Math.min(1, (d.length - i) / 400); return b; }, rnd = () => Math.random() * 2 - 1, S = Math.sin, P2 = Math.PI * 2;
  // trzaj žice (Karplus-Strong), osnova je nota n
  const pluck = (n, sec, dec, br) => buf(sec, (d, N) => { const p = sr / mid(n), L = Math.floor(p), r = new Float32Array(L); let y = 0; for (let i = 0; i < L; i++) { y += (rnd() - y) * br; r[i] = y; } let k = 0; for (let i = 0; i < N; i++) { const v = r[k]; const q = r[(k + 1) % L]; d[i] = v; r[k] = (v + q) * .5 * dec; k = (k + 1) % L; } });
  const I = {
    bas: [(() => { const b = pluck(38, 1.1, .992, .2), d = b.getChannelData(0), w = P2 * sr / (Math.floor(sr / mid(38)) + .5) / sr; for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = d[i] * .32 + (S(w * i) * .55 + S(w * 2 * i) * .2) * Math.min(1, t * 200) * Math.exp(-t * 3.6) * Math.min(1, (d.length - i) / 900); } return b; })(), 38], pizz: [pluck(62, .7, .985, .55), 62],
    mar: [buf(.9, (d, N) => { const w = P2 * mid(74) / sr; for (let i = 0; i < N; i++) { const t = i / sr; d[i] = S(w * i) * Math.exp(-t * 7) + .32 * S(w * 3.93 * i) * Math.exp(-t * 22) + .12 * S(w * 9.6 * i) * Math.exp(-t * 60) + rnd() * .15 * Math.exp(-t * 400); } }), 74],
    str: [buf(.32, (d, N) => { const f = mid(62); let a = 0, b = 0; for (let i = 0; i < N; i++) { const t = i / sr; let v = 0; for (const q of [.994, 1, 1.007, 2.003]) v += ((t * f * q) % 1) * 2 - 1; const c = .05 + .3 * Math.exp(-t * 14); a += (v - a) * c; b += (a - b) * c; d[i] = b * Math.min(1, t * 160) * Math.exp(-t * 11); } }), 62],
    lim: [buf(.55, (d, N) => { const f = mid(62); let a = 0, b = 0; for (let i = 0; i < N; i++) { const t = i / sr; let v = 0; for (const q of [.997, 1.003, 1.5, 2]) v += ((t * f * q) % 1) * 2 - 1; const c = .03 + .34 * Math.min(1, t * 26) * Math.exp(-t * 6); a += (v - a) * c; b += (a - b) * c; d[i] = Math.tanh(b * 1.6) * Math.min(1, t * 70) * Math.exp(-t * 5); } }), 62],
    kik: [buf(.34, (d, N) => { let p = 0; for (let i = 0; i < N; i++) { const t = i / sr; p += P2 * (46 + 130 * Math.exp(-t * 34)) / sr; d[i] = Math.tanh(S(p) * 1.8) * Math.exp(-t * 11) + rnd() * .35 * Math.exp(-t * 320); } })],
    sna: [buf(.26, (d, N) => { let l = 0; for (let i = 0; i < N; i++) { const t = i / sr, n = rnd(); l += (n - l) * .3; d[i] = (n - l) * Math.exp(-t * 19) + S(P2 * 192 * t) * .7 * Math.exp(-t * 26) + S(P2 * 285 * t) * .35 * Math.exp(-t * 32); } })],
    hat: [buf(.07, (d, N) => { let l = 0; for (let i = 0; i < N; i++) { const n = rnd(); l += (n - l) * .75; d[i] = (n - l) * Math.exp(-i / sr * 75); } })],
    cin: [buf(1.7, (d, N) => { let l = 0; for (let i = 0; i < N; i++) { const n = rnd(), t = i / sr; l += (n - l) * .6; d[i] = (n - l) * Math.exp(-t * 3.2); } })],
    puc: [buf(.13, (d, N) => { let a = 0, b = 0; const w = P2 * 1900 / sr; for (let i = 0; i < N; i++) { const t = i / sr, e = Math.exp(-t * 60) + (t > .011 ? 1.3 * Math.exp(-(t - .011) * 50) : 0); a += w * (rnd() * e - b - a * .28); b += w * a * .9; d[i] = a; } })],
    tom: [buf(.36, (d, N) => { let p = 0; for (let i = 0; i < N; i++) { const t = i / sr; p += P2 * (98 + 60 * Math.exp(-t * 22)) / sr; d[i] = S(p) * Math.exp(-t * 10) + rnd() * .12 * Math.exp(-t * 90); } })],
    drv: [buf(.09, (d, N) => { for (let i = 0; i < N; i++) { const t = i / sr; d[i] = (S(P2 * 1180 * t) + .5 * S(P2 * 1770 * t)) * Math.exp(-t * 70); } })],
  };
  // mala dvorana
  const ir = A.createBuffer(2, sr * .9 | 0, sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { l += (rnd() - l) * .35; d[i] = l * Math.exp(-i / sr * 6.5); } } const rv = A.createConvolver(); rv.buffer = ir; const rg = A.createGain(), lp = A.createBiquadFilter(), hg = A.createGain(), lg = A.createGain(); rg.gain.value = .3; lp.type = "lowpass"; lp.frequency.value = 15000; lp.Q.value = .5; lg.gain.value = 0; lg.connect(lp); rv.connect(rg); rg.connect(lp); lp.connect(hg); hg.connect(out);
  const hit = (n, at, v, note, pan = 0, wet = 0) => { const [b, base] = I[n], s = A.createBufferSource(), g = A.createGain(); s.buffer = b; if (note) s.playbackRate.value = 2 ** ((note - base) / 12) * (n === "bas" || n === "pizz" ? (Math.floor(sr / mid(base)) + .5) / (sr / mid(base)) : 1); g.gain.value = v; s.connect(g); let o = g; if (pan) { const p = A.createStereoPanner(); p.pan.value = pan; g.connect(p); o = p; } o.connect(lg); if (wet) { const w = A.createGain(); w.gain.value = wet; o.connect(w); w.connect(rv); } s.start(Math.max(0, at)); };
  // šuljajući bas i akordi: d-mol, d-mol, g-mol, A7
  const WALK = [[38, 41, 43, 44], [45, 44, 43, 41], [43, 46, 48, 49], [45, 49, 40, 37]], CH = [[62, 65, 69], [62, 65, 70], [62, 67, 70], [61, 64, 69]], RT = [38, 38, 43, 45];
  const TEMA = [{ 2: 74, 3: 77, 6: 81, 10: 80 }, {}, { 2: 79, 3: 82, 6: 86, 10: 85 }, { 8: 76, 10: 73, 12: 69 }], LEAD = [[74, 0, 77, 74, 0, 81, 0, 80, 81, 0, 77, 0, 74, 77, 81, 86], [86, 0, 84, 82, 0, 81, 0, 77, 79, 0, 81, 0, 77, 76, 74, 0], [79, 0, 82, 79, 0, 86, 0, 85, 86, 0, 82, 0, 79, 82, 86, 91], [88, 0, 85, 81, 0, 85, 0, 88, 93, 0, 88, 85, 81, 79, 76, 73]];
  let L = -1, step = 0, bar = 0, next = 0, h0 = 0, crash = 0; const st = { bars: [] };
  function note(at, sp) {
    const b = bar % 4, s = step, u = UP[L], q = CH[b], sw = s % 2 && L < 2 ? sp * .28 : s % 2 ? sp * .1 : 0, t = at + sw, hv = .8 + Math.random() * .4;
    if (crash && !s) { hit("cin", t, .3, 0, .2, .2); crash = 0; }
    if (L < 2) {
      if (s % 4 === 0) hit("bas", t, .5, WALK[b][s / 4]); if (s === 14 && b % 2) hit("bas", t, .3, WALK[b][3] - 1); if (s === 4 || s === 12) hit("puc", t, .32, 0, .3, .5);
      const m = TEMA[b][s]; if (m && (bar % 8 < 4 || L)) hit(bar % 8 < 4 ? "pizz" : "mar", t, .34, m, -.3, .5);
      if (L) { if (!s || s === 7 || s === 10) hit("kik", t, .7); if (s % 2 === 0) hit("hat", t, (s % 4 ? .24 : .13) * hv, 0, .35); if ([3, 6, 11, 14, 15].includes(s)) hit("tom", t, .3 * hv, 0, -.35, .2); if (s % 2 === 0) hit("str", t, .22 * (s % 4 ? .7 : 1), q[0] - 12, -.2, .15); hit("drv", t, s % 4 ? .03 : .09, 0, .5); }
      else if (s % 4 === 2) hit("hat", t, .1 * hv, 0, .35);
    } else {
      const F = L === 3; if (F ? s % 4 === 0 : !s || s === 6 || s === 8 || s === 11) hit("kik", t, .95); if (s === 4 || s === 12) hit("sna", t, .62, 0, 0, .25); if (b === 3 && s > 11 && s % (F ? 1 : 2) === 0) hit("sna", t, .2 + (s - 11) * .08, 0, .1); if (F || s % 2 === 0) hit("hat", t, (s % 4 === 2 ? .34 : .16) * hv, 0, .35);
      if (s % 2 === 0) hit("bas", t, .46, RT[b] + u + (s % 8 === 6 ? 12 : s % 8 === 4 ? 7 : 0)); hit("str", t, .24 * (s % 4 ? .7 : 1.1), q[[0, 1, 2, 1][s % 4]] + u + (s % 8 > 3 ? 12 : 0), s % 2 ? .35 : -.35, .2);
      if ([0, 3, 6].includes(s) && b % 2 === 0) for (const n of q) hit("lim", t, s ? .17 : .22, n + u, 0, .3); if (s === 10 && b === 1) for (const n of q) hit("lim", t, .18, n + u - 12, 0, .3);
      const m = LEAD[b][s]; if (m && (F || bar % 8 > 3)) { hit("mar", t, .32, m + u, -.15, .3); if (F) hit("lim", t, .1, m + u - 12, .2, .3); }
    }
  }
  return {
    bars: st.bars, get level() { return L; },
    tick(now, want, hush) {
      if (want < 0) { if (L >= 0) { lg.gain.setTargetAtTime(0, now, .25); L = -1; } return; }
      if (L < 0) { L = want; step = bar = 0; next = now + .08; lg.gain.cancelScheduledValues(now); lg.gain.setTargetAtTime(LEV[L], now, .1); st.bars.push([next, L]); }
      if (next < now - .2) next = now + .05; // kartica je spavala
      if (hush !== h0) { h0 = hush; hg.gain.cancelScheduledValues(now); lp.frequency.cancelScheduledValues(now); hg.gain.setTargetAtTime(hush ? .26 : 1, now, hush ? .3 : .03); lp.frequency.setTargetAtTime(hush ? 420 : 15000, now, hush ? .25 : .03); if (!hush) crash = 1; }
      while (next < now + .24) {
        if (!step && want !== L) { if (want > L) crash = 1; L = want; bar = 0; lg.gain.setTargetAtTime(LEV[L], next, .03); st.bars.push([next, L]); }
        const sp = 15 / BPM[L]; note(next, sp); next += sp; if (++step > 15) { step = 0; bar++; }
      }
    },
  };
}
