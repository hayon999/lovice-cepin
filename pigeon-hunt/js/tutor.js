// Prva lekcija: ista igra, ista pravila i isti ekran, samo što se korak ne pomakne dok ga igrač ne napravi.
//   A  lovac:  pucaj na slijepo (tri kriva ostanu bez perja), vikni BOO!, pogodi onoga tko nije poskočio (pero), baci se na njega
//              (tijelo) i odleti teti Ruži;
//              na pola puta jedan lovac nanišani, a vrijeme stane dok se golub ne okrene oko sebe
//   B  golub:  pojedi mrvicu, poskoči kad lovac vikne, ukradi mu perec s leđa, a onda mu sjedni na glavu i najedi se do kraja
// Botovi ovdje samo glume: šeću, viknu kad je red na to i jednom zapucaju.
import * as W from "./world.js";
import { BOO, ROLL, SWAP, TOP, TYPES, clamp, damp, lerp, wrap } from "./config.js";
import { Rounds, topY } from "./rounds.js";
import { EYE, BR, arenas, next4, commonAt, COMMON_N, floorAt, hitBox, rlen, stepBird, stepHunter, wetAt, birdFloor, strollOk, route, r1 } from "./sim.js";

const hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), BIG = 1e6, AIM = 1; // AIM: koliko traje nišanjenje u lekciji
const dots = (n, of = ROLL.max) => `<em class="rl">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? "" : "o"}"></i>`).join("")}</em>`;

// koliko krošnji smeta pogledu oko trga
const shade = (q, a) => { const c = arenas(q)[a]; let s = 0; for (const o of W.crowns) { const d = Math.max(0, Math.hypot(o.x - c.x, o.z - c.z) - o.r); if (d < 15 && o.y - o.r < 5) s += (1 - d / 15) * o.r; } return s; };

export class Lesson extends Rounds {
  land1() { }
  first() {
    { // trg i susjed s najviše neba: kamera u tečaju ne smije zapeti u granama
      const L = W.QUARTERS.flatMap((_, q) => arenas(q).map((_, a) => { const N = next4(q, a).map(k => shade(k.q, k.a)).sort((x, y) => x - y); return [q, a, shade(q, a) + (N.length > 1 ? N[0] * 1.5 : 1e6)]; })).sort((x, y) => x[2] - y[2]); if (L.length && !this.opt.at) this.opt = { ...this.opt, at: L[this.opt.rnd ?? Math.random() * Math.min(3, L.length) | 0].slice(0, 2) };
    }
    super.first(); const S = this.S, me = this.opt.me; this.me = me; this.touch = this.opt.touch; this.part = 1; this.cardT = 1.7; this.oops = 0;
    S.les = { n: "", task: b => this.task(b), keys: b => this.keys(b), marks: m => this.marks(m) }; S.cr = []; S.wait = 0; S.ph = "hide"; S.pe = this.ft = BIG; for (const id in S.players) S.players[id].cd.boo = 0; this.wn = this.wt = 0; this.near1(); this.go("try");
  }
  // igrač počinje usred jata, nekoliko koraka od Percyja, okrenut onamo gdje je golubova najviše; Percy mu nije baš ispred nišana, da ga prvi metak ne pogodi slučajno
  near1() {
    const p = this.P[this.who()], b = this.bird(), y0 = b.y - BR, L = [], o = {}; let top = -99; for (let i = 0; i < COMMON_N; i++) if (commonAt(i, this.S.t + 1, this.S.away, o) === 0) L.push([o.x, o.z]);
    for (const r of [6, 5.4, 6.6]) for (let k = 0; k < 24; k++) {
      const a = k * .2618, x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r, y = floorAt(x, z, y0 + 1), w = Math.atan2(-(b.x - x), -(b.z - z)); if (Math.abs(y - y0) > .3 || hitBox(x, y + .3, z) || wetAt(x, z) || !W.sees({ x, y: y + EYE, z }, { x: b.x, y: b.y + .1, z: b.z })) continue;
      let wall = 0; for (let q = 0; q < 8; q++) if (W.ray(x, y + 1.2, z, Math.sin(q * .785), 0, Math.cos(q * .785), 2.6) < 2.5) wall += 3; // zid ne smije zakloniti pola slike
      for (const g of [.34, -.34]) { let n = -wall; for (const [X, Z] of L) { const d = Math.hypot(X - x, Z - z), u = Math.abs(wrap(Math.atan2(-(X - x), -(Z - z)) - w - g)); if (d < 1.5) n -= 1; else if (d < 12 && u < .62) n += d < 8 ? 1.3 : 1; if (d < 12 && u < .05) n += .6; } if (n > top) { top = n; Object.assign(p, { x: r1(x), y: y + .02, z: r1(z), yaw: wrap(w + g), pitch: -.17 }); } }
    }
  }
  go(n) { const S = this.S; if (S.les.n === n && this.t0 !== undefined) return; S.les.n = n; this.t0 = S.t; if (n === "steal" || n === "head") S.cr = S.cr.filter(q => q.e); S.les.pz = n === "steal" ? 1 : 0; }
  fav(L) { return L.map(k => [k, shade(k.q, k.a)]).sort((x, y) => x[1] - y[1])[0][0]; }
  // golub je u prvom dijelu Percy, u drugom igrač
  mine() { return this.S.players[this.pid].pl === this.me; }
  who() { return this.seat(this.me); }

  // ---------------- što piše na ekranu ----------------
  task(b) {
    const S = this.S, T = this.touch, F = S.fin;
    switch (S.les.n) {
      case "try": return ["🎯", "One of these is Percy. Shoot!", ["Just guess. It costs nothing", "It points at Percy! Shoot that way", "Follow the arrows to Percy", "So close! Follow the arrows"][Math.min(3, this.wn)], undefined, 1];
      case "boo": return ["📣", "There's a faster way: BOO!", "Real pigeons jump. Percy won't"];
      case "wait": return ["👀", "Who didn't jump?", "Real pigeons jump at once"];
      case "shoot": return ["🎯", "Percy didn't jump. Shoot!", "One hit and Percy has to fly"];
      case "again": return ["🤲", "Now dive at Percy!", "Catch the pigeon and you become it"];
      case "fly": return ["💌", "Fly to Aunt Rose!", this.rolled ? `${dots(0, 1)}Crumbs give you rolls` : T ? "Just steer. The wings do the rest" : "Steer with the mouse", F ? `${Math.max(0, Math.round(hyp(this.bird(), F) - 2.8))}<small>m</small>` : ""];
      case "roll": return S.les.now ? ["🌀", T ? "Now! Press ROLL!" : "Now! Press Space!", "Roll, and the bullet misses you"] : ["🎯", `${S.players[this.sh]?.name || "Somebody"} is aiming at you!`, "Wait until the ring closes"];
      case "eat": return ["🟡", S.eat ? "Yum!" : "Eat the golden crumb", `${dots(ROLL.base + S.eat)}${S.eat ? "That's one more roll" : T ? "Left thumb walks" : "W A S D walks"}`];
      case "hop": return ["🐦", "They shouted BOO! Hop!", "Real pigeons jump at once"];
      case "steal": { const n = S.players[this.near()]?.name || "Someone"; return ["🥨", `Steal ${n}'s pretzel!`, `${dots(ROLL.base + S.eat)}Sneak up from behind`]; }
      case "head": return ["🎩", "Now sit on a hunter's head!", T ? "Walk up to one, then press SIT" : "Walk up to one, then click"];
      case "top": { const n = S.players[S.hat?.id]?.name || "them"; return ["🤫", `You're on ${n}'s head!`, `${dots(ROLL.base + S.eat)}Everyone sees it except ${n}`]; }
    }
    return null;
  }
  keys() { const L = this.S.les, n = L.n; return n === "head" ? null : n === "try" ? [["Click", "Shoot", 0, "hot"], ...(this.touch ? [] : [["Mouse", "Look", 0]])] : n === "boo" ? [["Space", "BOO!", 0, "hot"]] : n === "shoot" ? [["Click", "Shoot", 0, "hot"]] : n === "again" ? [["Space", "Dive!", 0, "hot"]] : n === "roll" ? [["Space", "Roll", L.now ? 0 : 1, L.now ? "hot" : "w"]] : n === "hop" ? [["Space", "Hop", 0, "hot"]] : []; }
  marks(m) { const S = this.S, b = this.bird(), n = S.les.n; if (n === "shoot" || n === "again") m("les", "golub", "Percy", b.x, b.y, b.z, 1); const h = (n === "head" || n === "steal") && this.P[this.near()]; if (h && n === "steal") m("pz", "pz", "", h.x, h.y + 2.3, h.z, 0); else if (h && hyp(h, b) > TOP.r) m("les", "zona", "Sit up here!", h.x, h.y + topY(S) + .5, h.z, 1); }

  // ---------------- pravila su ista, samo je sve namješteno da uspije ----------------
  group() { return null; }
  // lovac najbliži golubu
  near() { const b = this.bird(); return this.hunters().sort((x, y) => hyp(this.P[x], b) - hyp(this.P[y], b))[0]; }
  // skok na glavu: dok sjedi, svake dvije sekunde jedna mrvica; tko siđe prerano, može odmah opet
  mount(id) { super.mount(id); if (this.S.hat) this.go("top"); }
  off(how) { super.off(how); this.hatT = 0; if (this.S.les.n === "top") this.go("head"); }
  // u lekciji je na tlu samo jedna mrvica, par koraka daleko
  crumbs(c, b, near) {
    if (this.part !== 1) for (let k = 0; k < 60; k++) { const L = [], a = this.R() * 6.283; let x = b.x, z = b.z; for (let i = 0; i < 1; i++) { const u = a; x -= Math.sin(u) * 2.4; z -= Math.cos(u) * 2.4; const y = birdFloor({ x, y: b.y + .6, z }); if (Math.abs(y - b.y) > .5 || c && Math.hypot(x - c.x, z - c.z) > c.r - 1.3 /* izvan kruga golub ne može */ || hitBox(x, y + .1, z) || wetAt(x, z) || !strollOk(L.at(-1) || b, { x, z }, b.y)) break; L.push({ x: r1(x), y: r1(y), z: r1(z), e: 0 }); } if (L.length) { this.S.cr = L; return; } }
    super.crumbs(c, b, near); if (this.part === 1) this.S.cr = [];
  }
  wrongBird(id, i) { const S = this.S, o = {}; if (S.ph !== "hide" || !(i >= 0 && i < COMMON_N) || commonAt(i, S.t, S.away, o) === 2) return; S.away[i] = { a: S.t, b: S.t + 90, k: 1 }; const h = this.P[id]; if (++this.wn === 3) this.wt = S.t; this.emit({ k: "krivi", id, i, x: r1(o.x), y: r1(o.y + .3), z: r1(o.z), w: r1(o.yaw), s: [r1(h.x), r1(h.z)], pt: this.tells(id, o, 1) }); }
  // pogađa samo igrač: prvi pogodak je pero, drugi tijelo; vremena ima koliko hoće
  steal(by, how) {
    const S = this.S, first = S.ph === "hide"; if (this.part === 2 || by !== this.who() || this.mine() || !super.steal(by, how)) return false; S.fin.u = S.pe = S.t + BIG;
    if (first) { this.gp = {}; S.safe = r1(S.t + .7); this.at = null; this.go("again"); } else { this.d0 = hyp(this.bird(), S.fin); this.stand(); this.go("fly"); } return true;
  }
  pick() { return { pl: this.me, why: "les" }; }
  chase(how, by) { if (this.part === 2) return this.done(); return super.chase(how, by); }
  clue() { this.ring = null; }
  boo(id) { this.booR = this.part === 1 ? Math.max(BOO.r, hyp(this.P[id], this.bird()) + 1.5) : 0; /* povik uvijek dopre do Percyja */ super.boo(id); const S = this.S; if (id === this.who()) { S.players[id].cd.boo = r1(S.t + 1.6); if (this.bw) { this.go("wait"); S.slow = { k: .34, u: r1(S.t + BOO.w + BOO.hop + .1) }; } } }
  busted(b) { super.busted(b); const S = this.S; if (this.part === 1) { if (S.red) S.red.u = S.t + BIG; this.go("shoot"); } else { S.slow = null; this.oops++; this.booT = S.t + 3; this.go("eat"); } }
  begin(sw) { super.begin(sw); const S = this.S; if (this.t0 !== undefined && S.round > 1) { this.part = 2; this.crumbs(S.circ, this.bird(), 3); this.S.les.n = "card"; } }
  open6() { super.open6(); this.S.pe = this.S.t + BIG; if (this.part === 2) this.go("eat"); }
  done() { const S = this.S; S.ph = "les"; S.wait = 0; S.slow = null; S.les.n = "end"; this.emit({ k: "lekcija" }); }

  // ---------------- okret: lovac čeka na pola puta i nanišani ----------------
  stand() {
    const S = this.S, P = S.fin.P, L = rlen(P), id = this.sh = this.hunters().find(k => k !== this.who() && !(this.P[k].fall > 0)) || this.hunters()[0], h = this.P[id];
    for (const f of [.52, .46, .58, .4, .64]) {
      let s = L * f, i = 1, n; while (n = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) || .01, s > n && i < P.length - 1) { s -= n; i++; } const u = (P[i][0] - P[i - 1][0]) / n, v = (P[i][1] - P[i - 1][1]) / n, X = P[i - 1][0] + u * s, Z = P[i - 1][1] + v * s;
      for (const o of [3.6, -3.6, 2.6, -2.6, 5, -5]) { const x = X - v * o, z = Z + u * o, y = floorAt(x, z, 1.2); if (hitBox(x, y + .3, z) || wetAt(x, z) || !W.sees({ x, y: y + EYE, z }, { x: X - u * 13, y: 2.8, z: Z - v * 13 })) continue; Object.assign(h, { x: r1(x), y: y + .02, z: r1(z), yaw: Math.atan2(u, v), pitch: 0, vx: 0, vy: 0, vz: 0, ground: true, launch: null, ride: null, fall: 0, mob: 0, up: 0, stun: 0 }); return; }
    }
  }
  roll(side) {
    const S = this.S, L = S.les, n = L.n; if (this.part !== 1 || !this.mine()) return false; if (n !== "roll") { if (!this.rolled) S.rl = 2; return super.roll(side); } // prije vježbe se smije okretati koliko hoće
    if (!L.now && this.tb - S.t > ROLL.s * .8) { this.emit({ k: "les", t: "rano" }); return false; } S.rl = 1; S.slow = null; this.dsh = 0; if (!super.roll(side)) return false;
    const id = this.sh, p = this.P[id], b = this.bird(), role = S.players[id].role, w = TYPES[role].weapon, y = p.y + EYE, t = Math.hypot(b.x - p.x, b.y - y, b.z - p.z) / w.speed, X = b.x + b.vx * t - p.x, Y = b.y + b.vy * t - y, Z = b.z + b.vz * t - p.z, h = Math.hypot(X, Y, Z) || 1, d = [X / h, Y / h, Z / h];
    this.rolled = 1; L.now = 0; L.aim = null; this.sh = null; this.emit({ k: "pucanj", id, w: role, o: [r1(p.x + d[0] * .7), r1(y - .1), r1(p.z + d[2] * .7)], d }); this.go("fly"); return true;
  }

  update(dt) {
    super.update(dt); const S = this.S, t = S.t, L = S.les, me = this.who(), p = this.P[me], b = this.bird(); if (!this.full && (S.ph === "hide" || S.ph === "race")) S.pe = Math.max(S.pe, t + 99);
    if (this.part === 1) {
      if (S.ph === "hide" && L.n === "try" && (this.wn > 2 && t > this.wt + 1.2 || t > this.t0 + 30)) this.go("boo");
      if (S.ph === "hide" && L.n === "wait" && !this.bw) this.go("boo");
      if (S.ph === "race" && L.n === "fly" && this.sh && t > this.t0 + 1.2) { // vidi ga ispred sebe, ili ga upravo prolazi
        const h = this.P[this.sh], x = h.x - b.x, z = h.z - b.z; if (Math.hypot(x, z) < 19 && W.sees({ x: h.x, y: h.y + EYE, z: h.z }, b) || -(x * Math.sin(b.yaw) + z * Math.cos(b.yaw)) < 8 && hyp(b, S.fin) < this.d0 * .7 || hyp(b, S.fin) < this.d0 * .4) { this.tb = t + AIM; S.safe = Math.min(S.safe, r1(t)); this.go("roll"); S.slow = { k: .5, u: t + BIG }; this.emit({ k: "cilja", id: this.sh, d: AIM, x: r1(h.x), y: r1(h.y + EYE), z: r1(h.z), f: 0 }); }
      }
      if (L.n === "roll") { const w = this.tb - t; L.aim = { id: this.sh, k: clamp(w / AIM, 0, 1) }; if (!L.now && w < .08) { L.now = 1; S.slow = { k: .03, u: t + BIG }; } } // krug se stisnuo: vrijeme čeka da se okrene
      if (S.ph === "res") L.n = "res";
    } else if (S.ph === "hide") {
      // nakon prve mrvice lovac vikne, a vrijeme gotovo stane dok igrač ne poskoči
      if (L.n === "eat" && S.eat > 0 && this.oops < 2 && !this.hopOk) { this.booT ??= t + 1.2; const id = this.hunters().filter(h => !(this.P[h].fall > 0)).sort((x, y) => hyp(this.P[x], b) - hyp(this.P[y], b))[0]; if (t > this.booT && id && hyp(this.P[id], b) < BOO.r - .8) { for (const k in S.players) S.players[k].cd.boo = 0; super.boo(id); if (this.bw) { this.frz = t + BOO.w + .22; this.go("hop"); } } }
      if (L.n === "eat" && S.eat > 0 && t > this.booT + 9) this.hopOk = 1; // nitko nije stigao viknuti: dalje bez poskoka
      if (L.n === "eat" && (this.oops > 1 || this.hopOk)) this.go("steal"); if (L.n === "steal" && S.pz) { this.stT ??= t + 1.5; if (t > this.stT) { S.sus = null; this.go("head"); } }
      if (L.n === "hop") { if (!this.bw) { S.slow = null; if (t - this.t0 > 0 && !S.red) { this.hopOk = 1; this.go("steal"); this.emit({ k: "les", t: "hop" }); } } else if (this.frz && t > this.frz) { S.slow = { k: .08, u: this.bw.u }; this.frz = 0; } }
    }
  }
  // Percy sjedi i kljuca; poslije prvog pogotka zaleprša nad glavama i čeka drugi, sve niže i sve mirnije
  birdBot(p, dt) {
    const S = this.S, t = S.t; if (S.ph === "race" && this.part === 1) {
      const C = this.at ??= { x: p.x, y: Math.max(.4, p.y), z: p.z, t }, h = this.P[this.who()], u = t - C.t, k = Math.max(.2, 1 - u / 14), a = Math.atan2(h.x - C.x, h.z - C.z), s = Math.sin(u * 1.25) * 2.3 * k, g = [C.x - Math.sin(a) * 1.2 + Math.cos(a) * s, C.y + .9 + 1.7 * k * Math.min(1, u * 1.6) + Math.sin(u * 2.3) * .22, C.z - Math.cos(a) * 1.2 - Math.sin(a) * s], q = Math.min(1, dt * 5);
      const o = [p.x, p.y, p.z]; p.x += (g[0] - p.x) * q; p.y += (g[1] - p.y) * q; p.z += (g[2] - p.z) * q; p.vx = (p.x - o[0]) / dt; p.vy = (p.y - o[1]) / dt; p.vz = (p.z - o[2]) / dt; p.sp = 5; p.perched = p.act = 0; p.pitch = .25; const y = Math.atan2(-p.vx, -p.vz), w = wrap(y - p.yaw); if (Math.hypot(p.vx, p.vz) > .4) p.yaw = wrap(p.yaw + w * Math.min(1, dt * 4)); p.bank = lerp(p.bank || 0, clamp(w, -.6, .6), Math.min(1, dt * 5)); return;
    }
    if (S.ph === "race" || S.ph === "res") return super.birdBot(p, dt); p.pw = (p.pw || 0) + dt; stepBird(p, { yaw: p.yaw, pitch: 0, fwd: false, brake: p.pw % 2.6 < 1.6, up: false, boost: false }, dt, S.ev);
  }
  // u potjeri samo trče; onaj tko čeka na putu stoji i gleda u goluba
  chaseBot(id, dt) {
    const S = this.S, p = this.P[id], b = this.bird(), B = this.br[id]; if (B) { B.cl = B.lt = BIG; B.wu = null; } if (this.sh !== id || !this.mine()) return super.chaseBot(id, dt);
    p.yaw = wrap(p.yaw + wrap(Math.atan2(-(b.x - p.x), -(b.z - p.z)) - p.yaw) * damp(9, dt)); p.pitch = lerp(p.pitch || 0, Math.atan2(b.y - p.y - EYE, hyp(b, p)), damp(9, dt)); stepHunter(p, { yaw: p.yaw, f: 0, r: 0, sprint: false, aim: 1 }, dt, S.ev); p.aim = S.les.n === "roll" ? 1 : 0;
  }
  // lovci botovi šeću oko jata; ne pucaju
  seekBot(id, dt) {
    const S = this.S, p = this.P[id], B = this.br[id], t = S.t, R = Math.random, c = arenas(S.q)[S.ar], b = this.bird(), f = this.part === 2 ? b : c, r = this.part === 2 ? 3.9 : 9; p.q = 0; p.aim = 0; p.nv = 2; if (S.ph !== "hide" || S.wait || p.fall > 0 || p.launch) { stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev); return; }
    if (!B.go || t > B.gu || Math.hypot(B.go.x - p.x, B.go.z - p.z) < .7) { for (let k = 0; k < 12; k++) { const a = R() * 6.283, x = f.x + Math.cos(a) * (r + R() * 1.6), z = f.z + Math.sin(a) * (r + R() * 1.6), d = Math.hypot(x - p.x, z - p.z); if (Math.hypot(x - c.x, z - c.z) > SWAP.r + 1 || hitBox(x, .3, z) || d > 9 || W.ray(p.x, p.y + .9, p.z, (x - p.x) / d, 0, (z - p.z) / d, d) < d - .2) continue; B.go = { x, z }; break; } B.go ??= { x: p.x, z: p.z }; B.gu = t + 3 + R() * 3; }
    // nakon prve mrvice najbliži lovac priđe da vikne
    const first = this.part === 2 && this.near() === id, hd = first && (S.les.n === "head" || S.les.n === "steal"), nr = hd || first && S.eat > 0 && !this.hopOk && this.oops < 2 && S.les.n !== "top"; if (nr) { const d = hyp(p, b) || 1, k = Math.min(d, S.les.n === "steal" ? 4.6 : hd ? 3.1 : 3.4) / d; B.go = { x: b.x + (p.x - b.x) * k, z: b.z + (p.z - b.z) * k }; B.gu = t + .5;
      if (hd && t > (B.cp || 0)) { B.cp = t + .5; B.alt = null; if (!strollOk(b, p, b.y)) for (let i = 1; i < 16 && !B.alt; i++) { const a = Math.atan2(p.z - b.z, p.x - b.x) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .4, q = { x: b.x + Math.cos(a) * 3.6, z: b.z + Math.sin(a) * 3.6 }; if (!hitBox(q.x, .3, q.z) && !wetAt(q.x, q.z) && strollOk(b, q, b.y)) B.alt = q; } } if (hd && B.alt) B.go = B.alt; /* između njega i goluba je štand: stane onamo kamo se može doći */ } // na čiju glavu treba skočiti, taj stoji i gleda na drugu stranu
    // štand na putu obiđe: ravno bi zapeo i lekcija bi stala
    let to = B.go; if (nr) { if (t > (B.rp || 0)) { B.rp = t + .5; B.path = hyp(to, p) < 1 ? [] : route(p.x, p.z, to.x, to.z).slice(1); } while (B.path.length > 1 && Math.hypot(B.path[0][0] - p.x, B.path[0][1] - p.z) < .9) B.path.shift(); if (B.path.length) to = { x: B.path[0][0], z: B.path[0][1] }; }
    const face = this.part === 2 && hyp(p, b) < 6.5 && S.hat?.id !== id || L_stop(B, t), mv = Math.atan2(-(to.x - p.x), -(to.z - p.z)), yaw = hd && hyp(p, b) < (S.les.n === "steal" ? 7 : 4) ? Math.atan2(-(p.x - b.x), -(p.z - b.z)) : face ? Math.atan2(-(f.x - p.x), -(f.z - p.z)) : mv, go = Math.hypot(B.go.x - p.x, B.go.z - p.z) > .7 ? nr ? .85 : .42 : 0; p.yaw = wrap(p.yaw + wrap(yaw - p.yaw) * damp(4, dt)); p.pitch = lerp(p.pitch || 0, -.14, damp(4, dt)); B.sl = go && Math.hypot(p.vx || 0, p.vz || 0) < .5 ? (B.sl || 0) + dt : 0; if (B.sl > .4) { B.sl = 0; B.sd = { u: t + .8, k: B.sd && t - B.sd.u < 1.5 ? -B.sd.k : R() < .5 ? 1.25 : -1.25 }; } // deblo ili stup: korak u stranu
    const df = wrap(mv + (B.sd && t < B.sd.u ? B.sd.k : 0) - p.yaw); stepHunter(p, { yaw: p.yaw, f: go * Math.cos(df), r: -go * Math.sin(df), sprint: false, aim: 0 }, dt, S.ev);
  }
}
const L_stop = (B, t) => t % 5 > 3.4;
