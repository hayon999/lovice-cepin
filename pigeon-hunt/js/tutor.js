// Prva lekcija: ista igra, ista pravila i isti ekran, samo što se korak ne pomakne dok ga igrač ne napravi.
//   A  lovac:  priđi jatu, vikni BOO!, pogodi onoga tko nije poskočio, preuzmi mu tijelo i odleti teti Ruži
//   B  golub:  pojedi mrvicu, poskoči kad lovac vikne, a onda mu sjedni na glavu i najedi se do kraja
// Botovi ovdje samo glume: šeću, viknu kad je red na to i jednom pogode, da se vidi što znače srca.
import * as W from "./world.js";
import { BOO, SWAP, TOP, damp, lerp, wrap } from "./config.js";
import { Rounds, topY } from "./rounds.js";
import { arenas, commonAt, COMMON_N, hitBox, stepBird, stepHunter, r1 } from "./sim.js";

const hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), BIG = 1e6;

export class Lesson extends Rounds {
  first() {
    super.first(); const S = this.S, me = this.opt.me; this.me = me; this.touch = this.opt.touch; this.part = 1; this.cardT = 2.3; this.oops = 0;
    S.les = { n: "", task: b => this.task(b), keys: b => this.keys(b), marks: m => this.marks(m) }; S.cr = []; S.wait = 0; S.ph = "hide"; S.pe = this.ft = BIG; for (const id in S.players) S.players[id].cd.boo = 0; this.go("walk");
  }
  go(n) { const S = this.S; if (S.les.n === n && this.t0 !== undefined) return; S.les.n = n; this.t0 = S.t; if (n === "head") S.cr = S.cr.filter(q => q.e); }
  // golub je u prvom dijelu Percy, u drugom igrač
  mine() { return this.S.players[this.pid].pl === this.me; }
  who() { return this.seat(this.me); }

  // ---------------- što piše na ekranu ----------------
  task(b) {
    const S = this.S, T = this.touch, F = S.fin, hp = n => `<em class="hp">${Array.from({ length: 3 }, (_, i) => `<i class="${i < n ? "" : "o"}"></i>`).join("")}</em>`;
    switch (S.les.n) {
      case "walk": return ["👟", "Walk to the pigeons", T ? "Left thumb walks, right thumb looks" : "W A S D walks, the mouse looks"];
      case "boo": return ["📣", "One of them is Percy", "Shout BOO! Real pigeons jump"];
      case "wait": return ["👀", "Who didn't jump?", "Real pigeons jump at once"];
      case "shoot": return ["🎯", "Percy didn't jump. Shoot!", "The hit puts you in Percy's body"];
      case "fly": { const b = this.bird(); return ["💌", "Fly to Aunt Rose!", `<em class="hp">${"<i></i>".repeat(Math.max(1, S.hp))}</em>${S.hp > 1 ? T ? "Just steer. The wings do the rest" : "Steer with the mouse" : "Last heart! Don't get hit"}`, F ? `${Math.max(0, Math.round(hyp(b, F) - 2.8))}<small>m</small>` : ""]; }
      case "eat": return ["🥨", S.eat ? S.eat > 1 ? "One more crumb" : "Eat the next crumb" : "Eat the golden crumbs", `${hp(S.eat)}${S.eat ? "Every crumb is a heart" : T ? "Left thumb walks" : "W A S D walks"}`];
      case "hop": return ["🐦", "They shouted BOO! Hop!", "Real pigeons jump at once, so jump with them"];
      case "head": return ["🎩", "Now sit on a hunter's head!", T ? "Walk up to one, then press SIT" : "Walk up to one, then click"];
      case "top": { const n = S.players[S.hat?.id]?.name || "them"; return ["🤫", `You're on ${n}'s head!`, `${hp(S.eat)}Everyone sees it except ${n}`]; }
    }
    return null;
  }
  keys() { const n = this.S.les.n; return n === "head" ? null : n === "walk" ? [["W A S D", "Walk", 0], ["Mouse", "Look", 0]] : n === "boo" ? [["Space", "BOO!", 0, "hot"]] : n === "shoot" ? [["Click", "Shoot", 0, "hot"]] : n === "fly" ? [["Space", "Faster", 0]] : n === "hop" ? [["Space", "Hop", 0, "hot"]] : []; }
  marks(m) { const S = this.S, c = S.circ, b = this.bird(); if (S.les.n === "walk" && c) m("les", "zona", "Over here", b.x, b.y + 1.6, b.z, 1); if (S.les.n === "shoot") m("les", "golub", "Percy", b.x, b.y, b.z, 1); const h = S.les.n === "head" && this.P[this.near()]; if (h && hyp(h, b) > TOP.r) m("les", "zona", "Sit up here!", h.x, h.y + topY(S) + .5, h.z, 1); }

