// Razgovor u sobi: tko uključi mikrofon, prijatelji u istoj sobi čuju ga s mjesta na kojem stoji, a golub zvuči kao golub.
// Glas ide izravno od igrača do igrača (WebRTC), nigdje se ne sprema i nitko izvan sobe ga ne može dobiti.
import { clamp } from "./config.js";
import { talkBus } from "./audio.js";
import { tap } from "./mic.js";
const HOST = "ja", T = .1, inn = new Map(), out = new Map(), buf = new Float32Array(512);
let net = null, who = () => [], str = null;
const addr = id => id === HOST ? net.addr : id, nameOf = p => p === net.addr ? HOST : p;
// viši glas iste brzine: dva kašnjenja koja se stalno skraćuju i izmjenjuju, uz malo gukanja
function squeak(A, f = 1.75) {
  const n = Math.round(T * A.sampleRate), mk = q => { const b = A.createBuffer(1, n, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = q(i / n); return b; }, ramp = mk(x => 1 - x), fade = mk(x => Math.sin(Math.PI * x)), i = A.createGain(), o = A.createGain(), run = (b, to, at) => { const s = A.createBufferSource(); s.buffer = b; s.loop = true; s.connect(to); s.start(0, at); };
  for (const at of [0, T / 2]) { const d = A.createDelay(.2), deep = A.createGain(), m = A.createGain(); deep.gain.value = (f - 1) * T; m.gain.value = 0; run(ramp, deep, at); deep.connect(d.delayTime); run(fade, m.gain, at); i.connect(d); d.connect(m); m.connect(o); }
  const w = A.createOscillator(), a = A.createGain(); w.frequency.value = 13; a.gain.value = .28; w.connect(a); a.connect(o.gain); w.start(); return { i, o };
}
function chain(e, { A, out: to }) {
  const g = () => A.createGain(), src = A.createMediaStreamSource(e.s), an = A.createAnalyser(), lev = g(), sq = squeak(A), dry = g(), wet = g(), lp = A.createBiquadFilter(), vol = g(), pn = A.createStereoPanner?.() || g(); an.fftSize = 512; lp.type = "lowpass"; wet.gain.value = 0;
  src.connect(an); src.connect(lev); lev.connect(dry); lev.connect(sq.i); sq.o.connect(wet); dry.connect(lp); wet.connect(lp); lp.connect(vol); vol.connect(pn); pn.connect(to); return { an, lev, dry, wet, lp, vol, pn, src };
}
function deaf(id, c) { const e = inn.get(id); if (!e || c && e.c !== c) return; inn.delete(id); try { e.n?.pn.disconnect(); e.n?.src.disconnect(); e.a.srcObject = null; } catch { /* već ugašeno */ } }
function hear(id, s, c) { deaf(id); const a = new Audio(); a.muted = true; a.srcObject = s; a.play?.().catch(() => { }); inn.set(id, { s, c, a, top: .05, till: 0 }); }
export const talk = {
  on: false,
  // nova soba; poziv se prima samo od onoga tko je u njoj
  attach(n, ids) { this.close(); net = n; who = ids; n.peer.on("call", c => { const id = nameOf(c.peer); if (net !== n || !who().includes(id)) return c.close(); c.on("stream", s => hear(id, s, c)); c.on("close", () => deaf(id, c)); c.on("error", () => deaf(id, c)); c.answer(); }); },
  // vraća "" kad mikrofon radi, inače rečenicu zašto ne radi
  async start() { if (this.on || !net) return ""; const r = await tap.get(); if (typeof r === "string") return r; if (!net) { tap.drop(); return ""; } str = r; this.on = true; this.sync(); return ""; },
  // nazovi svakoga tko je u sobi, a s onima koji su otišli prekini
  sync() {
    if (!net) return; const L = who(), k = net.isHost ? HOST : net.id; for (const [id, c] of [...out]) if (!this.on || !L.includes(id)) { out.delete(id); c.close(); } for (const id of [...inn.keys()]) if (!L.includes(id)) deaf(id);
    if (this.on) for (const id of L) if (id !== k && !out.has(id)) { const c = net.peer.call(addr(id), str); if (!c) continue; out.set(id, c); const end = () => { if (out.get(id) === c) out.delete(id); }; c.on("close", end); c.on("error", end); }
  },
  stop() { if (!this.on) return; this.on = false; this.sync(); str = null; tap.drop(); },
  close() { this.stop(); for (const id of [...inn.keys()]) deaf(id); net = null; who = () => []; },
  says(id) { return !!inn.get(id)?.now; },
  get n() { return inn.size; }, get ears() { return inn; },
  // jednom po slici; at(id): { p: gdje stoji, up: 1 kad je golub }, ili ništa dok nema meča
  frame(at) {
    if (!inn.size) return; const B = talkBus(); if (!B) return; const t = B.A.currentTime, q = B.ear;
    for (const [id, e] of inn) {
      const n = e.n ??= chain(e, B), w = at(id); let k = 1, pan = 0, cut = 15000; if (w?.p && q) { const x = w.p.x - q.x, z = w.p.z - q.z, d = Math.hypot(x, z); k = Math.max(.32, 12 / (12 + Math.max(0, d - 4))); pan = d < 1 ? 0 : clamp((x * Math.cos(q.yaw) - z * Math.sin(q.yaw)) / d, -1, 1) * .85; cut = 15000 / (1 + d / 28); }
      n.an.getFloatTimeDomainData(buf); let r = 0; for (const v of buf) r += v * v; r = Math.sqrt(r / buf.length); e.top = Math.max(r, e.top * .9985, .02); if (r > Math.max(.012, e.top * .22)) e.till = t + .3; e.now = t < e.till; // tihi i glasni zvuče podjednako
      for (const [g, v, s] of [[n.vol.gain, k, .08], [(n.pn.pan || { setTargetAtTime() { } }), pan, .08], [n.lp.frequency, cut, .1], [n.lev.gain, clamp(.22 / e.top, .6, 5), .4], [n.dry.gain, w?.up ? 0 : 1, .03], [n.wet.gain, w?.up ? 1.1 : 0, .03]]) g.setTargetAtTime(v, t, s);
    }
  }
};
