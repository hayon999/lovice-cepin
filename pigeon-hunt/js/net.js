// Sobe preko WebRTC-a (PeerJS). Domaćin računa igru, ostali šalju svoje kretanje i radnje.
const PRE = "pigeonhunt-v1-", ABC = "ABCDEFGHJKLMNPRSTUVZ";
let lib = null;
const load = () => window.Peer ? Promise.resolve() : lib ??= new Promise((ok, no) => { const s = document.createElement("script"); s.src = new URL("../vendor/peerjs.min.js", import.meta.url).href; s.onload = ok; s.onerror = () => { lib = null; no(new Error("lib")); }; document.head.append(s); });
export const makeCode = () => Array.from({ length: 5 }, () => ABC[Math.random() * ABC.length | 0]).join("");
export const cleanCode = c => c.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
const MSG = { network: "Ne mogu do poslužitelja za sobe. Provjeri internet pa pokušaj opet.", "server-error": "Poslužitelj za sobe trenutačno ne radi. Pokušaj za minutu.", "socket-error": "Veza je pukla. Pokušaj opet.", "browser-incompatible": "Ovaj preglednik ne podržava igranje preko mreže. Pokušaj u Chromeu.", "peer-unavailable": "Ta soba ne postoji ili je domaćin izašao. Provjeri kod." };
export class Net {
  constructor(h) { this.h = h; this.conns = new Map(); }
  async host(code, tries = 0) {
    await load(); this.isHost = true; return new Promise((ok, no) => {
      const p = this.peer = new window.Peer(PRE + code), tm = setTimeout(() => no(new Error("Soba se ne otvara. Provjeri internet pa pokušaj opet.")), 14000);
      p.on("open", () => { clearTimeout(tm); this.code = code; ok(code); }); p.on("error", e => { if (e.type === "unavailable-id" && tries < 4) { clearTimeout(tm); p.destroy(); this.host(makeCode(), tries + 1).then(ok, no); } else if (!this.code) { clearTimeout(tm); no(new Error(MSG[e.type] || "Soba se ne otvara. Pokušaj opet.")); } }); p.on("disconnected", () => { if (!p.destroyed) setTimeout(() => !p.destroyed && p.reconnect(), 1500); });
      p.on("connection", c => { c.on("data", d => { if (!d || typeof d !== "object") return; if (d.m === "hi") { if (this.conns.has(c.peer)) return; const why = this.h.join(c.peer, String(d.n || "Igrač").slice(0, 14)); if (why) { c.send({ m: "ne", t: why }); setTimeout(() => c.close(), 400); return; } this.conns.set(c.peer, c); this.h.joined(c.peer); } else if (this.conns.has(c.peer)) this.h.msg(c.peer, d); }); const bye = () => { if (this.conns.delete(c.peer)) this.h.left(c.peer); }; c.on("close", bye); c.on("error", bye); });
    });
  }
  async join(code, name) {
    await load(); return new Promise((ok, no) => { const p = this.peer = new window.Peer(); let done = false; const fail = t => { if (!done) { done = true; clearTimeout(tm); p.destroy(); no(new Error(t)); } }, tm = setTimeout(() => fail("Ne mogu se spojiti na sobu. Provjeri kod i neka domaćin drži igru otvorenom."), 15000); p.on("error", e => fail(MSG[e.type] || "Spajanje nije uspjelo. Pokušaj opet."));
      p.on("open", id => { this.id = id; const c = this.up = p.connect(PRE + code, { reliable: true }); c.on("open", () => c.send({ m: "hi", n: name })); c.on("data", d => { if (d.m === "ne") return fail(d.t); if (!done) { done = true; clearTimeout(tm); this.code = code; ok(id); } this.h.msg("host", d); }); c.on("close", () => done && !this.closed ? this.h.lost() : fail("Domaćin je zatvorio sobu.")); }); });
  }
  send(d, skip) { if (this.isHost) { for (const [id, c] of this.conns) if (id !== skip && c.open) c.send(d); } else if (this.up?.open) this.up.send(d); }
  to(id, d) { const c = this.conns.get(id); if (c?.open) c.send(d); }
  close() { this.closed = true; this.peer?.destroy(); this.conns.clear(); }
}
