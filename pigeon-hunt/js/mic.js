// Loud mode: pravi glas umjesto tipke Space. Zvuk nikad ne izlazi iz uređaja: gleda se koliko je glasno, a zadnjih 24 s ostaje u memoriji da igračev vrisak može u njegov isječak.
//   lovac u traženju: vikni BOO!    golub u letu: vikni i brže letiš    golub u skrivanju: tišina, svaki zvuk je COO
export const tap = { s: null, n: 0, async get() {
  if (!navigator.mediaDevices?.getUserMedia) return "This browser can't use a microphone here."; if (!this.s || this.s.active === false) { try { this.s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } }); } catch (e) { return e?.name === "NotFoundError" ? "No microphone found." : "The microphone is blocked. Allow it in the browser, then try again."; } } this.n++; return this.s;
}, drop() { if (this.n && !--this.n) { for (const t of this.s?.getTracks() || []) t.stop(); this.s = null; } } };
let ctx = null, an = null, buf = null, str = null, ring = null, rw = 0, rt = 0, sr = 0, sp = null, fl = .01, arm = 1, loud = 0, hum = 0, top = 0;
export const mic = {
  on: false, lvl: 0, nl: 0, // 0 do 1 za mjerač: koliko fali do povika, a koliko do bilo kakvog zvuka
  // vraća "" kad mikrofon radi, inače rečenicu zašto ne radi
  async start() {
    if (this.on) return ""; if (window.__mic) { this.on = true; return ""; }
    const r = await tap.get(); if (typeof r === "string") return r; str = r;
    ctx = new (window.AudioContext || window.webkitAudioContext)(); await ctx.resume?.(); an = ctx.createAnalyser(); an.fftSize = 1024; buf = new Float32Array(an.fftSize); const src = ctx.createMediaStreamSource(str); src.connect(an); fl = .01; this.tape(src); this.on = true; { const s0 = str; s0.getTracks?.()[0]?.addEventListener?.("ended", () => { if (str === s0) this.stop(); }); } return "";
  },
  wake(f) { f(ctx); }, // nakon poziva ili druge aplikacije
  stop() { this.on = false; this.lvl = this.nl = 0; if (str) tap.drop(); if (sp) sp.onaudioprocess = null; ctx?.close?.(); ctx = an = str = sp = ring = null; rw = rt = 0; },
  // vrpca od 24 s, upola rjeđi uzorci
  tape(src) { try { sr = ctx.sampleRate / 2; ring = new Float32Array(Math.ceil(sr * 24)); rw = rt = 0; sp = ctx.createScriptProcessor(4096, 1, 1); const z = ctx.createGain(); z.gain.value = 0; src.connect(sp); sp.connect(z); z.connect(ctx.destination); sp.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); for (let i = 0; i + 1 < d.length; i += 2) ring[rw++ % ring.length] = (d[i] + d[i + 1]) / 2; rt = performance.now(); }; } catch { ring = null; } },
  // glas između dva trenutka (performance.now), izjednačene jačine; null kad se ništa nije čulo
  voice(w0, w1) {
    if (window.__vox) return window.__vox(w0, w1); if (!ring || !rt) return null; const at = w => Math.round(rw - (rt - w) / 1000 * sr), a = Math.max(0, rw - ring.length, at(w0)), n = Math.min(rw, at(w1)) - a; if (n < sr * .8) return null; const d = new Float32Array(n); let pk = 0; for (let i = 0; i < n; i++) { d[i] = ring[(a + i) % ring.length]; pk = Math.max(pk, Math.abs(d[i])); }
    if (pk < Math.max(.045, fl * 5)) return null; const g = Math.min(8, .85 / pk), f = sr * .03; for (let i = 0; i < n; i++) d[i] *= g * Math.min(1, i / f, (n - i) / f); return { d, sr, w0: rt - (rw - a) / sr * 1000 };
  },
  // proba u dijalogu: igrač vikne kako inače viče, a prag je malo ispod pola njegova povika. Vraća novu osjetljivost, ili 0 dok ne vikne
  tune(dt) { this.read(dt, 1); if (top > Math.max(.035, fl * 4)) this.hold = (this.hold || 0) + dt; else this.hold = 0; if (this.hold < .35) return 0; this.hold = -1; const q = Math.min(2.6, Math.max(.4, .085 / (top * .45))); top = 0; return q; },
  // jednom po slici; sens 0,5 do 2: koliko lako se zvuk broji. shout: netko je viknuo (jednom po povik), noise: čuje se bilo što
  read(dt, sens = 1) {
    if (!this.on) return {}; let r = 0; if (window.__mic) r = window.__mic(); else { an.getFloatTimeDomainData(buf); for (const v of buf) r += v * v; r = Math.sqrt(r / buf.length); }
    r = r || 0; top = Math.max(r, top * Math.exp(-dt * .7)); const S = Math.max(.085, fl * 4) / sens, N = Math.max(.028, fl * 2.6) / sens; fl += (Math.min(r, .06) - fl) * (1 - Math.exp(-dt / (r > fl ? 5 : .4))); const m = Math.min(1, dt * 18); this.lvl += (Math.min(1, r / S) - this.lvl) * m; this.nl += (Math.min(1, r / N) - this.nl) * m;
    loud = r > S ? loud + dt : 0; hum = r > N ? hum + dt : 0; if (r < S * .6) arm = 1; const shout = arm && loud > .04; if (shout) arm = 0; return { shout, noise: hum > .14 };
  }
};
