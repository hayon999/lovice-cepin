// Isječci: pamti zadnjih 15 sekundi, bira najbolje trenutke i crta ih okomito (9:16) za spremanje.
import * as THREE from "three";
import { clamp, lerp, wrap, TYPES } from "./config.js";
import { ray, sees, crownBetween, inCrown, ruzaSpots } from "./world.js";
import { commonAt, setQ, COMMON_N } from "./sim.js";
const KEEP = 15, GAP = .05, PRE = 4.4, POST = 1.4, QUIZ = 4.2, pre = type => type === "odao" ? 2.1 : type === "debeo" ? 2.7 : type === "tdiv" ? 2.2 : type === "stuc" ? 1.8 : type === "kraj" ? PRE : type === "pogodi" ? QUIZ : type === "kriva" ? 3.2 : type === "izmet" ? 1.9 : type === "stigao" ? 2.6 : type === "nosi" ? 2 : 1.5, post = type => type === "debeo" || type === "tdiv" ? 1.9 : type === "nosi" ? 2.3 : type === "kraj" ? 2.4 : POST; // poanta je najkasnije 1,5 s od početka isječka
const COPY = ["ruza", "carry", "drop", "zones", "letter", "dud", "gad", "dead", "dec", "ev", "away", "slip", "cooAt", "inv", "safe", "lives", "done", "round", "caps", "q", "q0", "qt", "bread", "two", "lim", "po", "fan", "loaf", "flour", "boo", "mode", "ar", "ar0", "rd", "sw", "door", "fin", "sh", "v6", "ph", "hp", "eat", "nk", "tw", "cr", "red"];

