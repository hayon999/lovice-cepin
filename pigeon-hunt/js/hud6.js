// Sučelje za runde (v6). Pravilo: u svakom trenutku jedna uputa, najviše dva gumba i najviše jedan veliki natpis.
// Sve se crta iz stanja meča (S.ph), pa gost i domaćin uvijek vide isto; događaji donose samo kratke natpise.
import * as K from "./config.js";
import * as Sim from "./sim.js";
import { ray } from "./world.js";
import * as Fx from "./fx.js";
import { play } from "./audio.js";
import { fatOf, pace, runWith } from "./rounds.js";
const { RND, RACE, TYPES, clamp, lerp, damp, wrap } = K, $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), up = s => s.toUpperCase();
const set = (e, h) => { if (e.h6 !== h) { e.innerHTML = e.h6 = h; } }, cls = (e, c, on) => e.classList.toggle(c, !!on);
const PIC = { mrvica: "how-crumb", boo: "how-boo", pucaj: "how-shoot", leti: "how-fly", poskok: "how-hop" }, pic = (k, t) => `<figure><img src="img/${PIC[k]}.webp" alt=""><figcaption>${t}</figcaption></figure>`;
export const TWISTS = { noc: ["Night", "Flashlights on!", "🔦"], glave: ["Big heads", "Doctors have no idea why.", "🎈"], debeli: ["Fat flock", "They are all fat. Good luck.", "🍔"], stuc: ["Hiccups", "The pigeon has the hiccups. Listen!", "🥤"], dupli: ["Double letter", "This letter counts twice.", "💌"], mjesec: ["Moon jump", "Hunters jump over houses.", "🌙"], div: ["Giant pigeon", "It grows when it takes off.", "🦖"] };

