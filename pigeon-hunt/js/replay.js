// Isječci: pamti zadnjih 15 sekundi, bira najbolje trenutke i crta ih okomito (9:16) za spremanje.
import * as THREE from "three";
import { clamp, lerp, wrap, TYPES } from "./config.js";
import { ray, sees, crownBetween, inCrown, ruzaSpots } from "./world.js";
const KEEP = 15, GAP = .05, PRE = 4.4, POST = 1.4, pre = type => type === "kraj" ? PRE : type === "kriva" ? 3.2 : type === "izmet" ? 1.9 : 1.5; // poanta je najkasnije 1,5 s od početka isječka
const COPY = ["ruza", "carry", "drop", "zones", "letter", "dud", "gad", "dead", "dec", "ev", "away", "slip", "cooAt", "inv", "safe", "lives", "done", "round", "caps", "q", "q0", "qt", "bread", "two", "lim", "po", "fan", "loaf", "flour", "boo", "mode", "ar", "ar0", "rd", "sw", "door"];

// ---------------- pamćenje ----------------
let snaps = [], evs = [], best = {}, pend = {}, light = null, lightAt = 0, names = {}, birdName = "Pigeon", dress = "Buck";
export function recStart(S, pid) { snaps = []; evs = []; best = {}; pend = {}; light = null; names = {}; for (const id in S.players) names[id] = S.players[id].name; birdName = names[pid]; { const r = Object.keys(S.players).filter(id => id !== pid).map(id => S.players[id].role); dress = TYPES[r.includes("strijelac") ? "strijelac" : r[0]]?.name || "a hunter"; } }
// nakon zamjene tijela isti lik nosi drugo ime; stari isječci zadrže svoja
export function recNames(S, pid) { names = {}; for (const id in S.players) names[id] = S.players[id].name; birdName = names[pid]; }
export function recSnap(S, b, H) { // b: ptica, H: {id: lovac}
  { const h = b.perched === 3 && H[S.hat?.id]; if (h) Object.assign(b, { x: h.x, y: h.y + 1.86, z: h.z, yaw: h.yaw }); } // golub kao šešir uvijek točno na glavi
  const t = S.t, last = snaps.at(-1); if (last && t - last.t < GAP) return; if (last && t < last.t) { snaps = []; evs = []; }
  if (!light || t - lightAt > .8 || S.gad.length !== light.gad.length || S.carry !== light.carry || S.done !== light.done || S.dud !== light.dud || S.bread?.t !== light.bread?.t || S.loaf?.t !== light.loaf?.t || S.boo?.t !== light.boo?.t || S.sw !== light.sw || S.qt !== light.qt || !S.rd !== !light.rd || !S.two !== !light.two || Object.keys(S.away).length !== Object.keys(light.away).length) { const o = {}; for (const k of COPY) o[k] = S[k]; light = structuredClone(o); lightAt = t; }
  snaps.push({ t, s: light, b, H, cat: S.cat ? { ...S.cat } : null, goose: S.goose || null }); while (snaps[0].t < t - KEEP) snaps.shift(); while (evs.length && evs[0].t < t - KEEP) evs.shift();
  if (b.act && b.perched) for (const id in H) { const h = H[id], d = Math.hypot(h.x - b.x, h.y - b.y, h.z - b.z); if (d < 6 && !h.fall && t > S.safe && sees({ x: h.x, y: h.y + 1.6, z: h.z }, b)) offer("gluma", t, .62 + .36 * (1 - d / 6) + (b.act > 1 ? .08 : 0), { id, d, act: b.act, away: Math.abs(wrap(Math.atan2(-(b.x - h.x), -(b.z - h.z)) - h.yaw)) > 1.7 }); }
  if (breadW && t > breadW.t) { const { e } = breadW, s = Math.hypot(b.x - e.x, b.z - e.z) > 4 ? 1 : 0; if (t < breadW.t + 1 && b.act && b.perched && Math.abs(b.y - e.y) < 2.5 && sees({ x: b.x, y: b.y + .5, z: b.z }, { x: e.x, y: e.y + .5, z: e.z })) offer("kruh", t - .4, s ? .95 : .86, { x: e.x, y: e.y, z: e.z, id: e.id, n: e.n, s }); breadW = null; }
  for (const k in pend) if (t > pend[k].tm + (k === "kraj" ? 2.5 : POST) + .1) settle(k);
}
let breadW = null;
function offer(type, tm, score, meta) { const old = Math.max(best[type]?.score ?? 0, pend[type]?.score ?? 0); if (score > old + .02) pend[type] = { type, tm, score, meta, names, birdName }; }
function settle(k) { const p = pend[k]; delete pend[k]; const hit = evs.some(q => (q.e.k === "pogodak" && q.e.how !== "glad" || q.e.k === "zamjena" && q.e.how === "pogodak") && q.t > p.tm - .2 && q.t < p.tm + 1.2); if (hit && (k === "gluma" || k === "promasaj")) return; const a = p.tm - pre(k), z = p.tm + (k === "kraj" ? 2.4 : POST), sn = snaps.filter(q => q.t >= a - .1 && q.t <= z + .1); if (sn.length < 20) return; best[k] = { ...p, snaps: sn, evs: evs.filter(q => q.t >= a && q.t <= z) }; best[k].text = caption(best[k]); }
export function recEvent(e, S) {
  if (!snaps.length) return; const t = S.t, b = snaps.at(-1).b; evs.push({ t, e }); const near = d => d < 20 ? .08 : 0;
  if (e.k === "pucanj") { if (t < S.inv + 1 || inCrown(b.x, b.y, b.z)) return; const w = TYPES[e.w].weapon, q = [b.x - e.o[0], b.y - e.o[1], b.z - e.o[2]], D = Math.hypot(...q), tt = D / w.speed, x = q[0] + b.vx * tt, y = q[1] + b.vy * tt, z = q[2] + b.vz * tt, L = x * e.d[0] + y * e.d[1] + z * e.d[2], m = Math.hypot(x - e.d[0] * L, y - e.d[1] * L, z - e.d[2] * L); if (L > 2 && L < 55 && m > .5 && m < 1.7 && ray(...e.o, ...e.d, L) > L - 1) offer("promasaj", t + tt, .5 + .28 * (1 - (m - .5) / 1.2) + near(L), { id: e.id, m }); }
  else if (e.k === "zamjena") { if (e.how === "pogodak") { const D = Math.hypot(e.x - e.hx, e.y - e.hy, e.z - e.hz); offer("zamjena", t + .15, .9 + (e.c ? .06 : 0) + (D < 45 ? .04 : 0) + Math.min(.04, e.n * .004), { id: e.b, thief: e.an, was: e.bn, D }); } }
  else if (e.k === "odao") offer("odao", t + .3, .88, { id: e.id });
  else if (e.k === "napad") offer("kriva", t + 1.3, .97, { id: e.id });
  else if (e.k === "pljas" && e.id && !e.f && !evs.some(q => q.e.k === "napad" && q.t > t - 6) && (h => h && !h.fall && !h.launch && h.ground !== false)(snaps.at(-1).H[e.id])) /* ni dok lovac pada ili leti */ offer("izmet", t + .1, .9, { id: e.id }); /* ne usred napada jata */
  else if (e.k === "close" && e.how === "lovac") offer("tik", t, .72 + .06 * (3 - e.m), { id: e.id, m: e.m });
  else if (e.k === "pad") { if (e.how === "gary" || e.how === "torba" && t - (evs.findLast(q => q.e.k === "krivi")?.t ?? -99) < 5) return; const d = Math.hypot(b.x - e.x, b.y - e.y, b.z - e.z); offer("pad", t + .25, ({ mreza: e.by === e.id ? .92 : .76, izmet: .78, bomba: e.by === e.id ? .86 : .7, torba: .6, visina: .5, zid: .93 })[e.how] + near(d), { id: e.id, how: e.how, by: e.by }); }
  else if (e.k === "gary" && e.w === "ujed") offer("gary", t, .96, { id: e.id });
  else if (e.k === "gary" && e.w === "ulov") offer("gusak", t, .9, { id: e.id, d: e.d });
  else if (e.k === "sesirkraj") { if (e.s > 1.8) offer("sesir", t - 1.5, .93 + Math.min(e.s, 8) * .01, { id: e.id, s: e.s }); }
  else if (e.k === "loaf") { if (b.act && b.perched && e.n > 2 && Math.hypot(b.x - e.x, b.z - e.z) < 15) breadW = { t: t + 3.6, e }; }
  else if (e.k === "kruh") { if (b.act && b.perched) offer("kruh", t + 4, .87, { x: e.x, y: e.y, z: e.z }); }
  else if (e.k === "skok") { if (e.g) offer("macka", t + .2, .95, {}); }
  else if (e.k === "dvojnica") offer("dvije", t + .4, .94, { x: e.x, y: e.y, z: e.z });
  else if (e.k === "odbacen") offer("bum", t + .2, .84, { id: e.id });
  else if (e.k === "kraj") offer("kraj", t, e.ch ? .9 : .66, { win: e.win, id: e.by, ch: e.ch });
}
export function recBest(avoid) { for (const k in pend) settle(k); const sc = c => c.score - (c.type === avoid ? .5 : 0), okc = c => { try { return !new Replay(c).miss; } catch { return false; } }, L = Object.values(best).sort((a, b) => sc(b) - sc(a)).filter(okc).slice(0, 3).sort((a, b) => a.tm - b.tm); if (L.length > 1 && L[0].type === avoid) L.push(L.shift()); return L; } // prvi ponuđeni isječak nije iste vrste kao u prošlom meču
const POZA = { 2: "is fast asleep", 3: "is sunbathing", 4: "is a hat", 5: "is dancing" };
export const TITLE = { zamjena: "Body swap", odao: "BOO!", gluma: "Boldest acting", promasaj: "Closest miss", kriva: "Flock attack", tik: "Close call", bum: "Boom", pad: "Hunter down", kraj: "The ending", sesir: "Hat of the day", kruh: "Bread!", izmet: "Direct hit", macka: "Cat attack", dvije: "Wrong Rose", gary: "Gary snapped", gusak: "Goose vs. pigeon" };
function caption(c) {
  const m = c.meta, n = c.names[m.id] || "Hunter";
  if (c.type === "zamjena") return `${m.thief} shot ${m.was}. Now ${m.thief} is the pigeon and ${m.was} is the hunter.`;
  if (c.type === "odao") return `${n} yelled BOO. Every pigeon jumped. Except one.`;
  if (c.type === "gluma") return POZA[m.act] ? `${n} is looking for the pigeon. The pigeon ${POZA[m.act]}.` : `${n} is looking for the pigeon. ${m.away ? "It's right behind." : m.d < 1.5 ? "It's right there." : `It's ${Math.round(m.d)} m away.`}`;
  if (c.type === "promasaj") return `The bullet missed by ${Math.max(10, Math.round((m.m - .3) * 10) * 10)} cm.`;
  if (c.type === "kriva") return `${n} shot the wrong pigeon. The flock saw it.`;
  if (c.type === "sesir") return `${n} wore the pigeon for ${Math.round(m.s)} seconds. ${n} had no idea.`;
  if (c.type === "kruh" && m.n) return m.s ? `${n} threw bread. Everyone ran. Almost everyone.` : `${n} threw bread. The spy ran with the flock.`;
  if (c.type === "kruh") return "Someone dropped bread. The spy had to run too.";
  if (c.type === "izmet") return `${birdName} had mail for ${n}. Delivered.`;
  if (c.type === "gary") return `Gary lost the pigeon. Then Gary found ${n}.`;
  if (c.type === "gusak") return m.d ? "Special delivery: one angry goose." : "The pigeon had one job. So did the goose.";
  if (c.type === "macka") return "Rule one: don't move when the cat is staring.";
  if (c.type === "dvije") return `That's not Aunt Rose. That's ${dress} in a dress.`;
  if (c.type === "bum") return `${n}'s bomb sent the pigeon flying.`;
  if (c.type === "tik") return `${n} was ${Math.max(.5, m.m).toFixed(1)} m from the real pigeon.`;
  if (c.type === "pad") return { mreza: m.by === m.id ? `${n} walked into their own net.` : `${n} walked into a teammate's net.`, izmet: `${n} stepped in the pigeon's mail.`, bomba: m.by === m.id ? `${n} vs. their own bomb.` : `${n} stood too close to the bomb.`, torba: m.by ? `The pigeon paid Aunt Rose. ${n} found out why.` : `Aunt Rose hates it when you camp at her door.`, visina: `${n} discovers gravity.`, zid: `${n} aimed for the roof. Found the wall.` }[m.how];
  return m.win === "golub" ? "The last letter made it. The hunters didn't." : m.id ? `One life left. ${n} has one bullet.` : "The pigeon never got to eat.";
}