  // ---------------- pravila su ista, samo je sve namješteno da uspije ----------------
  group() { return null; }
  // lovac najbliži golubu
  near() { const b = this.bird(); return this.hunters().sort((x, y) => hyp(this.P[x], b) - hyp(this.P[y], b))[0]; }
  // skok na glavu: dok sjedi, svake dvije sekunde jedno srce; tko siđe prerano, može odmah opet
  mount(id) { super.mount(id); if (this.S.hat) this.go("top"); }
  off(how) { super.off(how); this.hatT = 0; if (this.S.les.n === "top") this.go("head"); }
  crumbs(c, b, near) { super.crumbs(c, b, near); if (this.part === 1) this.S.cr = []; }
  wrongBird(id, i) { const S = this.S, o = {}; if (S.ph !== "hide" || !(i >= 0 && i < COMMON_N) || commonAt(i, S.t, S.away, o) === 2) return; S.away[i] = { a: S.t, b: S.t + 90, k: 1 }; this.emit({ k: "krivi", id, x: r1(o.x), y: r1(o.y + .3), z: r1(o.z) }); this.scatter(o.x, o.z, 1.7, 0, 1); }
  steal(by, how) { const S = this.S, bot = S.players[by]?.bot; if (this.part === 2 || S.ph === "race" && !this.hit || bot && !this.hit) return false; if (S.ph === "race") return super.steal(by, how); const ok = super.steal(by, how); if (ok && S.fin) { S.fin.u = S.pe = S.t + BIG; this.go("fly"); } return ok; }
  pick() { return { pl: this.me, why: "les" }; }
  chase(how, by) { if (this.part === 2) return this.done(); return super.chase(how, by); }
  clue() { this.ring = null; }
  boo(id) { super.boo(id); const S = this.S; if (id === this.who()) { S.players[id].cd.boo = r1(S.t + 1.6); if (this.bw) { this.go("wait"); S.slow = { k: .34, u: r1(S.t + BOO.w + BOO.hop + .1) }; } } }
  busted(b) { super.busted(b); const S = this.S; if (this.part === 1) { if (S.red) S.red.u = S.t + BIG; this.go("shoot"); } else { S.slow = null; this.oops++; this.booT = S.t + 3; this.go("eat"); } }
  begin(sw) { super.begin(sw); const S = this.S; if (this.t0 !== undefined && S.round > 1) { this.part = 2; this.crumbs(S.circ, this.bird(), 3); this.S.les.n = "card"; } }
  open6() { super.open6(); this.S.pe = this.S.t + BIG; if (this.part === 2) this.go("eat"); }
  done() { const S = this.S; S.ph = "les"; S.wait = 0; S.slow = null; S.les.n = "end"; this.emit({ k: "lekcija" }); }

