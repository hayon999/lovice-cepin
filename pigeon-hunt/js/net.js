// Sobe preko WebRTC-a (PeerJS). Domaćin računa igru, ostali šalju svoje kretanje i radnje.
import { VER, NET } from "./config.js";
const PRE = "pigeonhunt-v5-", ABC = "ABCDEFGHJKLMNPRSTUVZ";
// nova inačica objavljena je dok netko još ima staru stranicu: stara je sama uzme i vrati se u sobu (h.fresh), a ako to ne može, piše tko što treba
const GOLD = "This page is from before the last update. Refresh it and join again.", HOLD = "Your friends still have the old version. Ask the host to refresh the page and invite you again.", newer = v => +v > +VER;
let lib = null;
// popis poslužitelja za spajanje; posrednik je tu samo ako je upisan u config.js
async function ice() {
  const R = window.__test && window.__relay || NET.relay, L = [{ urls: NET.stun }], E = s => new TextEncoder().encode(s); if (R) try {
    let u = R.user, w = R.pass; if (R.secret) { u = `${Math.floor(Date.now() / 1000) + 172800}:ph`; const k = await crypto.subtle.importKey("raw", E(R.secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]); w = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", k, E(u))))); }
    L.push({ urls: R.urls, username: u, credential: w });
  } catch { /* bez posrednika, kao i dosad */ } return { iceServers: L, sdpSemantics: "unified-plan", ...(R?.only ? { iceTransportPolicy: "relay" } : {}) };
}
const load = () => window.Peer ? Promise.resolve() : lib ??= new Promise((ok, no) => { const s = document.createElement("script"); s.src = new URL("../vendor/peerjs.min.js", import.meta.url).href; s.onload = ok; s.onerror = () => { lib = null; no(new Error("lib")); }; document.head.append(s); });
export const makeCode = () => Array.from({ length: 5 }, () => ABC[Math.random() * ABC.length | 0]).join("");
export const cleanCode = c => c.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
const MSG = { network: "Can't reach the room server. Check your internet and try again.", "server-error": "The room server is down right now. Try again in a minute.", "socket-error": "Connection lost. Try again.", "browser-incompatible": "This browser can't play online. Try Chrome.", "peer-unavailable": "That room doesn't exist or the host has left. Check the code." };
export class Net {
  constructor(h) {
    this.h = h; this.conns = new Map(); this.wait = new Map(); this.last = new Map(); this.tk = Date.now();
    // Znak života svake 2 s. Interval, ne crtanje, jer crtanje stane čim netko prijeđe na drugu karticu.
    this.iv = setInterval(() => this.beat(), 1000); this.bye = () => { try { this.hail({ m: "bok", r: 1 }); /* r: stranica se zatvara ili ponovno učitava, možda se vrati */ const t = performance.now(); while (performance.now() - t < 150); /* kratko čekanje da poruka ode prije nego preglednik ugasi karticu */ for (const c of this.links()) c.peerConnection?.close(); } catch { /* stranica se ionako zatvara */ } }; addEventListener("pagehide", this.bye); this.back = e => { if (e.persisted) location.reload(); }; addEventListener("pageshow", this.back);
  }
  get addr() { return PRE + this.code; } // adresa domaćina
  links() { return this.isHost ? [...this.conns.values(), ...[...this.wait.values()].map(q => q.c)] : this.up ? [this.up] : []; }
  hail(d) { for (const c of this.links()) if (c.open) c.send(d); }
  beat() {
    const t = Date.now(), gap = t - this.tk; this.tk = t; if (this.closed) return; if (gap > 4000) for (const k of this.last.keys()) this.last.set(k, this.isHost ? t : t - 6500); // i sami smo spavali, pa nitko nije kriv; gost domaćinu da još 3,5 s
    if ((this.n = (this.n || 0) + 1) % 2 || gap > 1500) this.hail({ m: "tu" }); for (const c of this.links()) this.ping(c); if (this.n % 2) for (const q of [...this.wait.values()]) this.still(q.c);
    for (const [k, u] of [...this.last]) if (t - u > 10000) { this.last.delete(k); this.isHost ? this.drop(k) : this.cut(); }
  }
  drop(id) { this.last.delete(id); const c = this.conns.get(id) || this.wait.get(id)?.c; this.wait.delete(id); if (this.conns.delete(id)) this.h.left(id); try { c?.close(); } catch { /* već zatvoreno */ } }
  gone(t) { if (!this.closed) this.h.lost(t); }
  // Brza staza za položaje: bez reda i bez ponavljanja, pa jedan izgubljeni paket ne zaustavi sve iza sebe.
  // Koristi se samo dok druga strana javlja da nas na njoj čuje, inače sve ide glavnom vezom.
  lane(c, got) {
    try { c.fast = c.peerConnection.createDataChannel("p", { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); } catch { return; } c.ear = c.ack = 0;
    c.fast.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } if (!d || typeof d !== "object") return; c.ear = Date.now(); if (d.m === "~") { if (d.h) c.ack = c.ear; } else got(d); }; this.ping(c);
  }
  ping(c) { if (c.fast?.readyState === "open") try { c.fast.send(JSON.stringify({ m: "~", h: Date.now() - c.ear < 3500 ? 1 : 0 })); } catch { /* zatvara se */ } }
  quick(c, d) { const f = c?.fast; if (f?.readyState !== "open" || Date.now() - c.ack > 3500) return false; if (f.bufferedAmount > 6000) return true; /* veza ne stiže: ovaj položaj preskoči */ try { f.send(JSON.stringify(d)); return true; } catch { return false; } }
  // tko je došao usred meča čeka na vezi i uđe čim meč završi
  admit() { for (const [id, q] of [...this.wait]) { this.wait.delete(id); this.enter(q.c, q.n, q.f, q.b); } }
  // b: 3 onaj tko čeka želi odmah uskočiti umjesto računalnog igrača; dok čeka, javljamo mu ima li takvog
  still(c) { if (c.open) c.send({ m: "cekaj", map: this.h.map?.(), fr: this.h.free?.() || "" }); }
  hop() { if (this.up?.open) this.up.send({ m: "hop" }); }
  enter(c, n, f, b = 0) { const why = this.h.join(c.peer, n, f, b), r = why === "back", inn = why === "in"; if (why === "busy") { this.wait.set(c.peer, { c, n, f, b: b > 2 ? this.wait.get(c.peer)?.b || 0 : b }); this.still(c); return; } this.wait.delete(c.peer); if (why && !r && !inn) { c.send({ m: "ne", t: why }); setTimeout(() => c.close(), 400); return; } this.conns.set(c.peer, c); c.send({ m: "ver", v: VER, r: r ? 1 : 0 }); this.h.joined(c.peer, inn ? 2 : r ? b : 0); }
  async host(code, tries = 0, keep = false, tk = "") { // keep: ista soba nakon promjene mape, čekaj da se stari kod oslobodi; tk: isti domaćin nakon ponovnog učitavanja, pa čekanja nema
    await load(); this.isHost = true; const config = await ice(); return new Promise((ok, no) => {
      const p = this.peer = new window.Peer(PRE + code, tk ? { token: tk, config } : { config }), tm = setTimeout(() => { if (keep && tries < 12 && !this.code) { p.destroy(); this.host(code, tries + 4, keep, tk).then(ok, no); } else no(new Error("The room won't open. Check your internet and try again.")); }, 14000); /* nakon promjene mape pokušaj opet i kad istekne vrijeme */
      p.on("open", () => { clearTimeout(tm); this.code = code; ok(code); }); p.on("error", e => { if (e.type === "unavailable-id" && tries < (keep ? 12 : 4)) { clearTimeout(tm); p.destroy(); setTimeout(() => this.host(keep ? code : makeCode(), tries + 1, keep, tk).then(ok, no), keep ? 1200 : 0); } else if (!this.code) { clearTimeout(tm); no(new Error(MSG[e.type] || "The room won't open. Try again.")); } }); p.on("disconnected", () => { if (!p.destroyed) setTimeout(() => !p.destroyed && p.reconnect(), 1500); });
      p.on("connection", c => { const mine = () => this.conns.get(c.peer) === c || this.wait.get(c.peer)?.c === c; /* gost koji se vraća zove novom vezom s istim brojem */ c.on("open", () => this.lane(c, d => { if (d.m === "mv" && this.conns.get(c.peer) === c) this.h.msg(c.peer, d); })); c.on("data", d => { if (!d || typeof d !== "object") return; if (d.m === "bok") return mine() ? this.drop(c.peer) : 0; if (d.m === "tu") { if (this.conns.has(c.peer) || this.wait.has(c.peer)) this.last.set(c.peer, Date.now()); return; } if (this.last.has(c.peer)) this.last.set(c.peer, Date.now()); if (d.m === "hi") { if (d.v !== VER) { const w = newer(d.v), up = w ? this.h.fresh(d.v) : 0; c.send({ m: "ne", t: w ? HOLD : GOLD, v: VER, up }); setTimeout(() => c.close(), 400); return; } if (mine()) return; if (this.conns.has(c.peer) || this.wait.has(c.peer)) this.drop(c.peer); this.enter(c, String(d.n || "Player").slice(0, 14), !!d.f, d.b | 0); } else if (d.m === "hop") { const q = this.wait.get(c.peer); if (q?.c === c) this.enter(c, q.n, q.f, 3); } else if (this.conns.get(c.peer) === c) this.h.msg(c.peer, d); }); const bye = () => { if (mine()) this.drop(c.peer); }; c.on("close", bye); c.on("error", bye); });
    });
  }
  // ---- gost ---- id i tk: isti gost nakon što je preglednik ponovno učitao stranicu, pa ga domaćin prepozna i vrati mu tijelo
  async join(code, name, first, id = "", tk = "") {
    await load(); Object.assign(this, { cd: code, nm: name, f1: first ? 1 : 0 }); const config = await ice(); return new Promise((ok, no) => {
      const p = this.peer = id ? new window.Peer(id, { token: tk, config }) : new window.Peer({ config }), fail = (t, up) => { if (this.code || this.closed) return; this.closed = true; clearTimeout(this.tm); p.destroy(); no(Object.assign(new Error(t), { up })); };
      this.tm = setTimeout(() => fail("Can't reach the host. Is their game still open? If it is, try the same Wi-Fi."), 15000); this.no = fail; this.yes = () => { clearTimeout(this.tm); this.code = code; ok(this.id); };
      p.on("error", e => { if (this.rb) this.bad?.(); else if (!this.wt) fail(MSG[e.type] || "Couldn't connect. Try again."); }); p.on("disconnected", () => setTimeout(() => { if (!p.destroyed && p.disconnected) p.reconnect(); }, 1500));
      p.on("open", i => { this.id = i; if (!this.up && !this.rb) this.call(id ? 2 : 0); });
    });
  }
  // nazovi domaćina. b: 0 prvi put, 1 veza je pukla, 2 stranica je ponovno učitana. Javi 1 kad smo unutra ili čekamo kraj meča, inače razlog ili 0
  call(b) {
    const c = this.up = this.peer.connect(PRE + this.cd, { reliable: true }); let st = 0; return new Promise(ok => {
      if (!c) return ok(0); this.bad = () => ok(0); c.on("open", () => { this.lane(c, d => { if (d.m === "p" && this.up === c && st === 2) this.h.msg("host", d); }); c.send({ m: "hi", n: this.nm, f: this.f1, v: VER, b }); });
      c.on("data", d => {
        if (this.up !== c || !d || typeof d !== "object") return; if (d.m === "tu") { this.last.set("host", Date.now()); return; } if (this.last.has("host")) this.last.set("host", Date.now());
        if (d.m === "bok" && d.r && this.code) { ok(0); this.cut(2e4, "The host left, so the room is closed."); return; }
        if (d.m === "ne" && newer(d.v) && this.h.fresh(d.v, this.cd)) { clearTimeout(this.tm); this.up = null; ok(1); return; }
        if (d.m === "bok" || d.m === "ne") { const t = d.m === "bok" ? "The host closed the room." : /still has the old version/.test(d.t) ? HOLD : d.t; ok(t); return d.m === "bok" && this.code ? this.gone() : this.no(t, d.up || 0); }
        if (d.m === "cekaj") { const nw = !this.wt; st = this.wt = 1; clearTimeout(this.tm); ok(1); this.h.wait?.(d.map, this.cd, !!this.code || b > 0, d.fr, nw); return; }
        if (st < 2) { if (d.m !== "ver" || d.v !== VER) { ok(HOLD); return this.no(HOLD, 0); } /* domaćin još ima staru inačicu */ const was = !!this.code; st = 2; this.wt = 0; this.yes(); ok(1); if (was) this.h.back?.(d); return; }
        this.h.msg("host", d);
      });
      c.on("close", () => { if (this.up !== c) return; ok(0); if (st) this.cut(); else if (!this.rb) this.no("The host closed the room."); });
    });
  }
  // veza je pukla, a domaćin se nije oprostio (poziv, druga aplikacija, druga mreža): zovi ga opet dok se ne javi
  async cut(ms = 9e4, why = "") {
    if (this.closed || this.rb) return; this.rb = 1; this.last.delete("host"); this.h.cut?.(why); const r = await this.again(ms); this.rb = 0; if (this.closed || r === 1) return;
    const t = r || why || "The connection to the room was lost. Join again with the code."; this.code ? this.h.lost(t) : this.no(t);
  }
  async again(ms) {
    const W = m => new Promise(r => setTimeout(r, m)), p = this.peer, hang = () => { const c = this.up; this.up = null; try { c?.close(); } catch { /* već zatvoreno */ } }; let u = Date.now() + ms, n = 0; hang();
    while (!this.closed && !p.destroyed && Date.now() < u) {
      if (document.hidden) { u = Date.now() + ms; await W(600); continue; } // dok je u drugoj aplikaciji, vrijeme stoji
      if (n++ % 3 === 2 && p.open) p.disconnect(); // ni poslužitelj soba se ne javlja: prijavi se ispočetka pod istim brojem
      if (p.disconnected && !p.destroyed) try { p.reconnect(); } catch { /* već se spaja */ } for (let i = 0; i < 25 && !p.open; i++) await W(160);
      if (p.open) { const r = await Promise.race([this.call(1), W(7000)]); if (r) return r; hang(); } await W(900);
    }
    return 0;
  }
  send(d, skip) { if (this.isHost) { for (const [id, c] of this.conns) if (id !== skip && c.open) c.send(d); } else if (this.up?.open) this.up.send(d); }
  to(id, d) { const c = this.conns.get(id); if (c?.open) c.send(d); }
  close() { if (!this.closed) this.hail({ m: "bok" }); this.closed = true; clearInterval(this.iv); removeEventListener("pagehide", this.bye); removeEventListener("pageshow", this.back); this.peer?.destroy(); this.conns.clear(); }
}