export function makeHud(X) { // X: pristup stanju iz main.js
  const TOUCH = X.TOUCH, store = X.store; let bo = 0, nr = [99, ""], beatU = 0, beatP = 0, noteU = 0, cardK = "", taskK = "", tick = 0, nom = null, cut = 0, moved = 0;
  const S = () => X.G.S, P = () => S().players, pid = () => X.G.pid, bird = () => X.G.P[pid()], amB = () => X.me === pid(), name = k => P()[k]?.name || "Someone", bn = () => name(pid()), tm = () => S().mode === "vrijeme", isMe = pl => P()[X.me]?.pl === pl;
  // jedan veliki natpis; važniji (p) prekida slabijega
  const beat = (a, b = "", s = 1.6, p = 1, c = "") => { if (X.time < beatU && p < beatP) return; $("#task").classList.remove("pop"); const e = $("#beat"); e.className = c; e.innerHTML = `<b>${esc(a)}</b>${b ? `<span>${esc(b)}</span>` : ""}`; void e.offsetWidth; e.classList.add("on"); beatU = X.time + s; beatP = p; if (p > 1) { noteU = 0; cls($("#note6"), "on", 0); } };
  // jedan mali redak ispod upute
  const note = (t, s = 2) => { if (X.time < beatU && beatP > 1) return; $("#task").classList.remove("pop"); $("#note6").textContent = t; cls($("#note6"), "on", 1); noteU = X.time + s; };
  const quiet = keep => { noteU = 0; cls($("#note6"), "on", 0); if (!keep) Fx.hush(); }; // nova faza: stara sitna poruka više ne vrijedi
  const left = v => Math.max(0, Math.ceil(v)), need = k => tm() ? S().goal - (P()[k].vr || 0) : S().need - (P()[k].pis || 0), worth = () => S().tw === "dupli" ? 2 : 1, point = () => tm() ? need(pid()) <= 20 : need(pid()) <= worth(); // može li golub pobijediti već u ovoj rundi
  const hearts = (n, of = 0) => `<em class="hp">${Array.from({ length: Math.max(n, of) }, (_, i) => `<i class="${i < n ? "" : "o"}"></i>`).join("")}</em>`;

  const kr = (pl, h) => S().crown && S().crown.pl === pl ? h ? "<i>👑</i> " : "👑 " : ""; // tko nosi krunu iz prošlog meča
  // ---------------- kartice ----------------
  function board(now) { // ljestvica na kartici: tko koliko ima
    const s = S(), L = Object.entries(P()).map(([k, p]) => ({ k, ...p })).sort((a, b) => (tm() ? b.vr - a.vr : b.pis - a.pis) || (a.pl > b.pl ? 1 : -1)); return `<div class="brd">${L.map(p => `<div class="${p.k === X.me ? "me" : ""}"><b>${kr(p.pl, 1)}${p.k === X.me ? "You" : esc(p.name)}</b>${tm() ? `<span class="s"><u style="width:${Math.min(100, p.vr / s.goal * 100).toFixed(0)}%"></u><q>${Math.floor(p.vr)} s</q></span>` : `<span class="l">${Array.from({ length: s.need }, (_, i) => `<i class="${i < p.pis ? "on" : ""} ${p.pl === now && i < p.pis && i >= p.pis - worth() ? "new" : ""}"></i>`).join("")}</span>`}</div>`).join("")}</div>`;
  }
  function card() {
    const s = S(), e = $("#rc6"), n = left(s.wait), les = s.les, on = (s.ph === "card" || s.ph === "res" || s.ph === "les") && !s.end; if (!on) { if (cardK) { cardK = ""; e.hidden = true; } return; }
    const k = [s.ph, s.round, X.me, pid(), X.les ? 1 : 0].join(); if (k !== cardK) {
      cardK = k; e.hidden = false; e.className = s.ph; void e.offsetWidth; e.classList.add("in"); const b = amB(), g = bn(), seen = store.get(b ? "c6b" : "c6h", 0), T = s.tw && TWISTS[s.tw], kn = s.crown && Object.values(P()).find(p => p.pl === s.crown.pl)?.name;
      if (s.ph === "les") { // kraj lekcije: cijela igra u tri sličice i jedan gumb
        e.innerHTML = `<div class="box"><h2>That's it!</h2><p>First to bring Aunt Rose 3 letters wins.</p><div class="stp">${pic("boo", "Hunters shout BOO! and find the odd one")}${pic("pucaj", "Whoever hits it last is the pigeon")}${pic("leti", "The pigeon eats, then flies to Aunt Rose")}</div><button class="big" id="les6">Play now</button></div>`; $("#les6").onclick = () => X.lessonEnd();
      } else if (les && s.ph === "res") e.innerHTML = `<div class="box"><h2>You delivered it!</h2><p>That's one letter. The first player with 3 letters wins.</p><div class="nxt me"><small>Round 2</small><b>You're the pigeon again</b><small>This time you hide among real pigeons.</small></div></div>`, play("pismo");
      else if (s.ph === "card") {
        if (!les) store.set(b ? "c6b" : "c6h", seen + 1); const steps = seen < 2 || les ? b ? pic("mrvica", "Eat 3 golden crumbs") + pic("poskok", "Hop when someone shouts BOO!") + pic("leti", "Then fly to Aunt Rose") : pic("mrvica", "It has to eat 3 golden crumbs") + pic("boo", "Shout BOO! It jumps too late") + pic("pucaj", "Shoot it and take its body") : "";
        e.innerHTML = `<div class="box"><h6>${les ? "Lesson, part 2" : `Round ${s.round}${s.round === 1 && s.lg ? ` · You vs the ${K.LIGA[s.lg - 1][0]}` : ""}${point() ? " · Match point" : T && s.round > 1 && !s.party ? " · Surprise!" : ""}`}</h6><h2>${b ? "You are the pigeon" : `${esc(g)} is the pigeon`}</h2>${T ? `<p class="tw"><i>${T[2]}</i><b>${T[0]}.</b> ${T[1]}</p>` : `<p>${point() ? b ? tm() ? "Stay alive and you win!" : "Deliver this letter and you win!" : tm() ? `${esc(g)} can win this round. Don't let that happen!` : `If ${esc(g)} delivers this letter, ${esc(g)} wins!` : s.round === 1 && s.crown && seen > 1 && kn ? isMe(s.crown.pl) ? "👑 You wear the crown. Don't lose it!" : `👑 ${esc(kn)} wears the crown. Take it!` : b ? "Hide in the flock. Nobody knows which one you are." : `It hides in the flock. Find it.`}</p>`}${steps ? `<div class="stp">${steps}</div>` : ""}<div class="cnt"></div></div>`;
      } else {
        const nw = store.get("r6", 0) < 5; store.set("r6", store.get("r6", 0) + 1); const r = s.res, me = isMe(r.id), who = Object.values(P()).find(p => p.pl === r.id)?.name || "", nx = isMe(r.nx), nn = Object.values(P()).find(p => p.pl === r.nx)?.name || "", ok = r.how === "dostava";
        e.innerHTML = `<div class="box"><h2>${ok ? me ? "You delivered it!" : `${esc(who)} delivered a letter!` : me ? "Too slow!" : `${esc(who)} was too slow!`}</h2><p>${ok ? tm() ? `+${K.TIME.rose} seconds` : worth() > 1 ? "Double letter: +2" : me ? "One letter closer to the win." : "" : "Aunt Rose went home. No letter."}</p>${board(ok ? r.id : "")}<div class="nxt ${nx ? "me" : ""}"><small>Next pigeon${r.sp ? ' <q>🎁 Surprise round!</q>' : ""}</small><b>${nx ? "You!" : esc(nn)}</b><small>${r.why === "hit" ? nx ? "You were the last to hit it" : nw ? "The last one to hit the pigeon goes next" : "Was the last to hit it" : nx ? "You waited the longest" : "Waited the longest for a turn"}</small></div></div>`; play(ok ? "pismo" : "krivo");
      }
    }
    if (s.ph === "card") { const c = e.querySelector(".cnt"); if (c && c.n !== n) { if (c.n !== undefined && n > 0 && n < 4) play("odbroj"); c.n = n; c.textContent = n > 3 ? "" : n || ""; c.classList.remove("p"); void c.offsetWidth; c.classList.add("p"); } }
  }
  // ---------------- uputa na vrhu ----------------
  function task() {
    const s = S(), b = amB(), g = bn(), e = $("#task"), on = (s.ph === "hide" || s.ph === "race") && !s.end; e.hidden = !on; if (!on) { taskK = ""; return; } const q = s.les?.task?.(b) || null, hp = s.hp || 1, safe = s.t < s.safe; let ic, a, t, c, hot = 0, cap = "";
    if (s.ph === "hide") { ic = b ? "🥨" : "🔎"; a = b ? "Eat the golden crumbs" : `Which one is ${g}?`; t = `${hearts(s.eat, RND.need)}${b ? s.eat ? "Getting fat. Good!" : "Each crumb is a heart" : s.eat ? "It's getting fat!" : "It has to eat the golden crumbs"}`; const n = left(s.pe - s.t); c = n; cap = b ? "you fly in" : "flies in"; hot = n <= 5; }
    else { ic = b ? "💌" : "🎯"; a = b ? "Fly to Aunt Rose!" : `Shoot ${g}!`; t = `${hearts(hp)}${b ? hp > 1 ? "Every hit costs a heart" : "Last heart! Don't get hit" : hp > 1 ? "The last hit makes you the pigeon" : "One more hit and you're the pigeon!"}`; const F = s.fin; c = F ? `${Math.max(0, Math.round(Math.hypot(X.bv.x - F.x, X.bv.z - F.z) - RACE.r))}<small>m</small>` : ""; hot = F && F.u - s.t < 5; }
    if (tm() && need(pid()) <= 10.5) { cap = b ? "you win in" : "wins in"; c = left(need(pid())); t = b ? "Stay alive and you win!" : `${esc(g)} wins in ${c} seconds!`; hot = 1; if (c > 0 && c < 6 && c !== tick) play("odbroj"); tick = c; }
    if (q) { ic = q[0]; a = q[1]; t = q[2] ?? ""; c = q[3] ?? ""; cap = ""; }
    const h0 = e.h6; set(e, `<i>${ic}</i><div><b>${esc(a)}</b><span>${t}</span></div>${c !== "" ? `<u class="${hot ? "hot" : ""}">${cap ? `<em>${cap}</em>` : ""}${c}</u>` : ""}`); if (innerWidth <= 640 && e.h6 !== h0) $("#h6").style.setProperty("--th", e.offsetHeight + "px"); /* uspravan mobitel: uputa zna imati dva ili tri retka */ const k = s.ph + s.round + X.me + (s.les?.n ?? ""); if (k !== taskK) { taskK = k; e.classList.remove("pop"); if (q ? X.time > beatU && s.ph === "hide" && !(s.les.n === "eat" && s.eat) : s.ph === "hide" && store.get(b ? "c6b" : "c6h", 0) < 5) { void e.offsetWidth; e.classList.add("pop"); } }
  }
  // ---------------- tko koliko ima ----------------
  function score() {
    const s = S(), e = $("#sc6"), on = !s.les && (s.ph === "hide" || s.ph === "race") && !s.end; e.hidden = !on; if (!on) return; const L = Object.entries(P()).map(([k, p]) => ({ k, ...p })).sort((a, b) => (tm() ? b.vr - a.vr : b.pis - a.pis) || (a.pl > b.pl ? 1 : -1));
    set(e, `<h6>First to ${tm() ? `${s.goal} s` : `${s.need} letters`}</h6>` + L.map(p => `<div class="${p.k === X.me ? "me " : ""}${p.k === pid() ? "g" : ""}"><b>${kr(p.pl, 1)}${p.k === X.me ? "You" : esc(p.name)}</b>${tm() ? `<span class="s"><u style="width:${Math.min(100, p.vr / s.goal * 100).toFixed(0)}%"></u><q>${Math.floor(p.vr)}</q></span>` : `<span class="l">${Array.from({ length: s.need }, (_, i) => `<i class="${i < p.pis ? "on" : ""}"></i>`).join("")}</span>`}</div>`).join(""));
  }
  // ---------------- najviše dva gumba ----------------
  function keys(dt) {
    const s = S(), b = amB(), p = X.G.P[X.me], e = $("#keys6"), on = !s.wait && (s.ph === "hide" || s.ph === "race") && !s.end && !(p.fall || p.mob > 0); cls(document.body, "hop6", b && X.L.boo && !X.L.boo.d);
    const LK = s.les?.keys?.(b), cd = b ? s.ph === "race" ? clamp((X.L.dash || 0) - s.t, 0, 9) / RND.dash[1] : 0 : s.ph === "hide" ? clamp((X.L.cd.boo || 0) - X.time, 0, 9) / K.BOO.cd : 0, A = !on ? [] : LK ? LK.map(q => q[0] === "Space" && !q[3] ? [q[0], q[1], cd] : q) : b ? s.ph === "hide" ? [["Space", "Hop", 0, X.L.boo && !X.L.boo.d ? "hot" : ""]] : [["Space", "Faster", cd], ["Click", "Poop", clamp(X.L.poop || 0, 0, 4) / 4]] : s.ph === "hide" ? [["Space", "BOO!", cd, !X.G.ub && !cd ? "hot" : ""], ["Click", "Shoot", 0]] : [["Click", "Shoot", 0], ["Space", "Jump", 0]];
    if (TOUCH) { const B = { fire: b ? s.ph === "race" ? "POOP" : "" : "FIRE", jump: b ? s.ph === "race" ? "FASTER" : "HOP" : s.ph === "hide" ? "BOO!" : "JUMP" }; for (const k in B) { const q = $(`#touch [data-k=${k}]`); q.hidden = !on || !B[k] || LK && !LK.some(a => a[0] === (k === "fire" ? "Click" : "Space")); if (B[k] && q.textContent !== B[k]) q.textContent = B[k]; q.style.setProperty("--cd", (k === "jump" ? cd : b ? clamp(X.L.poop || 0, 0, 4) / 4 : 0).toFixed(2)); cls(q, "hot", LK ? LK.some(a => a[3] && a[0] === (k === "fire" ? "Click" : "Space")) : k === "jump" && (b ? X.L.boo && !X.L.boo.d : !X.G.ub && s.ph === "hide")); cls(q, "big", b ? k === "jump" : k === "fire"); } $("#stick").hidden = !on; cls($("#stick"), "hot", s.les?.n === "walk" || s.les?.n === "eat" && !s.eat); e.hidden = true; return; }
    e.hidden = !A.length; set(e, A.map(([k, n, , c]) => `<div class="${c || ""}"><kbd>${k}</kbd><b>${n}</b><u></u></div>`).join("")); [...e.children].forEach((d, i) => { const v = A[i]?.[2] || 0; cls(d, "w", v > 0); d.lastChild.style.width = (v * 100).toFixed(0) + "%"; });
  }
  // ---------------- oznake u svijetu ----------------
  function marks() {
    const s = S(), b = amB(), bv = X.bv, mark = X.mark; if (s.end || s.ph === "res" || s.ph === "les") return; s.les?.marks?.(mark);
    if (s.ph === "hide") {
      if (b) { let k = 0; for (const [i, q] of s.cr.entries()) if (!q.e) { mark("cr" + i, "mrva", "", q.x, q.y + 1.1, q.z, 0); k++; } }
      else { if (nom && s.t < nom.u) mark("nom", "zona", "Eaten here!", nom.x, nom.y + 1.6, nom.z, 0); if (s.red && s.t < s.red.u && !s.les) mark("red", "golub", "It didn't jump!", bv.x, bv.y, bv.z, 0); }
    } else if (s.ph === "race" && s.fin) {
      const F = s.fin; mark("rz", "ruza", "Aunt Rose", F.x, F.y + 2.6, F.z, b ? 1 : 0); if (!b) mark("gol", "golub", kr(P()[pid()]?.pl) + bn(), bv.x, bv.y, bv.z); else for (const id in X.views) if (X.time < (X.views[id].ci || 0)) { const v = X.views[id]; mark("c" + id, "cilja", "Aiming at you!", v.x, v.y + 1.7, v.z); }
    }
    if (b && s.ph === "hide") for (const id in X.G.P) if (id !== X.me) { const h = X.G.P[id], v = X.views[id]; if (X.time < (v?.ci || 0) && P()[id]) mark("c" + id, "cilja", "Aiming at you!", v.x, v.y + 1.7, v.z); }
    if (!b || s.ph === "race") for (const id in X.views) if (id !== X.me && X.G.P[id] && id !== pid()) { const v = X.views[id]; const c = kr(P()[id]?.pl); mark("t" + id, "tim", c + name(id), v.x, v.y + (c ? 2.45 : 2.3), v.z, 0); }
  }
  function frame(dt) { const s = S(), t = X.time; if (s.slow && s.t < s.slow.u) { const x = dt / s.slow.k - dt; beatU -= x; noteU -= x; } if (bo && t > bo) { bo = 0; if (s.ph === "hide" && !amB() && !s.red) note("They all jumped. Try another spot", 1.9); } close(); card(); task(); score(); keys(dt); marks(); if (t > beatU) $("#beat").classList.remove("on"); if (t > noteU) cls($("#note6"), "on", 0); cls($("#hud"), "slow", s.slow && s.t < s.slow.u); if (cut > 0 && (cut -= dt) <= 0) cls($("#cut6"), "on", 0); }

  // najbliži susret u traženju: „stajao si 1,4 m od njega”
  function close() { const s = S(); if (s.ph !== "hide" || s.wait || s.les) return; const b = amB(), bv = X.bv; for (const id in X.G.P) if (id !== pid() && (b || id === X.me)) { const v = id === X.me ? X.G.P[id] : X.views[id] || X.G.P[id], d = Math.hypot(v.x - bv.x, v.z - bv.z); if (d < nr[0]) nr = [d, id]; } }
  // ---------------- događaji ----------------
  const from = o => { const s = S(); for (const k in o) if (o[k] !== undefined) s[k] = o[k]; }, goState = g => g && from({ ev: S().tw === "div" ? ["div"] : S().ev, ph: "race", q: g.q, q0: g.q0, qt: g.qt, ar: g.ar, ar0: g.ar0, fin: g.F, pe: g.F.u, away: {}, fan: [], boo: null, circ: null, red: null });
  // zamjena sjedala kod gosta i moje novo tijelo
  function swap(e, hit) {
    const s = S(), L = P(); if ((s.sw || 0) !== e.n) { const A = L[e.a], B = L[e.b]; L[e.a] = B; L[e.b] = A; B.role = "golub"; A.role = A.my; s.sw = e.n; s.done = B.pis; if (hit) Object.assign(X.G.P[e.b], { x: e.hx, y: e.hy, z: e.hz, yaw: e.hw }); }
    const was = X.me; if (was === e.a) X.me = e.b; else if (was === e.b) X.me = e.a; X.names(); if (X.me !== was) X.enter(hit); return X.me !== was;
  }
  function flyOff() { const p = X.G.P[X.me], F = S().fin; if (p.perched) Sim.flush(p); p.act = 0; p.en = 100; p.cs = 0; if (F) p.yaw = X.look.yaw = Math.atan2(-(F.P[1][0] - p.x), -(F.P[1][1] - p.z)); X.look.pitch = p.pitch = 0; X.L.boo = null; X.L.boost = 1; X.L.dash = 0; }
  function on(e) { // vraća true ako je događaj ovdje do kraja obrađen
    const s = S(), host = X.isHost, b = amB();
    switch (e.k) {
      case "kartica": {
        X.L.ms = 0; if (!host) { from({ ph: "card", wait: e.s, pe: s.t + e.s, round: e.n, roundT: 0, q: e.q, ar: e.ar, q0: -1, ar0: -1, away: e.away, po: {}, fan: [], cr: e.cr, circ: e.circ, eat: 0, hp: 1, nk: 0, fin: null, boo: null, tw: e.tw, ev: e.ev }); s.red = s.slow = s.res = null; s.reveal = s.safe = 0; } if (e.sw) swap(e.sw, 0); if (!X.L.soul) X.enter(0);
        const p = X.G.P[X.me]; if (amB()) { Object.assign(p, { x: e.b[0], y: e.b[1], z: e.b[2], yaw: e.b[3], perched: 1, act: 1, sp: 0, vx: 0, vy: 0, vz: 0, lift: 0, pitch: 0, stun: 0, turbo: 0 }); X.look.yaw = X.openView(p); X.look.pitch = -.2; } else { const h = e.H[X.me]; if (h) Object.assign(p, { x: h[0], y: h[1], z: h[2], yaw: h[3], pitch: 0, vx: 0, vy: 0, vz: 0, fall: 0, mob: 0, launch: null, ground: true }); X.look.yaw = p.yaw; X.look.pitch = -.1; } if (!host) for (const id in e.H) if (id !== X.me) { const h = e.H[id]; Object.assign(X.G.P[id], { x: h[0], y: h[1], z: h[2], yaw: h[3], fall: 0, launch: null, mob: 0 }); }
        X.fresh(); X.weather(); nom = null; beatU = bo = 0; nr = [99, ""]; quiet(); cls($("#cut6"), "on", 1); cut = .12; play("kartica"); return true; }
      case "stuc": if (X.bv) X.bv.hs = X.time - .12; if (b) note("Hic!", .9); return true;
      case "trazi": if (!host) from({ ph: "hide", wait: 0, pe: s.t + e.s }); play("kreni"); return true;
      case "trka": if (!host && !s.fan.some(f => f.t === e.f.t)) s.fan = [...s.fan, e.f]; return true;
      case "njam": if (!host) { s.eat = e.n; s.hp = e.hp; if (s.cr[e.i]) s.cr[e.i].e = s.t; } nom = { x: e.x, y: e.y, z: e.z, u: s.t + 2.4 }; if (b) { X.bv.pop = X.time; X.shake(.15); if (e.n >= RND.need) beat("FULL!", "Here we go…", .7, 3); else beat(["", "NOM!", "NOM NOM!"][e.n], "+1 heart", 1.2, 2, "sm good"); } else if (e.n < RND.need) note(`${bn()} ate a crumb. ${e.n} of ${RND.need}`, 2.4); return true;
      case "trbuh": return true;
      case "lekcija": beatU = 0; $("#beat").classList.remove("on"); quiet(); play("pismo"); X.lessonDone(); return true;
      case "les": if (e.t === "hop") beat("Perfect!", "Nobody noticed you", 1.4, 3, "sm good"); return true;
      case "boo": if (e.id === X.me && s.les && e.in) return true; if (e.id === X.me) note(s.les && !e.in ? "Percy is too far away. Get closer" : e.n ? "Who didn't jump?" : "No pigeons close enough", 1.6), bo = e.n && !s.les ? X.time + 1.75 : 0; else if (b && e.in) { X.L.boo = { u: s.t + K.BOO.win + .15, d: 0 }; play("nisan"); } return true;
      case "poskok": if (X.bv) X.bv.hs = X.time; return true;
      case "odao": bo = 0; if (!host) s.red = { t: s.t, u: s.t + e.s }; X.L.boo = null; if (b) { X.shake(.6); beat("They saw you!", "You didn't hop. Walk away!", 1.7, 3, "bad"); } else if (!s.les) { quiet(1); beat("That one didn't jump!", "", 1.5, 3, "up"); } return true;
      case "krivi": X.views[e.id]?.o.flinch(); if (e.id === X.me) beat("Wrong pigeon!", "", 1.1, 3, "bad"); else note(`${name(e.id)} shot the wrong pigeon`, 1.8); return true;
      case "napad": if (e.id === X.me) { const p = X.G.P[X.me]; p.mob = e.s || K.MOB_T; p.fall = 0; X.stop(); } return true;
      case "nosi": if (e.id === X.me) { const p = X.G.P[X.me]; p.mob = e.s; p.fall = 0; X.stop(); beat("Wrong again!", "The flock takes you for a ride", 2.2, 4, "bad"); X.shake(.6); } else note(`The flock takes ${name(e.id)} for a ride`, 2.2); return true;
      case "utrka": {
        if (!host) { goState(e); s.hp = e.hp; s.nk = e.nk; s.safe = e.sf; s.slow = e.slow; } quiet(); play("usporeno"); play("potjera"); X.fresh(1); if (b) { flyOff(); beat(e.how === "hit" ? "They found you!" : e.how === "time" ? "Time's up!" : "FULL! FLY!", e.how === "time" ? "You're still thin. Careful!" : e.how === "burp" && nr[0] < 2.2 && store.get("c6b", 0) > 2 ? `${name(nr[1])} was ${nr[0].toFixed(1)} m away from you!` : "Follow the coins to Aunt Rose", 1.25, 4); X.shake(.5); }
        else { if (e.by === X.me) X.hitm(); beat(e.by === X.me ? "You found it!" : e.how === "hit" ? `${name(e.by)} found ${bn()}!` : `There! That's ${bn()}!`, e.how !== "hit" && nr[0] < 2.6 && store.get("c6h", 0) > 2 ? `You stood ${nr[0].toFixed(1)} m away from it!` : "Shoot it before it reaches Aunt Rose", 1.25, 4); X.shake(.35); X.L.pan = 1; } return true; }
      case "novcic": if (s.fin) s.fin.g = e.g; if (b) { const p = X.G.P[X.me]; p.cs = Math.min(1, (p.cs || 0) + RND.coin); X.L.boost = Math.max(X.L.boost || 0, .3); } return true;
      case "nalet": if (e.id !== undefined && !b && X.bv) { play("nalet", X.bv); } return true;
      case "perje": if (!host) { s.hp = e.hp; s.nk = e.nk; if (s.ph === "race") s.safe = s.t + e.s; } if (b) { X.hurt(.7); X.shake(.8); const p = X.G.P[X.me]; p.turbo = Math.max(p.turbo || 0, .6); X.L.boost = 1; if (s.ph === "race") beat("Ouch!", e.nk ? "One heart left!" : `${e.hp} hearts left`, 1.3, 3, "bad"); } else if (e.id === X.me) { X.hitm(); X.L.ms = 0; if (s.ph === "race") beat("Hit!", e.nk ? "One more and you're the pigeon!" : `${e.hp} hearts left`, 1.2, 3); } else if (s.ph === "race") note(`${name(e.id)} hit ${bn()}`, 1.4); return true;
      case "zamjena": {
        const thief = e.an; if (!host) { goState(e.go); s.fin = e.F; s.hp = e.hp; s.nk = 0; s.safe = e.sf; s.slow = e.slow; } quiet(); const ch = swap(e, 1); play("usporeno"); if (e.go) play("potjera"); X.fresh(1, 1); if (X.bv) X.bv.hit = X.time; if (e.ran) play("mig", { x: e.F.fx, y: e.F.y, z: e.F.fz });
        if (ch && amB()) { flyOff(); X.hitm(); beat("You are the pigeon!", e.ran ? "Aunt Rose ran off! Follow the coins" : e.rv ? `Sweet revenge on ${e.bn}!` : "Fly to Aunt Rose!", 1.7, 5, "good"); store.set("st6", store.get("st6", 0) + 1); } else if (ch) beat(e.rn > 1 ? `${thief} took your body again!` : `${thief} took your body!`, `You hunt now. Shoot ${thief}!`, 1.7, 5, "bad"); else beat(`${thief} took ${e.bn}'s body!`, `${e.bn} hunts now. Shoot ${thief}!`, 1.6, 4); return true; }
      case "dostava": { const p = P()[e.id]; if (p && !host) { p.pis = e.n; p.vr = Math.max(p.vr || 0, e.v || 0); } return true; }
      case "rezultat": if (!host) from({ ph: "res", wait: e.s, pe: s.t + e.s, res: { how: e.how, id: e.id, nx: e.nx, why: e.why, sp: e.sp }, safe: 1e9, ev: s.tw === "div" ? [] : s.ev }); if (b) Object.assign(X.G.P[X.me], { x: e.b[0], y: e.b[1], z: e.b[2], yaw: e.b[3], perched: 1, act: 0, sp: 0, vx: 0, vy: 0, vz: 0, turbo: 0, lift: 0, pitch: 0, bank: 0 }); X.stop(); beatU = 0; quiet(); X.L.rc = null; for (const k of ["#splat", "#net"]) $(k).classList.remove("on"); return true;
      case "skoro": beat(b ? "10 more seconds!" : `${bn()} wins in 10 seconds!`, b ? "Stay the pigeon and you win" : "Shoot it!", 2, 4, b ? "good" : "bad"); play("potjera"); return true;
      case "pad": if (e.id === X.me) { if (e.s) { Sim.applyFall(X.G.P[X.me], e); X.shake(.6); X.stop(); } note({ izmet: "You slipped on poop!", torba: "Aunt Rose guards her door!", visina: "Hard landing", bonk: `${name(e.by)} knocked you over!` }[e.how] || "", 1.8); } else if (e.how === "bonk" && e.by === X.me) { X.hitm(); note(`You knocked ${name(e.id)} over!`, 1.6); } return true;
      case "pljas": if (e.id === X.me) { X.splat(); note(`${bn()} pooped on you!`, 2); } else if (e.id && b && !e.f) { X.hitm(); note(`Bullseye! Right on ${name(e.id)}`, 1.8); } return true;
      case "close": { const cm = Math.max(10, Math.round((e.m - .3) * 10) * 10); if (b) { X.L.boost = 1; if (e.how === "metak") note(`Missed you by ${cm} cm!`, 1.1); play("coin"); } else if (e.id === X.me && e.how === "metak") note(`So close! Missed by ${cm} cm`, 1.1); return true; }
      case "torba": case "runda": case "munja": case "skriven": return true;
    }
    return false;
  }
  // ---------------- moj golub ----------------
  // u jatu: hoda onamo kamo pokažeš, kljuca sam od sebe, Space je poskok; u zraku: leti sam po novčićima, ti skrećeš, Space je nalet
  function fly(dt, on) {
    const s = S(), p = X.G.P[X.me], L = X.L, k = X.key, tch = X.tch, look = X.look, f = on ? clamp((k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0) + tch.f, -1, 1) : 0, r = on ? clamp((k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + tch.r, -1, 1) : 0, inp = { yaw: p.yaw, pitch: 0, fwd: false, brake: false, up: false, boost: false }; L.poop = Math.max(0, (L.poop || 0) - dt); p.en = 100; p.easy = 0;
    if (s.ph !== "race") {
      const m = Math.hypot(f, r); if (L.boo && s.t > L.boo.u) L.boo = null; if (on && s.ph === "hide" && X.press.Space && X.time > (L.hp || 0)) { L.hp = X.time + .6; if (L.boo) L.boo.d = 1; X.act({ a: "poskok" }); }
      if (m > .25) { inp.yaw = look.yaw - Math.atan2(r, f); inp.fwd = true; const g = runWith(s, p, inp.yaw); p.ws = g ? K.RUN : RND.walk * Math.min(1, m + .1); L.st = X.time; } else { const w = (X.time - (L.st || 0)) % 2.6; inp.brake = w > .5 && w < 1.9; }
      Sim.stepBird(p, inp, dt, s.ev); const c = s.circ, d = c ? Math.hypot(p.x - c.x, p.z - c.z) : 0; if (c && d > c.r - .7) { p.x = c.x + (p.x - c.x) / d * (c.r - .7); p.z = c.z + (p.z - c.z) / d * (c.r - .7); }
    } else {
      if (p.perched && on) Sim.flush(p); const F = s.fin; if (on && r) look.yaw = wrap(look.yaw - r * 1.9 * dt); if (look.dx || look.dy || r) L.st = X.time; if (F && X.time - (L.st || 0) > .45) { const g = Sim.raceAim(F, p); look.yaw = wrap(look.yaw + wrap(Math.atan2(-(g[0] - p.x), -(g[1] - p.z)) - look.yaw) * damp(1.9, dt)); look.pitch = lerp(look.pitch, clamp((2.4 - p.y) * .12, -.3, .3), damp(1.5, dt)); }
      if (on && X.press.Space && s.t > (L.dash || 0)) { L.dash = s.t + RND.dash[1]; p.turbo = RND.dash[0]; L.boost = 1; play("nalet"); X.act({ a: "nalet" }); } if (on && X.press.fire && !L.poop) { L.poop = 4; X.act({ a: "izmet", x: +p.x.toFixed(2), y: +(p.y - .45).toFixed(2), z: +p.z.toFixed(2), vx: +(p.vx * .8).toFixed(2), vy: +(Math.min(0, p.vy) - 1).toFixed(2), vz: +(p.vz * .8).toFixed(2) }); }
      p.cs = Math.max(0, (p.cs || 0) - dt * .4); p.hk = pace(s, p.cs); p.hv = 1; inp.yaw = look.yaw; inp.pitch = look.pitch; inp.fwd = true; Sim.stepBird(p, inp, dt, s.ev);
    }
    if (p.landed) p.landed = 0; if (p.bonk) { play("udar"); X.shake(.3); Fx.feathers(p.x, p.y, p.z, 5, { v: 3 }); p.bonk = 0; } p.splash = 0; L.fl = (L.fl || 0) + dt * (p.flap ? 1 : 0); if (L.fl > .26) { L.fl = 0; play("krilo"); }
  }
  // kamera na kraju runde: golub i teta Ruža, da svi vide što se dogodilo
  function resCam(dt, cam) {
    const s = S(), F = s.fin, L = X.L, b = X.bv; if (!F) return; if (!L.rc) { const a0 = Math.atan2(b.x - F.x, b.z - F.z); let top = -9; L.rc = { a: a0 + 1.15, d: 3 }; for (let i = 0; i < 24; i++) { const a = a0 + i * .262, d = Math.min(4.6, ray(F.x, F.y + 1.5, F.z, Math.sin(a), .1, Math.cos(a), 5) - .4), v = d - Math.abs(Math.abs(wrap(a - a0)) - 1.15) * 1.4; if (v > top) { top = v; L.rc = { a, d: Math.max(1.6, d) }; } } L.rcP = cam.position.clone(); L.rcQ = cam.quaternion.clone(); L.rcT = 0; }
    L.rcT += dt; const u = clamp(L.rcT / .5, 0, 1), k = u * u * (3 - 2 * u), q = L.rc, a = q.a + L.rcT * .06, near = Math.hypot(b.x - F.x, b.z - F.z) < 6, tx = near ? (F.x + b.x) / 2 : F.x, tz = near ? (F.z + b.z) / 2 : F.z; cam.position.set(F.x + Math.sin(a) * q.d, F.y + 1.9, F.z + Math.cos(a) * q.d); cam.lookAt(tx, F.y + .95, tz); if (cam.aspect > 1.15) cam.rotateY(Math.atan(.36 * cam.aspect * Math.tan(29 * Math.PI / 180))); if (k < 1) { const e = cam.position.clone(), r = cam.quaternion.clone(); cam.position.lerpVectors(L.rcP, e, k); cam.quaternion.slerpQuaternions(L.rcQ, r, k); } cam.fov = lerp(cam.fov, cam.aspect < 1 ? 80 : 58, k);
  }
  function start() { $("#skip6").hidden = !S().les; cardK = taskK = ""; nom = null; beatU = noteU = cut = 0; $("#h6").hidden = false; cls($("#hud"), "v6", 1); $("#beat").className = ""; $("#note6").classList.remove("on"); cls($("#cut6"), "on", 0); for (const b of document.querySelectorAll("#touch>button")) if (!["fire", "jump"].includes(b.dataset.k)) b.hidden = true; }
  function stop() { $("#h6").hidden = $("#skip6").hidden = true; cls($("#hud"), "v6", 0); cls(document.body, "hop6", 0); for (const b of document.querySelectorAll("#touch>button")) { b.classList.remove("hot", "big"); b.style.removeProperty("--cd"); } $("#stick").hidden = false; }
  return { start, stop, frame, on, fly, resCam, beat, note, get task() { return $("#task").textContent; } };
}