// ---------------- ponavljanje ----------------
// najbliža točka na putu od lika prema kameri s koje se lik vidi (zid, krošnja)
function clear(A, e) { const v = e.clone().sub(A), L = v.length(); if (L < .5) return e; v.divideScalar(L); let d = Math.min(L, ray(A.x, A.y, A.z, v.x, v.y, v.z, L) - .35); while (d > 1.1 && inCrown(A.x + v.x * d, A.y + v.y * d, A.z + v.z * d, .5)) d -= .25; return d >= L ? e : A.clone().addScaledVector(v, Math.max(1, d)); }
// stoji li neki lovac kameri na putu
function blocked(e, A, H, skip) { const x = A.x - e.x, z = A.z - e.z, L = Math.hypot(x, z) || 1; for (const id in H) { const h = H[id], k = clamp(((h.x - e.x) * x + (h.z - e.z) * z) / (L * L), 0, 1), y = lerp(e.y, A.y, k); if (id === skip ? Math.hypot(h.x - e.x, h.z - e.z) < 1.1 : k < .85 && Math.hypot(h.x - e.x - x * k, h.z - e.z - z * k) < .7 && y > h.y - .2 && y < h.y + 2) return true; } return false; }
const BK = ["x", "y", "z", "pitch", "bank", "flap", "dive", "brake"], HK = ["x", "y", "z", "pitch", "vx", "vz", "fall", "mob"];
const mix = (a, b, k, keys) => { const o = { ...a }; for (const q of keys) o[q] = lerp(a[q] || 0, b[q] || 0, k); o.yaw = a.yaw + wrap(b.yaw - a.yaw) * k; return o; };
const c0 = c => c.type === "dvije" ? 1.4 : .3;
export class Replay {
  constructor(c) {
    this.c = c; const A = Math.max(c.snaps[0].t, c.tm - pre(c.type)), Z = Math.min(c.snaps.at(-1).t, c.tm + POST); this.seg = [{ a: A, z: Z, r: 1 }, { a: Math.max(A, c.tm - .75), z: Math.min(Z, c.tm + .6), r: .4 }]; if (c.type === "kraj" && c.meta.win === "lovci") this.seg = [{ a: A, z: Math.min(Z, c.tm + .2), r: 1 }, { a: Math.max(A, c.tm - .3), z: Math.min(c.snaps.at(-1).t, c.tm + 1.5), r: .45, fin: 1 }];
    // jato: prvo pucanj s pogođenim golubom u kadru, pa napad na lovca
    if (c.type === "kriva") { const kr = c.evs.findLast(q => q.e.k === "krivi" && q.e.id === c.meta.id && q.t < c.tm - 1), sh = kr && c.evs.findLast(q => q.e.k === "pucanj" && q.e.id === c.meta.id && q.t <= kr.t && q.t > kr.t - 1); if (kr) { this.hit = kr.e; this.seg[0].a = Math.min(Z, kr.t + .3); this.seg.unshift({ a: Math.max(A, (sh || kr).t - .4), z: kr.t + .45, r: .8, hit: 1 }); /* počinje 0,4 s prije pucnja, pa jato stigne do druge sekunde */ } }
    this.len = this.seg.reduce((s, q) => s + (q.z - q.a) / q.r, 0); this.w = 0; this.t = A; this.pt = A - .01; this.rate = 1; this.loops = 0; this.eye = null; for (const g of this.seg) this.pick(g); this.g = this.seg[0];
  }
  at(t) { const S = this.c.snaps; let i = S.findIndex(q => q.t > t); if (i < 0) i = S.length - 1; if (i < 1) i = 1; const a = S[i - 1], b = S[i], k = clamp((t - a.t) / (b.t - a.t || 1), 0, 1), H = {}; for (const id in a.H) H[id] = b.H[id] ? mix(a.H[id], b.H[id], k, HK) : a.H[id]; return { t, s: { ...a.s, cat: a.cat && b.cat && a.cat.m === b.cat.m ? { ...a.cat, x: lerp(a.cat.x, b.cat.x, k), z: lerp(a.cat.z, b.cat.z, k) } : a.cat, goose: a.goose && b.goose ? { ...a.goose, x: lerp(a.goose.x, b.goose.x, k), y: lerp(a.goose.y, b.goose.y, k), z: lerp(a.goose.z, b.goose.z, k), yaw: a.goose.yaw + wrap(b.goose.yaw - a.goose.yaw) * k } : a.goose }, b: Math.hypot(a.b.x - b.b.x, a.b.y - b.b.y, a.b.z - b.b.z) > 5 ? k < .9 ? a.b : b.b : mix(a.b, b.b, k, BK), H }; }
  // dva lika koja moraju biti u kadru: A bliže kameri, B iza njega
  pair(f) {
    const m = this.c.meta, h = f.H[m.id], up = (p, y) => new THREE.Vector3(p.x, p.y + y, p.z); if (this.g?.hit) return [new THREE.Vector3(this.hit.x, this.hit.y, this.hit.z), up(h, 1.3)]; if (this.c.type === "kriva") return [up(h, 1.3), null]; if (this.c.type === "izmet") return [up(h, 1.72), null]; /* lice i glava, izmet pada odozgo */
    if (this.c.type === "pad" && m.how === "torba") { /* Aunt Rose mora biti na slici */ if (!this.rz) { const f0 = this.at(this.c.tm - .25), h0 = f0.H[m.id] || h, r = ruzaSpots[f0.s.ruza]; this.rz = m.by ? new THREE.Vector3(h0.x + Math.sin(h0.yaw) * 1.15, h0.y + 1.3, h0.z + Math.cos(h0.yaw) * 1.15) : new THREE.Vector3(r.x, r.y + 1.3, r.z); } return [up(h, .8), this.rz]; }
    if (this.c.type === "pad") { const a = up(h, .8), b = up(f.b, 0); return [a, a.distanceTo(b) < 22 ? b : null]; }
    if (m.x !== undefined) return [up(f.b, 0), up(m, c0(this.c))]; const gs = f.s.goose, gd = gs && h ? Math.hypot(gs.x - h.x, gs.z - h.z) : 99; if (this.c.type === "gary") return [up(h, h.fall ? .45 : 1.1), gd < 14 ? up(gs, .6) : null]; if (this.c.type === "gusak") return [up(f.b, 0), gs && Math.hypot(gs.x - f.b.x, gs.z - f.b.z) < 14 ? up(gs, .3) : null]; if (this.c.type === "macka") return [up(f.b, 0), f.s.cat ? up(f.s.cat, .4) : null]; if (this.c.type === "sesir" && h) return [up(h, 2.15), null]; /* cijeli šešir i lice */
    if (this.g?.fin) return [up(f.b, -(this.drop || 0)), null]; if (this.c.type === "kraj") return m.win === "golub" ? [up(ruzaSpots[f.s.ruza], 1.2), up(f.b, 0)] : [up(f.b, 0), h ? up(h, 1.1) : null]; return [up(f.b, 0), h ? up(h, 1.2) : null];
  }
  place(f, q, dir) { const [A] = this.pair(f), c = Math.cos(q.a), s = Math.sin(q.a), x = dir.x * c - dir.z * s, z = dir.x * s + dir.z * c; return new THREE.Vector3(A.x + x * q.d, Math.max(A.y + q.h, .35), A.z + z * q.d); }
  dir(f) { if (this.c.type === "gary") { /* sa strane: gusak ulijeće s jedne strane kadra, a lovac pada na drugu, ne u kameru */ if (!this.gd) { const f0 = this.at(this.c.tm - .15), h0 = f0.H[this.c.meta.id], g0 = f0.s.goose, x = h0 && g0 ? h0.x - g0.x : 0, z = h0 && g0 ? h0.z - g0.z : 0, l = Math.hypot(x, z); this.gd = l > .3 ? new THREE.Vector3(-z / l, 0, x / l) : new THREE.Vector3(Math.sin(1), 0, Math.cos(1)); } return this.gd.clone(); }
    if (this.c.type === "izmet") { /* kamera stoji pred licem u trenutku pogotka */ const h = this.at(this.c.tm + .15).H[this.c.meta.id] || f.b; return new THREE.Vector3(-Math.sin(h.yaw), 0, -Math.cos(h.yaw)); } if (this.c.type === "sesir") { const h = f.H[this.c.meta.id] || f.b; return new THREE.Vector3(-Math.sin(h.yaw), 0, -Math.cos(h.yaw)); } const [A, B] = this.pair(f), v = B ? A.clone().sub(B) : new THREE.Vector3(Math.sin(1), 0, Math.cos(1)); v.y = 0; if (v.length() < .3) v.set(Math.sin(f.b.yaw), 0, Math.cos(f.b.yaw)); return v.normalize(); }
  pick(g) { // kut s kojeg se likovi vide kroz cijeli odsječak, ne samo na početku
    this.g = g; const c = this.c, big = c.type === "pad" || c.type === "gary" || c.type === "kriva" || c.meta.win === "golub", slow = g.r < .5, n = slow ? 14 : 8, F = Array.from({ length: n }, (_, i) => this.at(lerp(g.a, g.z, i / (n - 1)))), dirs = F.map(f => this.dir(f)), mid = F[n >> 1]; let top = -1e9;
    const face = c.type === "sesir" || c.type === "izmet", wide = c.type === "kruh", star = c.type === "gary" || c.type === "dvije" || c.type === "pad" && c.meta.how === "torba", hs = g.fin ? [.25, .6] : g.hit ? [.35, .8, 1.4] : big ? [.7, 1.7, 3] : wide ? [1.3, 2.2, 3.2] : [.5, 1.2, 2.2], ds = (g.fin ? [4.3, 3.6] : g.hit ? [2.4, 1.7] : c.type === "gary" ? [5.2, 4.2] : big ? [4.4, 3.4] : wide ? [6.2, 5] : this.c.type === "sesir" ? [5.2, 4.5] : c.type === "izmet" ? [3.3, 2.7] : mid.b.perched ? [2.9, 2.1] : [5, 4]).map(d => slow ? d * .8 : d);
    for (const a of [.3, -.3, .55, -.55, .9, -.9, 1.4, -1.4, 1.8, -1.8, 2.2, -2.2, 2.7, -2.7]) for (const h of hs) for (const d of ds) {
      const q = { a, h, d }; let s = -Math.abs(a) * (face ? 3.5 : 1.1) - h * .35 + d * .2;
      F.forEach((f, i) => { const w = 6 / n, e = this.place(f, q, dirs[i]), [A, B] = this.pair(f), near = clear(A, e).distanceTo(A); if (near < 1.6) s -= 14 * w; if (near < d * .8 || !sees(e, A) || crownBetween(e, A) > .3 || inCrown(e.x, e.y, e.z, .5)) s -= 5 * w; if (blocked(e, A, f.H, c.meta.id)) s -= 3 * w; if (B && !sees(e, B)) s -= (g.hit || star ? 5 : 2) * w; });
      if (s > top) { top = s; g.q = q; }
    }
    if (star && !g.hit && g === this.seg[0]) { /* onaj o kome je šala mora biti u kadru u trenutku poante */ const f = this.at(c.tm), [A, B] = this.pair(f), e = this.place(f, g.q, this.dir(f)); this.miss = !B || !sees(e, B) || !sees(e, A) || e.distanceTo(B) > 30; }
    if (face && g === this.seg[0]) { /* lice sprijeda; ako se ne može, nudi se drugi isječak */ const f = this.at(c.tm), [A] = this.pair(f), e = this.place(f, g.q, this.dir(f)); this.miss = Math.abs(g.q.a) > 1 || !sees(e, A) || clear(A, e).distanceTo(A) < g.q.d * .7 || blocked(e, A, f.H, c.meta.id); }
  }
  // vraća stanje svijeta za ovu sliku i događaje od prošle
  tick(dt) {
    this.w += dt; if (this.w >= this.len) { this.w %= this.len; this.loops++; this.eye = null; this.pt = this.seg[0].a - .01; } let w = this.w, i = 0; while (i < this.seg.length - 1 && w > (this.seg[i].z - this.seg[i].a) / this.seg[i].r) { w -= (this.seg[i].z - this.seg[i].a) / this.seg[i].r; i++; }
    const g = this.g = this.seg[i]; if (i !== this.si) { this.si = i; this.eye = null; this.pt = g.a - .01; this.cut = 1; } this.rate = g.r; this.slow = g.r < .5; this.t = Math.min(g.z, g.a + w * g.r); const out = this.c.evs.filter(q => q.t > this.pt && q.t <= this.t).map(q => q.e); this.pt = this.t; this.f = this.at(this.t); return { f: this.f, evs: out };
  }
  shoot(cam, dt) {
    const f = this.f, [A, B] = this.pair(f), q = this.g.q, dr = this.dir(f); if (!this.eye) this.fd = dr.clone(); this.fd.lerp(dr, 1 - Math.exp(-2.2 * dt)); if (this.fd.length() < .2) this.fd.copy(dr); this.fd.normalize(); const want = this.place(f, q, this.fd), k = this.eye ? 1 - Math.exp(-7 * dt) : 1; this.eye ??= want.clone(); this.eye.lerp(want, k); const lag = this.eye.distanceTo(want); if (lag > 1.5) this.eye.lerp(want, 1 - 1.5 / lag);
    let eye = clear(A, this.eye); if (eye.distanceTo(A) < 1.5) { /* lik uza zid: obiđi ga */ const v = this.eye.clone().sub(A), up = new THREE.Vector3(0, 1, 0); for (const r of [.4, -.4, .8, -.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6]) { const e = clear(A, A.clone().add(v.clone().applyAxisAngle(up, r))); if (e.distanceTo(A) > 1.9) { eye = e; this.eye.copy(e); this.fd.applyAxisAngle(up, r); break; } } } const a = A.clone().sub(eye).normalize(), L = a.clone(); let ang = 0; if (B) { const b = B.clone().sub(eye).normalize(); ang = a.angleTo(b); if (ang < .95) { const p = this.g.hit ? ang * .55 : Math.min(ang * .4, .2), n = Math.sin(ang) || 1; if (ang > .01) L.multiplyScalar(Math.sin(ang - p) / n).addScaledVector(b, Math.sin(p) / n).normalize(); } else ang = 0; /* glavni lik ostaje u kadru */ } (this.look ??= L.clone()).lerp(L, this.c.type === "sesir" ? 1 : k); cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(eye.x + this.look.x, eye.y + this.look.y, eye.z + this.look.z); cam.rotateX(.085); cam.fov = this.g.hit ? clamp(Math.atan(Math.tan(Math.min(ang * .55 + .14, 1)) * 1.6) * 114.6, 38, 82) : clamp(ang * 57.3 + 30, 54, 82); cam.aspect = 9 / 16;
  }
}

