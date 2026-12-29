// Sobe preko WebRTC-a (PeerJS). Domaćin računa igru, ostali šalju svoje kretanje i radnje.
import { VER } from "./config.js";
const PRE = "pigeonhunt-v5-", ABC = "ABCDEFGHJKLMNPRSTUVZ";
const OLD = "The game was just updated and one of you still has the old version. Both of you: refresh the page, then open a new room.";
let lib = null;
const load = () => window.Peer ? Promise.resolve() : lib ??= new Promise((ok, no) => { const s = document.createElement("script"); s.src = new URL("../vendor/peerjs.min.js", import.meta.url).href; s.onload = ok; s.onerror = () => { lib = null; no(new Error("lib")); }; document.head.append(s); });
export const makeCode = () => Array.from({ length: 5 }, () => ABC[Math.random() * ABC.length | 0]).join("");
export const cleanCode = c => c.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
const MSG = { network: "Can't reach the room server. Check your internet and try again.", "server-error": "The room server is down right now. Try again in a minute.", "socket-error": "Connection lost. Try again.", "browser-incompatible": "This browser can't play online. Try Chrome.", "peer-unavailable": "That room doesn't exist or the host has left. Check the code." };
export class Net {
  constructor(h) {
    this.h = h; this.conns = new Map(); this.wait = new Map(); this.last = new Map(); this.tk = Date.now();
    // Znak života svake 2 s. Interval, ne crtanje, jer crtanje stane čim netko prijeđe na drugu karticu.
    this.iv = setInterval(() => this.beat(), 1000); this.bye = () => { try { this.hail({ m: "bok" }); const t = performance.now(); while (performance.now() - t < 150); /* kratko čekanje da poruka ode prije nego preglednik ugasi karticu */ for (const c of this.links()) c.peerConnection?.close(); } catch { /* stranica se ionako zatvara */ } }; addEventListener("pagehide", this.bye); this.back = e => { if (e.persisted) location.reload(); }; addEventListener("pageshow", this.back);
  }
  get addr() { return PRE + this.code; } // adresa domaćina
  links() { return this.isHost ? [...this.conns.values(), ...[...this.wait.values()].map(q => q.c)] : this.up ? [this.up] : []; }
  hail(d) { for (const c of this.links()) if (c.open) c.send(d); }
  beat() {
    const t = Date.now(), gap = t - this.tk; this.tk = t; if (this.closed) return; if (gap > 4000) for (const k of this.last.keys()) this.last.set(k, t); // i sami smo spavali, pa nitko nije kriv
    if ((this.n = (this.n || 0) + 1) % 2 || gap > 1500) this.hail({ m: "tu" });
    for (const [k, u] of [...this.last]) if (t - u > 10000) { this.last.delete(k); this.isHost ? this.drop(k) : this.gone("The connection to the room was lost. Join again with the code."); }
  }
  drop(id) { this.last.delete(id); const c = this.conns.get(id) || this.wait.get(id)?.c; this.wait.delete(id); if (this.conns.delete(id)) this.h.left(id); try { c?.close(); } catch { /* već zatvoreno */ } }
  gone(t) { if (!this.closed) this.h.lost(t); }
  // tko je došao usred meča čeka na vezi i uđe čim meč završi
  admit() { for (const [id, q] of [...this.wait]) { this.wait.delete(id); this.enter(q.c, q.n, q.f); } }
  enter(c, n, f) { const why = this.h.join(c.peer, n, f); if (why === "busy") { this.wait.set(c.peer, { c, n, f }); c.send({ m: "cekaj", map: this.h.map?.() }); return; } if (why) { c.send({ m: "ne", t: why }); setTimeout(() => c.close(), 400); return; } this.conns.set(c.peer, c); c.send({ m: "ver", v: VER }); this.h.joined(c.peer); }
  async host(code, tries = 0, keep = false) { // keep: ista soba nakon promjene mape, čekaj da se stari kod oslobodi
    await load(); this.isHost = true; return new Promise((ok, no) => {
      const p = this.peer = new window.Peer(PRE + code), tm = setTimeout(() => { if (keep && tries < 12 && !this.code) { p.destroy(); this.host(code, tries + 4, keep).then(ok, no); } else no(new Error("The room won't open. Check your internet and try again.")); }, 14000); /* nakon promjene mape pokušaj opet i kad istekne vrijeme */
      p.on("open", () => { clearTimeout(tm); this.code = code; ok(code); }); p.on("error", e => { if (e.type === "unavailable-id" && tries < (keep ? 12 : 4)) { clearTimeout(tm); p.destroy(); setTimeout(() => this.host(keep ? code : makeCode(), tries + 1, keep).then(ok, no), keep ? 1200 : 0); } else if (!this.code) { clearTimeout(tm); no(new Error(MSG[e.type] || "The room won't open. Try again.")); } }); p.on("disconnected", () => { if (!p.destroyed) setTimeout(() => !p.destroyed && p.reconnect(), 1500); });
      p.on("connection", c => { c.on("data", d => { if (!d || typeof d !== "object") return; if (d.m === "bok") return this.drop(c.peer); if (d.m === "tu") { if (this.conns.has(c.peer) || this.wait.has(c.peer)) this.last.set(c.peer, Date.now()); return; } if (this.last.has(c.peer)) this.last.set(c.peer, Date.now()); if (d.m === "hi") { if (d.v !== VER) { c.send({ m: "ne", t: OLD }); setTimeout(() => c.close(), 400); return; } if (!this.conns.has(c.peer) && !this.wait.has(c.peer)) this.enter(c, String(d.n || "Player").slice(0, 14), !!d.f); } else if (this.conns.has(c.peer)) this.h.msg(c.peer, d); }); const bye = () => { if (this.conns.get(c.peer) === c || this.wait.get(c.peer)?.c === c) this.drop(c.peer); }; c.on("close", bye); c.on("error", bye); });
    });
  }
  async join(code, name, first) {
    await load(); return new Promise((ok, no) => { const p = this.peer = new window.Peer(); let done = false, inn = false; const fail = t => { if (!done) { done = true; this.closed = true; clearTimeout(tm); p.destroy(); no(new Error(t)); } }, tm = setTimeout(() => fail("Can't join the room. Check the code and make sure the host keeps the game open."), 15000); p.on("error", e => fail(MSG[e.type] || "Couldn't connect. Try again."));
      p.on("open", id => { this.id = id; const c = this.up = p.connect(PRE + code, { reliable: true }); c.on("open", () => c.send({ m: "hi", n: name, f: first ? 1 : 0, v: VER })); c.on("data", d => { if (d.m === "tu") { this.last.set("host", Date.now()); return; } if (this.last.has("host")) this.last.set("host", Date.now()); if (d.m === "bok") return inn ? this.gone() : fail("The host closed the room."); if (d.m === "ne") return fail(d.t); if (d.m === "cekaj") { clearTimeout(tm); this.h.wait?.(d.map, code); return; } if (!done) { if (d.m !== "ver" || d.v !== VER) return fail(OLD); /* domaćin još ima staru inačicu */ done = inn = true; clearTimeout(tm); this.code = code; ok(id); } if (d.m !== "ver") this.h.msg("host", d); }); c.on("close", () => inn ? !this.closed && this.h.lost() : fail("The host closed the room.")); }); });
  }
  send(d, skip) { if (this.isHost) { for (const [id, c] of this.conns) if (id !== skip && c.open) c.send(d); } else if (this.up?.open) this.up.send(d); }
  to(id, d) { const c = this.conns.get(id); if (c?.open) c.send(d); }
  close() { if (!this.closed) this.hail({ m: "bok" }); this.closed = true; clearInterval(this.iv); removeEventListener("pagehide", this.bye); removeEventListener("pageshow", this.back); this.peer?.destroy(); this.conns.clear(); }
}