  update(dt) {
    super.update(dt); const S = this.S, t = S.t, L = S.les, me = this.who(), p = this.P[me], b = this.bird(); if (!this.full && (S.ph === "hide" || S.ph === "race")) S.pe = Math.max(S.pe, t + 99);
    if (this.part === 1) {
      if (S.ph === "hide" && L.n === "walk" && S.circ && hyp(p, b) < BOO.r - 1.4) this.go("boo"); if (S.ph === "hide" && L.n === "boo" && hyp(p, b) > BOO.r - .2) this.go("walk");
      if (S.ph === "hide" && L.n === "wait" && !this.bw) this.go("boo");
      // jednom ga pogode, da nauči što su srca
      if (S.ph === "race" && L.n === "fly" && !this.hitN && this.mine()) { const F = S.fin, d = hyp(b, F); this.d0 = Math.max(this.d0 || 0, d); if (d < this.d0 * .55) { const id = this.hunters().sort((x, y) => hyp(this.P[x], b) - hyp(this.P[y], b))[0]; this.hitN = 1; this.hit = 1; S.safe = 0; S.hp = Math.max(2, S.hp); super.steal(id, "metak"); this.hit = 0; } }
      if (S.ph === "res") L.n = "res";
    } else if (S.ph === "hide") {
      // nakon prve mrvice lovac vikne, a vrijeme gotovo stane dok igrač ne poskoči
      if (L.n === "eat" && S.eat > 0 && this.oops < 2 && !this.hopped) { this.booT ??= t + 1.2; const id = this.hunters().filter(h => !(this.P[h].fall > 0)).sort((x, y) => hyp(this.P[x], b) - hyp(this.P[y], b))[0]; if (t > this.booT && id && hyp(this.P[id], b) < BOO.r - .8) { for (const k in S.players) S.players[k].cd.boo = 0; super.boo(id); if (this.bw) { this.frz = t + BOO.w + .22; this.go("hop"); } } }
      if (L.n === "eat" && this.oops > 1) this.go("head");
      if (L.n === "hop") { if (!this.bw) { S.slow = null; if (t - this.t0 > 0 && !S.red) { this.hopped = 1; this.go("head"); this.emit({ k: "les", t: "hop" }); } } else if (this.frz && t > this.frz) { S.slow = { k: .08, u: this.bw.u }; this.frz = 0; } }
    }
  }
  // Percy sjedi i kljuca; u drugom dijelu golub je igrač
  birdBot(p, dt) { const S = this.S; if (S.ph === "race" || S.ph === "res") return super.birdBot(p, dt); p.pw = (p.pw || 0) + dt; stepBird(p, { yaw: p.yaw, pitch: 0, fwd: false, brake: p.pw % 2.6 < 1.6, up: false, boost: false }, dt, S.ev); }
  // lovci botovi šeću oko jata; ne pucaju
  seekBot(id, dt) {
    const S = this.S, p = this.P[id], B = this.br[id], t = S.t, R = Math.random, c = arenas(S.q)[S.ar], b = this.bird(), f = this.part === 2 ? b : c, r = this.part === 2 ? 3.9 : 9; p.q = 0; p.aim = 0; if (S.ph !== "hide" || S.wait || p.fall > 0 || p.launch) { stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev); return; }
    if (!B.go || t > B.gu || Math.hypot(B.go.x - p.x, B.go.z - p.z) < .7) { for (let k = 0; k < 12; k++) { const a = R() * 6.283, x = f.x + Math.cos(a) * (r + R() * 1.6), z = f.z + Math.sin(a) * (r + R() * 1.6), d = Math.hypot(x - p.x, z - p.z); if (Math.hypot(x - c.x, z - c.z) > SWAP.r + 1 || hitBox(x, .3, z) || d > 9 || W.ray(p.x, p.y + .9, p.z, (x - p.x) / d, 0, (z - p.z) / d, d) < d - .2) continue; B.go = { x, z }; break; } B.go ??= { x: p.x, z: p.z }; B.gu = t + 3 + R() * 3; }
    // nakon prve mrvice najbliži lovac priđe da vikne
    const first = this.part === 2 && this.near() === id, hd = first && S.les.n === "head", nr = hd || first && S.eat > 0 && !this.hopped && this.oops < 2 && S.les.n !== "top"; if (nr) { const d = hyp(p, b) || 1, k = Math.min(d, hd ? 3.1 : 3.4) / d; B.go = { x: b.x + (p.x - b.x) * k, z: b.z + (p.z - b.z) * k }; B.gu = t + .5; } // na čiju glavu treba skočiti, taj stoji i gleda na drugu stranu
    const face = this.part === 2 && hyp(p, b) < 6.5 && S.hat?.id !== id || L_stop(B, t), mv = Math.atan2(-(B.go.x - p.x), -(B.go.z - p.z)), yaw = hd && hyp(p, b) < 4 ? Math.atan2(-(p.x - b.x), -(p.z - b.z)) : face ? Math.atan2(-(f.x - p.x), -(f.z - p.z)) : mv, go = Math.hypot(B.go.x - p.x, B.go.z - p.z) > .7 ? nr ? .85 : .42 : 0; p.yaw = wrap(p.yaw + wrap(yaw - p.yaw) * damp(4, dt)); p.pitch = lerp(p.pitch || 0, -.14, damp(4, dt)); const df = wrap(mv - p.yaw); stepHunter(p, { yaw: p.yaw, f: go * Math.cos(df), r: -go * Math.sin(df), sprint: false, aim: 0 }, dt, S.ev);
  }
}
const L_stop = (B, t) => t % 5 > 3.4;