// ---------------- okomita slika s natpisom i snimanje ----------------
const LOGO = new Image(); LOGO.src = new URL("../img/logo.png", import.meta.url).href;
const W9 = 720, H16 = 1280, FONT = '"Barlow Condensed","Arial Narrow",sans-serif', v = new THREE.Vector3();
const wrapText = (g, t, w) => { const out = [""]; for (const q of t.split(" ")) { const n = out.at(-1) ? out.at(-1) + " " + q : q; if (g.measureText(n).width > w && out.at(-1)) out.push(q); else out[out.length - 1] = n; } return out; };
export function paint(cv, src, rp, cam) {
  if (cv.width !== W9) { cv.width = W9; cv.height = H16; } const g = cv.getContext("2d"), c = rp.c; g.drawImage(src, 0, 0, W9, H16); g.textAlign = "center"; g.lineJoin = "round";
  g.font = `800 62px ${FONT}`; const L = wrapText(g, c.text, W9 - 110), low = 176 + (L.length - (rp.slow ? 0 : 1)) * 66 + 30;
  // strelica iznad pravog goluba, da se šala shvati i bez zvuka
  const b = rp.f.b; v.set(b.x, b.y + (b.act === 2 ? 1.5 : .95) * (rp.f.s.ev.includes("div") ? 2 : 1), b.z).project(cam); if (v.z < 1 && Math.abs(v.x) < .96 && v.y < .8 && v.y > -.95 && b.op !== 0) { const x = clamp((v.x * .5 + .5) * W9, 90, W9 - 90), y = Math.max((.5 - v.y * .5) * H16, low + 66); g.font = `700 34px ${FONT}`; const n = c.birdName === "Percy Pigeon" ? "The real one" : c.birdName, w = g.measureText(n).width + 28; g.fillStyle = "#f7c42e"; g.beginPath(); g.roundRect(x - w / 2, y - 66, w, 46, 8); g.moveTo(x - 13, y - 21); g.lineTo(x + 13, y - 21); g.lineTo(x, y - 2); g.fill(); g.fillStyle = "#231a0c"; g.fillText(n, x, y - 32); }
  g.font = `800 62px ${FONT}`; L.forEach((q, i) => { const y = 176 + i * 66; g.lineWidth = 13; g.strokeStyle = "rgba(16,21,25,.92)"; g.strokeText(q, W9 / 2, y); g.fillStyle = "#fff"; g.fillText(q, W9 / 2, y); });
  if (rp.slow) { g.font = `700 34px ${FONT}`; g.lineWidth = 7; g.strokeText("Slow motion", W9 / 2, 176 + L.length * 66); g.fillStyle = "#57c785"; g.fillText("Slow motion", W9 / 2, 176 + L.length * 66); }
  if (LOGO.complete && LOGO.naturalWidth) g.drawImage(LOGO, 32, H16 - 300, 190, 190 * LOGO.naturalHeight / LOGO.naturalWidth);
}
const MIME = [["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "mp4"], ["video/mp4;codecs=avc1.4D401F,mp4a.40.2", "mp4"], ["video/mp4;codecs=avc1.42E01F,opus", "mp4"], ["video/mp4;codecs=avc1.42E01F", "mp4"], ["video/webm;codecs=vp9,opus", "webm"], ["video/webm;codecs=vp8,opus", "webm"], ["video/webm", "webm"]];
export const videoType = () => { if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null; const q = MIME.find(([m]) => MediaRecorder.isTypeSupported(m)); return q ? { mime: q[0], ext: q[1] } : null; };
export function record(cv, track) { // snima ono što se upravo crta
  const T = videoType(), st = cv.captureStream(30); if (track && /mp4a|opus/.test(T.mime)) st.addTrack(track.clone()); const r = new MediaRecorder(st, { mimeType: T.mime, videoBitsPerSecond: 7e6 }), parts = []; r.ondataavailable = e => e.data.size && parts.push(e.data); let drop = false;
  const done = new Promise(ok => { r.onerror = () => ok(null); r.onstop = () => { st.getTracks().forEach(q => q.stop()); ok(drop || !parts.length ? null : new Blob(parts, { type: T.mime.split(";")[0] })); }; }); r.start(500); return { done, stop() { if (r.state !== "inactive") r.stop(); }, cancel() { drop = true; if (r.state !== "inactive") r.stop(); } };
}