// ---------------- pamćenje ----------------
let snaps = [], evs = [], best = {}, pend = {}, light = null, lightAt = 0, names = {}, birdName = "Pigeon", dress = "Buck";
export function recStart(S, pid) { snaps = []; evs = []; best = {}; pend = {}; light = null; names = {}; for (const id in S.players) names[id] = S.players[id].name; birdName = names[pid]; { const r = Object.keys(S.players).filter(id => id !== pid).map(id => S.players[id].role); dress = TYPES[r.includes("strijelac") ? "strijelac" : r[0]]?.name || "a hunter"; } }
// nakon zamjene tijela isti lik nosi drugo ime; stari isječci zadrže svoja
export function recNames(S, pid) { names = {}; for (const id in S.players) names[id] = S.players[id].name; birdName = names[pid]; }
export function recSnap(S, b, H) { // b: ptica, H: {id: lovac}
  { const h = b.perched === 3 && H[S.hat?.id]; if (h) Object.assign(b, { x: h.x, y: h.y + 1.86, z: h.z, yaw: h.yaw }); } // golub kao šešir uvijek točno na glavi
  const t = S.t, last = snaps.at(-1); if (last && t - last.t < GAP) return; if (last && t < last.t) { snaps = []; evs = []; }
  if (!light || t - lightAt > .8 || S.gad.length !== light.gad.length || S.carry !== light.carry || S.done !== light.done || S.dud !== light.dud || S.bread?.t !== light.bread?.t || S.loaf?.t !== light.loaf?.t || S.fin?.t !== light.fin?.t || S.fin?.hp !== light.fin?.hp || S.fin?.n !== light.fin?.n || S.boo?.t !== light.boo?.t || S.sw !== light.sw || S.v6 && (S.ph !== light.ph || S.hp !== light.hp || S.eat !== light.eat || S.nk !== light.nk || S.tw !== light.tw) || S.shn !== light.shn || S.qt !== light.qt || !S.rd !== !light.rd || !S.two !== !light.two || Object.keys(S.away).length !== Object.keys(light.away).length) { const o = {}; for (const k of COPY) o[k] = S[k]; light = structuredClone(o); light.shn = S.shn; if (S.v6) { light.pm = {}; for (const id in S.players) light.pm[id] = S.players[id].pl; } /* tko je tada sjedio u kojem tijelu */ lightAt = t; }
  snaps.push({ t, s: light, b, H, cat: S.cat ? { ...S.cat } : null, goose: S.goose || null }); while (snaps[0].t < t - KEEP) snaps.shift(); while (evs.length && evs[0].t < t - KEEP) evs.shift();
  if (b.act && b.perched && !S.v6) for (const id in H) { const h = H[id], d = Math.hypot(h.x - b.x, h.y - b.y, h.z - b.z); if (d < 6 && !h.fall && t > S.safe && sees({ x: h.x, y: h.y + 1.6, z: h.z }, b)) offer("gluma", t, .62 + .36 * (1 - d / 6) + (b.act > 1 ? .08 : 0), { id, d, act: b.act, away: Math.abs(wrap(Math.atan2(-(b.x - h.x), -(b.z - h.z)) - h.yaw)) > 1.7 }); }
  if (breadW && t > breadW.t) { const { e } = breadW, s = Math.hypot(b.x - e.x, b.z - e.z) > 4 ? 1 : 0; if (t < breadW.t + 1 && b.act && b.perched && Math.abs(b.y - e.y) < 2.5 && sees({ x: b.x, y: b.y + .5, z: b.z }, { x: e.x, y: e.y + .5, z: e.z })) offer("kruh", t - .4, s ? .95 : .86, { x: e.x, y: e.y, z: e.z, id: e.id, n: e.n, s }); breadW = null; }
  // pogađalica: igrač je dovoljno dugo mirno među golubovima
  if (b.act && b.perched === 1 && !S.rd && S.mode && S.mode !== "klasik" && t > S.safe && (!S.v6 || S.ph === "hide") && Math.hypot(b.x - still.x, b.z - still.z) < (S.v6 ? 4 : 2.5) && t > still.t) { if (t - still.t > QUIZ + .2) { let m = 99; for (const id in H) m = Math.min(m, Math.hypot(H[id].x - b.x, H[id].z - b.z)); offer("pogodi", t, .9 + clamp(1 - Math.abs(m - 4) / 8, 0, 1) * .05 + Object.keys(S.away).length * -.001 + .04, {}); } } else still = { x: b.x, z: b.z, t };
  for (const k in pend) if (t > pend[k].tm + post(k) + .15) settle(k);
}
let breadW = null, still = { x: 0, z: 0, t: 0 };
function offer(type, tm, score, meta) { const old = Math.max(best[type]?.score ?? 0, pend[type]?.score ?? 0); if (score > old + .02) pend[type] = { type, tm, score, meta, names, birdName }; }
function settle(k) { const p = pend[k]; delete pend[k]; const hit = evs.some(q => (q.e.k === "pogodak" && q.e.how !== "glad" || q.e.k === "zamjena" && q.e.how === "pogodak") && q.t > p.tm - .2 && q.t < p.tm + 1.2); if (hit && (k === "gluma" || k === "promasaj") || k === "pogodi" && evs.some(q => /zamjena|runda|otvori/.test(q.e.k) && q.t > p.tm - QUIZ - .2 && q.t < p.tm + POST)) return; const a = p.tm - pre(k), z = p.tm + post(k), sn = snaps.filter(q => q.t >= a - .1 && q.t <= z + .1); if (sn.length < 20) return; best[k] = { ...p, snaps: sn, evs: evs.filter(q => q.t >= a && q.t <= z) }; best[k].text = caption(best[k]); }
export function recEvent(e, S) {
  if (!snaps.length) return; const t = S.t, b = snaps.at(-1).b; evs.push({ t, e }); const near = d => d < 20 ? .08 : 0; if (S.v6) return rec6(e, S, t, b);
  if (e.k === "pucanj") { if (t < S.inv + 1 || inCrown(b.x, b.y, b.z)) return; const w = TYPES[e.w].weapon, q = [b.x - e.o[0], b.y - e.o[1], b.z - e.o[2]], D = Math.hypot(...q), tt = D / w.speed, x = q[0] + b.vx * tt, y = q[1] + b.vy * tt, z = q[2] + b.vz * tt, L = x * e.d[0] + y * e.d[1] + z * e.d[2], m = Math.hypot(x - e.d[0] * L, y - e.d[1] * L, z - e.d[2] * L); if (L > 2 && L < 55 && m > .5 && m < 1.7 && ray(...e.o, ...e.d, L) > L - 1) offer("promasaj", t + tt, .5 + .28 * (1 - (m - .5) / 1.2) + near(L), { id: e.id, m }); }
  else if (e.k === "zamjena") { if (e.how === "pogodak") { const D = Math.hypot(e.x - e.hx, e.y - e.hy, e.z - e.hz); const F = e.F, ran = F?.rt > t, dr = F ? Math.round(Math.max(1, Math.hypot(e.x - (ran ? F.fx : F.x), e.z - (ran ? F.fz : F.z)) - 2)) : 0; offer("zamjena", t + .15, .84 + (D < 25 ? .06 : D < 45 ? .03 : 0) + Math.min(.03, e.n * .003) + (e.fin ? .3 : 0) + (F ? clamp(1.2 - dr / 40, 0, 1) * .22 : 0), { fin: e.fin, rc: F ? 1 : 0, ran, dr, id: e.b, thief: e.an, was: e.bn, D, tt: t, px: e.x, py: e.y, pz: e.z }); } }
  else if (e.k === "perje") { const h = snaps.at(-1).H[e.id], D = h ? Math.hypot(h.x - e.x, h.y - e.y, h.z - e.z) : 60; offer("perje", t + .1, .9 + clamp(1 - D / 40, 0, 1) * .1, { id: e.id }); }
  else if (e.k === "dostava" && S.fin?.c) { let m = 99, id = null; const H = snaps.at(-1).H; for (const k in H) { const d = Math.hypot(H[k].x - e.x, H[k].z - e.z); if (d < m) { m = d; id = k; } } offer("stigao", t, .82 + (S.fin.hp < 2 ? .1 : 0) + clamp(1 - m / 25, 0, 1) * .08 + (S.players[e.id].pis >= S.need && S.mode === "pisma" ? .06 : 0), { id, m, pl: S.fin.hp < 2 ? 1 : 0, rx: S.fin.x, ry: S.fin.y, rz: S.fin.z }); }
  else if (e.k === "nosi") offer("nosi", t + .6, .97, { id: e.id });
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
  else if (e.k === "kraj" && (!S.mode || S.mode === "klasik")) offer("kraj", t, e.ch ? .9 : .66, { win: e.win, id: e.by, ch: e.ch });
}
// runde: svaki trenutak koji se smije prepričati jednom rečenicom. Bodovi su blizu, pa se vrste iz meča u meč izmjenjuju.
let since = 0; // otkad je sadašnji golub golub
function rec6(e, S, t, b) {
  const H = snaps.at(-1).H, D = id => H[id] ? Math.hypot(H[id].x - b.x, H[id].y - b.y, H[id].z - b.z) : 60, k = e.k;
  if (k === "kartica" || k === "utrka") since = t;
  if (k === "zamjena") { const F = e.F, ran = F?.rt > t, dr = F ? Math.round(Math.max(1, Math.hypot(e.x - (ran ? F.fx : F.x), e.z - (ran ? F.fz : F.z)) - 2)) : 99, s = e.go ? 99 : t - since; since = t; offer("zamjena", t + .15, .86 + (dr < 16 ? .1 : dr < 26 ? .06 : 0) + (s < 4 ? .08 : 0) + Math.min(.03, e.n * .003), { rc: 1, ran, dr, s, id: e.b, thief: e.an, was: e.bn, D: D(e.b), tt: t, px: e.x, py: e.y, pz: e.z }); }
  else if (k === "odao") offer("odao", t + .3, .96, { id: e.id });
  else if (k === "utrka") { if (S.tw === "div") offer("tdiv", t + 1.3, .97, {}); if (e.how === "burp") offer("debeo", t + .5, .91, {}); }
  else if (k === "stuc") { const id = Object.keys(H).sort((a, b) => D(a) - D(b))[0]; if (id && D(id) < 11) offer("stuc", t + .2, .98 - D(id) * .008, { id }); }
  else if (k === "boo" && S.tw === "glave" && D(e.id) < 14) offer("tglave", t + .4, .97, { id: e.id });
  else if (k === "nosi") offer("nosi", t + .6, .98, { id: e.id });
  else if (k === "napad") offer("kriva", t + 1.3, .9, { id: e.id });
  else if (k === "perje" && e.nk) offer("perje", t + .1, .86 + clamp(1 - D(e.id) / 40, 0, 1) * .06, { id: e.id });
  else if (k === "dostava" && S.fin?.c) { const id = Object.keys(H).sort((a, b) => D(a) - D(b))[0], m = id ? D(id) : 99, w = S.players[e.id].pis >= S.need && S.mode === "pisma"; offer("stigao", t, .84 + (S.hp < 2 ? .04 : 0) + clamp(1 - m / 25, 0, 1) * .08 + (w ? .05 : 0), { id, m, w, rx: S.fin.x, ry: S.fin.y, rz: S.fin.z }); }
  else if (k === "pljas" && e.id && !e.f && !evs.some(q => q.e.k === "napad" && q.t > t - 6) && (h => h && !h.fall && !h.launch && h.ground !== false)(H[e.id])) offer("izmet", t + .1, .89, { id: e.id });
  else if (k === "pad" && e.how === "torba") offer("pad", t + .25, .85, { id: e.id, how: e.how, by: e.by });
  else if (k === "close" && e.how === "lovac") offer("tik", t, .74 + .05 * (3 - e.m), { id: e.id, m: e.m });
}
export function recBest(avoid) { for (const k in pend) settle(k); const old = [].concat(avoid || []), six = !!light?.v6, sc = c => c.score - (old.includes(c.type) && (six || c.type !== "pogodi") ? six ? .25 : .14 : 0) + (c.type === "pogodi" && !(six && old.includes("pogodi")) ? 1 : 0), okc = c => { try { return !new Replay(c).miss; } catch { return false; } }, L = Object.values(best).sort((a, b) => sc(b) - sc(a)).filter(okc).slice(0, 3).sort((a, b) => a.tm - b.tm); { const i = L.findIndex(c => c.type === "pogodi"); if (i > 0) L.unshift(L.splice(i, 1)[0]); } /* pogađalica uvijek prva */ return L; } // prvi ponuđeni isječak nije iste vrste kao u prošlom meču
const POZA = { 2: "is fast asleep", 3: "is sunbathing", 4: "is a hat", 5: "is dancing" };
export const titleOf = c => c.type === "zamjena" && c.meta.rc ? c.meta.dr < 16 ? "So close" : c.meta.s < 4 ? "That was quick" : "Stolen!" : c.type === "stigao" && c.meta.w ? "The winning letter" : TITLE[c.type];
export const TITLE = { pogodi: "Spot the pigeon", perje: "Plucked", stigao: "Special delivery", nosi: "Flock airlines", zamjena: "Body swap", odao: "BOO!", debeo: "Too many crumbs", stuc: "Hiccups", tdiv: "Giant pigeon", tglave: "Big heads", gluma: "Boldest acting", promasaj: "Closest miss", kriva: "Flock attack", tik: "Close call", bum: "Boom", pad: "Hunter down", kraj: "The ending", sesir: "Hat of the day", kruh: "Bread!", izmet: "Direct hit", macka: "Cat attack", dvije: "Wrong Rose", gary: "Gary snapped", gusak: "Goose vs. pigeon" };
function caption(c) {
  const m = c.meta, n = c.names[m.id] || "Hunter", birdName = c.birdName; // ime goluba iz tog trenutka, ne sadašnje
  if (c.type === "debeo") return `${birdName} ate three crumbs. Then ${birdName} had to fly.`;
  if (c.type === "stuc") return `${birdName} was hiding. Then came the hiccups.`;
  if (c.type === "tdiv") return "The pigeon got bigger. The hunters didn't.";
  if (c.type === "tglave") return `${n} yelled BOO with a very big head.`;
  if (c.type === "zamjena" && m.rc && m.dr >= 16 && m.s < 4) return `${m.was} was the pigeon for ${m.s.toFixed(1)} seconds.`;
  if (c.type === "pogodi") return "One of these pigeons is a human. Can you spot it?";
  if (c.type === "zamjena" && m.fin) return `${m.was} was about to win. Then ${m.thief} showed up.`;
  if (c.type === "zamjena" && m.rc && m.dr < 26) return `${m.was} was ${m.dr} m from Aunt Rose. Then ${m.thief} showed up.`;
  if (c.type === "perje") return `${n} shot ${birdName}'s feathers off. The mail must go on.`;
  if (c.type === "stigao") return m.pl ? `${birdName} lost the feathers. Not the letter.` : m.m < 14 ? `${n} was ${Math.max(1, Math.round(m.m))} m away from stopping ${birdName}.` : `${birdName} made it to Aunt Rose.`;
  if (c.type === "nosi") return `${n} shot two wrong pigeons in a row. The flock had enough.`;
  if (c.type === "zamjena") return `${m.thief} shot ${m.was} and stole the pigeon's body.`;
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
    this.c = c; const A = Math.max(c.snaps[0].t, c.tm - pre(c.type)), Z = Math.min(c.snaps.at(-1).t, c.tm + post(c.type)); this.seg = [{ a: A, z: Z, r: 1 }, { a: Math.max(A, c.tm - .75), z: Math.min(Z, c.tm + .6), r: .4 }]; if (c.type === "kraj" && c.meta.win === "lovci") this.seg = [{ a: A, z: Math.min(Z, c.tm + .2), r: 1 }, { a: Math.max(A, c.tm - .3), z: Math.min(c.snaps.at(-1).t, c.tm + 1.5), r: .45, fin: 1 }];
    if (c.type === "pogodi") this.seg = [{ a: Math.max(A, c.tm - QUIZ), z: c.tm, r: 1, quiz: 1 }, { a: c.tm, z: Math.min(Z, c.tm + .6), r: .3, rev: 1, text: c.birdName === "Percy Pigeon" ? "This one." : `It was ${c.birdName}.` }];
    if (c.type === "stigao") this.seg = [{ a: A, z: c.tm, r: 1 }, { a: c.tm - .6, z: Math.max(c.tm + .3, Z - .1), r: .55 }]; if (c.type === "nosi") this.seg = [{ a: A, z: Z, r: 1 }];
    if (c.type === "zamjena") { const k = c.meta.tt, s = c.meta.fin ? `${c.meta.was} was about to win…` : c.meta.rc && c.meta.dr < 26 ? `${c.meta.was}: ${c.meta.dr} m to Aunt Rose…` : `${c.meta.thief} shot the pigeon.`; this.seg = [{ a: Math.max(A, k - 1.2), z: k + .12, r: 1, text: s }, { a: Math.max(A, k - .4), z: k + .3, r: .4, text: s }, { a: k + .45, z: Math.min(c.snaps.at(-1).t, k + 1.55), r: .6, nw: 1, text: `Now ${c.meta.thief} IS the pigeon.` }]; }
    { const k = c.tm, n = c.names[c.meta.id], b = c.birdName, two = (x, y, a, z) => { this.seg = [{ a: A, z: Math.min(Z, z + .15), r: 1, text: x }, { a: Math.max(A, a), z: Math.min(Z, z), r: .4, text: y }]; };
      if (c.type === "odao") two("Real pigeons jump when you yell BOO.", `${b} didn't.`, k - 1.25, k + .35); if (c.type === "debeo") two(`${b} had to eat three crumbs.`, "Flying is hard now.", k - .35, k + .75); if (c.type === "stuc") two(`${b} is hiding really well.`, "Except for the hiccups.", k - .3, k + .5); if (c.type === "tdiv") two("Find the pigeon, they said.", "They found it.", k - .9, k + .5); if (c.type === "tglave") two(`${n} is thinking very hard.`, "BOO!", k - .55, k + .5);
      if (c.type === "zamjena" && c.meta.rc && c.meta.dr >= 16 && c.meta.s < 4) for (const g of this.seg) if (!g.nw) g.text = `${c.meta.was} was the pigeon for ${c.meta.s.toFixed(1)} seconds.`; }
    // jato: prvo pucanj s pogođenim golubom u kadru, pa napad na lovca
    if (c.type === "kriva") { const kr = c.evs.findLast(q => q.e.k === "krivi" && q.e.id === c.meta.id && q.t < c.tm - 1), sh = kr && c.evs.findLast(q => q.e.k === "pucanj" && q.e.id === c.meta.id && q.t <= kr.t && q.t > kr.t - 1); if (kr) { this.hit = kr.e; this.seg[0].a = Math.min(Z, kr.t + .3); this.seg.unshift({ a: Math.max(A, (sh || kr).t - .4), z: kr.t + .45, r: .8, hit: 1 }); /* počinje 0,4 s prije pucnja, pa jato stigne do druge sekunde */ } }
    this.len = this.seg.reduce((s, q) => s + (q.z - q.a) / q.r, 0); this.w = 0; this.t = A; this.pt = A - .01; this.rate = 1; this.loops = 0; this.eye = null; for (const g of this.seg) this.pick(g); this.g = this.seg[0];
  }
  at(t) { if (this.c.type === "stigao" && t > this.c.tm - .04) { /* golub ostaje kod Ruže i kad ga igra već premjesti */ const f = this.at1(this.c.tm - .04), g = this.at1(t); return { t, s: { ...f.s, t }, b: { ...f.b, vx: 0, vz: 0, flap: .8, brake: 1 }, H: g.H }; } return this.at1(t); }
  at1(t) { const S = this.c.snaps; let i = S.findIndex(q => q.t > t); if (i < 0) i = S.length - 1; if (i < 1) i = 1; const a = S[i - 1], b = S[i], k = clamp((t - a.t) / (b.t - a.t || 1), 0, 1), H = {}; for (const id in a.H) H[id] = b.H[id] ? mix(a.H[id], b.H[id], k, HK) : a.H[id]; return { t, s: { ...a.s, cat: a.cat && b.cat && a.cat.m === b.cat.m ? { ...a.cat, x: lerp(a.cat.x, b.cat.x, k), z: lerp(a.cat.z, b.cat.z, k) } : a.cat, goose: a.goose && b.goose ? { ...a.goose, x: lerp(a.goose.x, b.goose.x, k), y: lerp(a.goose.y, b.goose.y, k), z: lerp(a.goose.z, b.goose.z, k), yaw: a.goose.yaw + wrap(b.goose.yaw - a.goose.yaw) * k } : a.goose }, b: Math.hypot(a.b.x - b.b.x, a.b.y - b.b.y, a.b.z - b.b.z) > 5 ? k < .9 ? a.b : b.b : mix(a.b, b.b, k, BK), H }; }
  // dva lika koja moraju biti u kadru: A bliže kameri, B iza njega
  pair(f) {
    const m = this.c.meta, h = f.H[m.id], up = (p, y) => new THREE.Vector3(p.x, p.y + y, p.z); if (this.g?.hit) return [new THREE.Vector3(this.hit.x, this.hit.y, this.hit.z), up(h, 1.3)]; if (this.c.type === "kriva") return [up(h, 1.3), null]; if (this.c.type === "zamjena") return this.g?.nw ? [up(f.b, 0), null] : [f.t < m.tt ? up(f.b, 0) : new THREE.Vector3(m.px, m.py, m.pz), h ? up(h, 1.2) : null]; if (this.c.type === "izmet" || this.c.type === "tglave") return [up(h, 1.72), null]; /* lice i glava, izmet pada odozgo */
    if (this.c.type === "pad" && m.how === "torba") { /* Aunt Rose mora biti na slici */ if (!this.rz) { const f0 = this.at(this.c.tm - .25), h0 = f0.H[m.id] || h, r = ruzaSpots[f0.s.ruza]; this.rz = m.by ? new THREE.Vector3(h0.x + Math.sin(h0.yaw) * 1.15, h0.y + 1.3, h0.z + Math.cos(h0.yaw) * 1.15) : new THREE.Vector3(r.x, r.y + 1.3, r.z); } return [up(h, .8), this.rz]; }
    if (this.c.type === "pad") { const a = up(h, .8), b = up(f.b, 0); return [a, a.distanceTo(b) < 22 ? b : null]; }
    if (this.c.type === "stigao") return [up(f.b, 0), new THREE.Vector3(m.rx, m.ry + 1.2, m.rz)]; if (this.c.type === "nosi") return [up(h, 1.1), null]; if (this.c.type === "perje") { const a = up(f.b, 0), b = h ? up(h, 1.2) : null; return [a, b && a.distanceTo(b) < 26 ? b : null]; }
    if (m.x !== undefined) return [up(f.b, 0), up(m, c0(this.c))]; const gs = f.s.goose, gd = gs && h ? Math.hypot(gs.x - h.x, gs.z - h.z) : 99; if (this.c.type === "gary") return [up(h, h.fall ? .45 : 1.1), gd < 14 ? up(gs, .6) : null]; if (this.c.type === "gusak") return [up(f.b, 0), gs && Math.hypot(gs.x - f.b.x, gs.z - f.b.z) < 14 ? up(gs, .3) : null]; if (this.c.type === "macka") return [up(f.b, 0), f.s.cat ? up(f.s.cat, .4) : null]; if (this.c.type === "sesir" && h) return [up(h, 2.15), null]; /* cijeli šešir i lice */
    if (this.g?.fin) return [up(f.b, -(this.drop || 0)), null]; if (this.c.type === "kraj") return m.win === "golub" ? [up(ruzaSpots[f.s.ruza], 1.2), up(f.b, 0)] : [up(f.b, 0), h ? up(h, 1.1) : null]; return [up(f.b, 0), h ? up(h, 1.2) : null];
  }
  place(f, q, dir) { const [A] = this.pair(f), c = Math.cos(q.a), s = Math.sin(q.a), x = dir.x * c - dir.z * s, z = dir.x * s + dir.z * c; return new THREE.Vector3(A.x + x * q.d, Math.max(A.y + q.h, .35), A.z + z * q.d); }
  dir(f) { if (this.c.type === "gary") { /* sa strane: gusak ulijeće s jedne strane kadra, a lovac pada na drugu, ne u kameru */ if (!this.gd) { const f0 = this.at(this.c.tm - .15), h0 = f0.H[this.c.meta.id], g0 = f0.s.goose, x = h0 && g0 ? h0.x - g0.x : 0, z = h0 && g0 ? h0.z - g0.z : 0, l = Math.hypot(x, z); this.gd = l > .3 ? new THREE.Vector3(-z / l, 0, x / l) : new THREE.Vector3(Math.sin(1), 0, Math.cos(1)); } return this.gd.clone(); }
    if (this.c.type === "izmet" || this.c.type === "tglave") { /* kamera stoji pred licem u trenutku pogotka */ const h = this.at(this.c.tm + .15).H[this.c.meta.id] || f.b; return new THREE.Vector3(-Math.sin(h.yaw), 0, -Math.cos(h.yaw)); } if (this.c.type === "sesir") { const h = f.H[this.c.meta.id] || f.b; return new THREE.Vector3(-Math.sin(h.yaw), 0, -Math.cos(h.yaw)); } const [A, B] = this.pair(f), v = B ? A.clone().sub(B) : new THREE.Vector3(Math.sin(1), 0, Math.cos(1)); v.y = 0; if (v.length() < .3) v.set(Math.sin(f.b.yaw), 0, Math.cos(f.b.yaw)); return v.normalize(); }
  // pogađalica: mirna kamera koja vidi što više jata, a pravi golub nije u sredini
  quiz(g) {
    if (this.qc) return; const F = [0, .5, 1].map(k => this.at(lerp(this.seg[0].a, this.seg[0].z, k))), f0 = F[1], b = f0.b, L = [], o = {}, S = { ...f0.s, t: f0.t }; setQ(S); for (let i = 0; i < COMMON_N; i++) if (commonAt(i, f0.t, S.away || {}, o) === 0 && Math.hypot(o.x - b.x, o.z - b.z) < 22) L.push(new THREE.Vector3(o.x, o.y + .4, o.z)); const T = Math.tan(29 * Math.PI / 180), P = new THREE.Vector3(), B = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), D = new THREE.Vector3(); let top = -1e9;
    for (let i = 0; i < 20; i++) for (const d of [5, 6.5, 8.5, 10.5]) for (const h of [1.5, 2.3, 3.2, 4.4]) { const a = i * .31416, e = new THREE.Vector3(b.x + Math.sin(a) * d, b.y + h, b.z + Math.cos(a) * d); if (inCrown(e.x, e.y, e.z, .7) || F.some(f => !sees(e, B.set(f.b.x, f.b.y + .1, f.b.z)) || crownBetween(e, B) > .3)) continue; const near = L.map(q => q.distanceTo(e)); if (Math.min(...near) < 1.8) continue; const vis = L.map(q => sees(e, q));
      for (const w of [-.5, .5, -.3, .3]) { const y0 = Math.atan2(-(b.x - e.x), -(b.z - e.z)), yaw = y0 + Math.atan(w * T * .5625), pit = Math.atan2(b.y - e.y, d) + .13; D.set(-Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)); R.set(Math.cos(yaw), 0, -Math.sin(yaw)); U.crossVectors(R, D); const ndc = p => { P.subVectors(p, e); const z = P.dot(D); return z < 1 ? null : [P.dot(R) / z / T / .5625, P.dot(U) / z / T, z]; }; let n = 0, s = 0, cl = 0; L.forEach((q, k) => { const v = vis[k] && ndc(q); if (v && Math.abs(v[0]) < .92 && v[1] > -.8 && v[1] < .55 && v[2] < 19) { n++; if (v[2] < d + 3) s += .6; if (v[2] < d - .4) cl++; } }); s += cl > 1 ? 3 : cl ? 1 : -4; s += Math.min(n, 14); for (const f of F) { const v = ndc(B.set(f.b.x, f.b.y + .1, f.b.z)); if (!v || Math.abs(v[0]) > .8 || v[1] < -.6 || v[1] > .3) s -= 6; for (const q of L) { const l = q.distanceTo(e); if (l < d - .5) { const c = q.clone().sub(e).normalize(), z = B.clone().sub(e).normalize(); if (c.angleTo(z) < .5 / l) s -= 3; } } } for (const id in f0.H) { const p = f0.H[id], v = ndc(new THREE.Vector3(p.x, p.y + 1.4, p.z)); if (v && Math.abs(v[0]) < .8 && Math.abs(v[1]) < .8) s += v[2] < 3 ? -8 : v[2] < 16 ? 3 : 1; } if (s > top) { top = s; this.qc = { e, yaw, pit, n }; } } }
    this.miss = !this.qc || this.qc.n < 5; this.qc ??= { e: new THREE.Vector3(b.x, b.y + 3, b.z + 6), yaw: 0, pit: -.4, n: 0 };
  }
  pick(g) { if (this.c.type === "pogodi") return this.quiz(g); // kut s kojeg se likovi vide kroz cijeli odsječak, ne samo na početku
    this.g = g; const c = this.c, big = c.type === "pad" || c.type === "gary" || c.type === "kriva" || c.meta.win === "golub", slow = g.r < .5, n = slow ? 14 : 8, F = Array.from({ length: n }, (_, i) => this.at(lerp(g.a, g.z, i / (n - 1)))), dirs = F.map(f => this.dir(f)), mid = F[n >> 1]; let top = -1e9; const [A0] = this.pair(mid), fl = [], fo = {}; setQ({ ...mid.s, t: mid.t }); for (let i = 0; i < COMMON_N; i++) if (commonAt(i, mid.t, mid.s.away || {}, fo) === 0 && Math.hypot(fo.x - A0.x, fo.z - A0.z) < 9) fl.push(new THREE.Vector3(fo.x, fo.y + .35, fo.z));
    const face = c.type === "sesir" || c.type === "izmet" || c.type === "tglave", wide = c.type === "kruh" || c.type === "odao" || c.type === "tdiv", star = c.type === "gary" || c.type === "dvije" || c.type === "pad" && c.meta.how === "torba", hs = g.nw ? [.8, 1.4, 2.2] : g.fin ? [.25, .6] : g.hit ? [.35, .8, 1.4] : big ? [.7, 1.7, 3] : c.type === "odao" ? [2.3, 3, 3.8] : wide ? [1.3, 2.2, 3.2] : [.5, 1.2, 2.2], ds = (g.nw ? [3.8, 3] : g.fin ? [4.3, 3.6] : g.hit ? [2.4, 1.7] : c.type === "gary" ? [5.2, 4.2] : big ? [4.4, 3.4] : c.type === "tdiv" ? [12, 9.5] : c.type === "odao" ? [5.6, 4.6] : wide ? [6.2, 5] : this.c.type === "sesir" ? [5.2, 4.5] : c.type === "tglave" ? [4.6, 3.8] : c.type === "izmet" ? [3.3, 2.7] : c.type === "debeo" || c.type === "stuc" ? [3.9, 3.2] : mid.b.perched ? [2.9, 2.1] : [5, 4]).map(d => slow ? d * .8 : d);
    for (const a of [.3, -.3, .55, -.55, .9, -.9, 1.4, -1.4, 1.8, -1.8, 2.2, -2.2, 2.7, -2.7]) for (const h of hs) for (const d of ds) {
      const q = { a, h, d }; let s = -Math.abs(a) * (face ? 3.5 : 1.1) - h * .35 + d * .2;
      F.forEach((f, i) => { const w = 6 / n, e = this.place(f, q, dirs[i]), [A, B] = this.pair(f), near = clear(A, e).distanceTo(A); if (near < 1.6) s -= 14 * w; if (near < d * .8 || !sees(e, A) || crownBetween(e, A) > .3 || inCrown(e.x, e.y, e.z, .5)) s -= 5 * w; if (blocked(e, A, f.H, c.meta.id)) s -= 3 * w; if (B && !sees(e, B)) s -= (g.hit || star ? 5 : 2) * w; });
      { const e = this.place(mid, q, dirs[n >> 1]), v = A0.clone().sub(e), l = v.length() || 1; v.divideScalar(l); for (const p of fl) { const k = p.clone().sub(e).dot(v), r = p.distanceTo(e); if (r < 1) s -= 9; else if (k > 0 && k < l - .8 && p.distanceTo(e.clone().addScaledVector(v, k)) < .42) s -= 3; } }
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
    if (this.c.type === "pogodi") { // prvo mirna slika, pa kamera uleti do pravoga
      const q = this.qc, b = this.f.b, u = this.g.rev ? clamp((this.t - this.g.a) / .45, 0, 1) : 0, k = u * u * (3 - 2 * u), v = new THREE.Vector3(q.e.x - b.x, q.e.y - b.y, q.e.z - b.z), l = v.length(), n = v.clone().multiplyScalar(Math.max(2.5, l * .36) / l); cam.up.set(0, 1, 0); cam.position.set(b.x + lerp(v.x, n.x, k), b.y + lerp(v.y, n.y + .9, k), b.z + lerp(v.z, n.z, k)); if (!this.g.rev) cam.position.copy(q.e); const y1 = Math.atan2(-(b.x - cam.position.x), -(b.z - cam.position.z)), p1 = Math.atan2(b.y + .12 - cam.position.y, Math.hypot(b.x - cam.position.x, b.z - cam.position.z)); cam.rotation.set(lerp(q.pit, p1, k), q.yaw + wrap(y1 - q.yaw) * k, 0, "YXZ"); cam.fov = lerp(58, 46, k); cam.aspect = 9 / 16; return;
    }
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
  g.font = `800 62px ${FONT}`; const L = wrapText(g, rp.g?.text ?? c.text, W9 - 110), low = 176 + (L.length - (rp.slow ? 0 : 1)) * 66 + 30;
  // strelica iznad pravog goluba, da se šala shvati i bez zvuka
  const b = rp.f.b, sw = c.type === "zamjena", old = sw && !rp.g?.nw, must = sw || rp.g?.rev, tag = (n, col) => { if (v.z >= 1 || Math.abs(v.x) > (must ? 1.05 : .96) || v.y < -.95 || v.y > (must ? .95 : .8)) return; const x = clamp((v.x * .5 + .5) * W9, 90, W9 - 90), y = Math.max((.5 - v.y * .5) * H16, low + 66); g.font = `700 ${must ? 42 : 34}px ${FONT}`; const w = g.measureText(n).width + 28; g.fillStyle = col; g.beginPath(); g.roundRect(x - w / 2, y - 66, w, 46, 8); g.moveTo(x - 13, y - 21); g.lineTo(x + 13, y - 21); g.lineTo(x, y - 2); g.fill(); g.fillStyle = "#231a0c"; g.fillText(n, x, y - (must ? 29 : 32)); };
  v.set(b.x, b.y + (rp.g?.rev || rp.g?.nw ? .62 : b.act === 2 ? 1.5 : .95) * (rp.f.s.ev.includes("div") ? 2 : 1), b.z).project(cam); if ((b.op !== 0 || must) && !rp.g?.quiz && !(c.type === "odao" && !rp.slow) && !(old && rp.t >= c.meta.tt)) tag(sw ? old ? c.meta.was : c.meta.thief : c.birdName === "Percy Pigeon" ? "The real one" : c.birdName, "#f7c42e");
  if (old) { const h = rp.f.H[c.meta.id]; if (h) { v.set(h.x, h.y + 2.35, h.z).project(cam); tag(c.meta.thief, "#8fe0b0"); } }
  g.font = `800 62px ${FONT}`; L.forEach((q, i) => { const y = 176 + i * 66; g.lineWidth = 13; g.strokeStyle = "rgba(16,21,25,.92)"; g.strokeText(q, W9 / 2, y); g.fillStyle = "#fff"; g.fillText(q, W9 / 2, y); });
  if (rp.g?.quiz) { const n = Math.min(4, Math.ceil(rp.g.z - rp.t)), u = 1 - (rp.g.z - rp.t) % 1; if (n > 0) { const x = W9 / 2, y = H16 - 200, r = 78 + 10 * Math.max(0, 1 - u * 4); g.fillStyle = "#f7c42e"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = 12; g.strokeStyle = "#0f2b23"; g.beginPath(); g.arc(x, y, r - 12, -Math.PI / 2, -Math.PI / 2 + u * 6.283); g.stroke(); g.fillStyle = "#231a0c"; g.font = `800 96px ${FONT}`; g.fillText(n, x, y + 33); } }
  if (rp.slow) { g.font = `700 34px ${FONT}`; g.lineWidth = 7; g.strokeText("Slow motion", W9 / 2, 176 + L.length * 66); g.fillStyle = "#57c785"; g.fillText("Slow motion", W9 / 2, 176 + L.length * 66); }
  if (LOGO.complete && LOGO.naturalWidth) g.drawImage(LOGO, 32, H16 - 300, 190, 190 * LOGO.naturalHeight / LOGO.naturalWidth);
}
const MIME = [["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "mp4"], ["video/mp4;codecs=avc1.4D401F,mp4a.40.2", "mp4"], ["video/mp4;codecs=avc1.42E01F,opus", "mp4"], ["video/mp4;codecs=avc1.42E01F", "mp4"], ["video/webm;codecs=vp9,opus", "webm"], ["video/webm;codecs=vp8,opus", "webm"], ["video/webm", "webm"]];
export const videoType = () => { if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null; const q = MIME.find(([m]) => MediaRecorder.isTypeSupported(m)); return q ? { mime: q[0], ext: q[1] } : null; };
export function record(cv, track) { // snima ono što se upravo crta
  const T = videoType(), st = cv.captureStream(30); if (track && /mp4a|opus/.test(T.mime)) st.addTrack(track.clone()); const r = new MediaRecorder(st, { mimeType: T.mime, videoBitsPerSecond: 7e6 }), parts = []; r.ondataavailable = e => e.data.size && parts.push(e.data); let drop = false;
  const done = new Promise(ok => { r.onerror = () => ok(null); r.onstop = () => { st.getTracks().forEach(q => q.stop()); ok(drop || !parts.length ? null : new Blob(parts, { type: T.mime.split(";")[0] })); }; }); r.start(500); return { done, stop() { if (r.state !== "inactive") r.stop(); }, cancel() { drop = true; if (r.state !== "inactive") r.stop(); } };
}
