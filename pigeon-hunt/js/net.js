// Sobe preko WebRTC-a (PeerJS). Domaćin računa igru, ostali šalju svoje kretanje i radnje.
const PRE = "pigeonhunt-v1-", ABC = "ABCDEFGHJKLMNPRSTUVZ";
let lib = null;
const load = () => window.Peer ? Promise.resolve() : lib ??= new Promise((ok, no) => { const s = document.createElement("script"); s.src = new URL("../vendor/peerjs.min.js", import.meta.url).href; s.onload = ok; s.onerror = () => { lib = null; no(new Error("lib")); }; document.head.append(s); });
export const makeCode = () => Array.from({ length: 5 }, () => ABC[Math.random() * ABC.length | 0]).join("");
export const cleanCode = c => c.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
const MSG = { network: "Can't reach the room server. Check your internet and try again.", "server-error": "The room server is down right now. Try again in a minute.", "socket-error": "Connection lost. Try again.", "browser-incompatible": "This browser can't play online. Try Chrome.", "peer-unavailable": "That room doesn't exist or the host has left. Check the code." };
export class Net {
  constructor(h) { this.h = h; this.conns = new Map(); this.wait = new Map(); }
  // tko je došao usred meča čeka na vezi i uđe čim meč završi
  admit() { for (const [id, q] of [...this.wait]) { this.wait.delete(id); this.enter(q.c, q.n, q.f); } }
  enter(c, n, f) { const why = this.h.join(c.peer, n, f); if (why === "busy") { this.wait.set(c.peer, { c, n, f }); c.send({ m: "cekaj" }); return; } if (why) { c.send({ m: "ne", t: why }); setTimeout(() => c.close(), 400); return; } this.conns.set(c.peer, c); this.h.joined(c.peer); }
  async host(code, tries = 0) {
    await load(); this.isHost = true; return new Promise((ok, no) => {
      const p = this.peer = new window.Peer(PRE + code), tm = setTimeout(() => no(new Error("The room won't open. Check your internet and try again.")), 14000);
      p.on("open", () => { clearTimeout(tm); this.code = code; ok(code); }); p.on("error", e => { if (e.type === "unavailable-id" && tries < 4) { clearTimeout(tm); p.destroy(); this.host(makeCode(), tries + 1).then(ok, no); } else if (!this.code) { clearTimeout(tm); no(new Error(MSG[e.type] || "The room won't open. Try again.")); } }); p.on("disconnected", () => { if (!p.destroyed) setTimeout(() => !p.destroyed && p.reconnect(), 1500); });
      p.on("connection", c => { c.on("data", d => { if (!d || typeof d !== "object") return; if (d.m === "hi") { if (!this.conns.has(c.peer) && !this.wait.has(c.peer)) this.enter(c, String(d.n || "Player").slice(0, 14), !!d.f); } else if (this.conns.has(c.peer)) this.h.msg(c.peer, d); }); const bye = () => { this.wait.delete(c.peer); if (this.conns.delete(c.peer)) this.h.left(c.peer); }; c.on("close", bye); c.on("error", bye); });
    });
  }
  async join(code, name, first) {
    await load(); return new Promise((ok, no) => { const p = this.peer = new window.Peer(); let done = false, inn = false; const fail = t => { if (!done) { done = true; this.closed = true; clearTimeout(tm); p.destroy(); no(new Error(t)); } }, tm = setTimeout(() => fail("Can't join the room. Check the code and make sure the host keeps the game open."), 15000); p.on("error", e => fail(MSG[e.type] || "Couldn't connect. Try again."));
      p.on("open", id => { this.id = id; const c = this.up = p.connect(PRE + code, { reliable: true }); c.on("open", () => c.send({ m: "hi", n: name, f: first ? 1 : 0 })); c.on("data", d => { if (d.m === "ne") return fail(d.t); if (d.m === "cekaj") { clearTimeout(tm); this.h.wait?.(); return; } if (!done) { done = inn = true; clearTimeout(tm); this.code = code; ok(id); } this.h.msg("host", d); }); c.on("close", () => inn ? !this.closed && this.h.lost() : fail("The host closed the room.")); }); });
  }
  send(d, skip) { if (this.isHost) { for (const [id, c] of this.conns) if (id !== skip && c.open) c.send(d); } else if (this.up?.open) this.up.send(d); }
  to(id, d) { const c = this.conns.get(id); if (c?.open) c.send(d); }
  close() { this.closed = true; this.peer?.destroy(); this.conns.clear(); }
}
