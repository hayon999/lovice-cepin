// Novo lice za zadnjega: na kraju meča pobjednik crta ravno po vrećici na glavi zadnjega, a zadnji je nosi cijeli idući meč.
// Crta li netko drugi, isti se potezi gledaju kako nastaju. Prizor (vrećica, kamera, flomaster) je u scenes.js, a sam crtež u bag.js.
import * as THREE from "three";
import { N, MAX, INK, packD, points, doodle, DOODLES, live, gridAt, spot, cleanD } from "./bag.js";
import { play } from "./audio.js";
import { clamp } from "./config.js";
const $ = s => document.querySelector(s), SEC = 20, WAIT = 14, W3 = new THREE.Vector3(), MUM = ["Mmmph!", "Mmf mmf?!", "Mmmh-mmm!", "Hmmpf.", "MMMPH!!"];
// cam: kamera; store: pamćenje na uređaju; pitch: visina glasa po liku; send(d, f): potezi drugima u sobi
export function makeFace({ cam, store, pitch, send }) {
  let Q = null, pend = null, shut = 0; const el = $("#dw"), rc = new THREE.Raycaster(), ndc = new THREE.Vector2(), inv = new THREE.Matrix4(), o = new THREE.Vector3(), d = new THREE.Vector3();
  const F = () => Q?.sc.fc, ready = () => { const f = F(); return !!f && f.on > 0 && f.k > .8 && !f.end; };
  // kamo na papiru pokazuje prst ili miš
  function grid(e) { const b = Q.sc.los.hatO(); if (!b) return null; const r = el.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); rc.setFromCamera(ndc, cam()); inv.copy(b.matrixWorld).invert(); return gridAt(o.copy(rc.ray.origin).applyMatrix4(inv), d.copy(rc.ray.direction).transformDirection(inv)); }
  const inside = g => g && g[0] > -4 && g[0] < N + 3 && g[1] > -4 && g[1] < N + 3, cell = v => clamp(Math.round(v), 0, N - 1), len = () => Q.L.reduce((a, s) => a + 2 + s.p.length * 2, 0);
  const pen = (x, y, down) => { const f = F(); if (!f) return; f.px = clamp(x, -9, N + 9); f.py = clamp(y, -6, N + 8); f.pz = down ? .004 : .035; f.down = down ? 1 : 0; };
  function add(x, y) { const s = Q.cur, l = s.p[s.p.length - 1]; if (l && Math.hypot(l[0] - x, l[1] - y) < 1.5) return; if (len() > MAX - 6) { Q.cur = null; note("Out of ink!"); return; } s.p.push([x, y]); Q.dirty = 1; if (Q.T > (Q.st || 0)) { Q.st = Q.T + .07; play("flom"); } }
  const mum = (big = 0) => { const m = $("#dwm"); m.textContent = big ? MUM[4] : MUM[Math.random() * 4 | 0]; m.className = ""; void m.offsetWidth; m.className = "on"; Q.mu = Q.T + 2.6 + Math.random() * 2.4; play("mmf", null, pitch(Q.my)); const f = F(); if (f) f.hit = Math.max(f.hit, big ? 1 : .4); };
  const note = t => { const c = $("#dwc"); c.textContent = t; c.className = "pop"; };
  el.addEventListener("pointerdown", e => { if (!Q || Q.mode !== "me" || Q.fin || !ready() || e.target.closest("button") || e.button > 0) return; e.preventDefault(); const g = grid(e); if (!inside(g)) return; try { el.setPointerCapture(e.pointerId); } catch { } Q.pid = e.pointerId; Q.cur = { c: Q.c, p: [] }; Q.L.push(Q.cur); add(cell(g[0]), cell(g[1])); pen(g[0], g[1], 1); if (!Q.t0) { Q.t0 = Q.T; $("#dwu").disabled = $("#dwd").disabled = false; mum(); } });
  el.addEventListener("pointermove", e => { if (!Q || Q.mode !== "me" || Q.fin || !ready()) return; const E = e.getCoalescedEvents?.() || []; for (const q of E.length ? E : [e]) { const g = grid(q); if (!g) continue; if (Q.cur && e.pointerId === Q.pid) { add(cell(g[0]), cell(g[1])); pen(clamp(g[0], 0, N - 1), clamp(g[1], 0, N - 1), 1); } else pen(g[0], g[1], 0); } el.classList.toggle("on", inside([F()?.px ?? 99, F()?.py ?? 99])); });
  const up = e => { if (Q?.cur && e.pointerId === Q.pid) { Q.cur = null; const f = F(); if (f) { f.pz = .035; f.down = 0; } if (Q.T > (Q.mu || 0)) mum(); } }; el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  $("#dwi").innerHTML = INK.map((c, i) => `<button type="button" data-c="${i}" aria-label="${["Black", "Red", "Blue", "White"][i]}" style="background:${c}"></button>`).join("");
  $("#dwi").onclick = e => { const b = e.target.closest("button"); if (!b || !Q) return; Q.c = +b.dataset.c; const f = F(); if (f) f.c = Q.c; ink(); play("klik"); };
  const ink = () => { for (const b of $("#dwi").children) b.classList.toggle("on", +b.dataset.c === Q.c); };
  $("#dwu").onclick = () => { if (!Q || Q.fin) return; Q.cur = null; Q.L.pop(); Q.dirty = 1; play("papir"); };
  $("#dwd").onclick = () => { if (Q?.mode === "me" && Q.L.length) finish(); };
  $("#dws").onclick = () => { if (!Q || Q.fin) return; if (Q.mode === "me") { Q.L = []; Q.no = 1; finish(); } else close(); };
  addEventListener("keydown", e => { if (!Q || el.hidden || e.repeat) return; if (e.code === "Enter" || e.code === "Space") { e.preventDefault(); if (Q.mode === "me") $("#dwd").click(); else $("#dws").click(); } });
  // gotovo: vrećica se pokaže slijeva i zdesna, pa rezultati
  function finish() { if (Q.fin) return; Q.fin = Q.T; Q.cur = null; Q.d = Q.no ? "" : packD(Q.L) || Q.d || doodle(Math.random() * DOODLES | 0, Math.random() * 1e6 | 0); const f = F(); if (f) { f.down = 0; f.pz = .3; f.show = Q.no ? 0 : 1; } live(Q.by, Q.who, Q.d); if (Q.mode === "me") send(Q.d, 1, Q.no); el.classList.add("fin"); if (Q.no) { Q.fin -= 2; } else { mum(1); play("raste", undefined, 3); } }
  function close() { const q = Q; if (!q) return; Q = null; shut = 1; el.hidden = true; if (q.no) q.sc.faceEnd(q.hat || ""); else { live(q.by, q.who, q.d || q.goal || ""); q.sc.faceEnd(); } q.done(q.no ? "" : q.d || q.goal || ""); }
  return {
    // mode: "me" crtam ja, "bot" crta računalo, "net" crta netko u sobi; done(d) kad je gotovo
    open(q) { const p0 = pend; this.stop(); pend = p0; Q = { L: [], c: 0, T: 0, n: 0, d: "", goal: "", ...q }; if (pend && Q.mode !== "me") { const p = pend; pend = null; setTimeout(() => this.recv(...p), 0); } pend = null; Q.sc.face(); live(Q.by, Q.who, ""); el.hidden = true; el.className = Q.mode === "me" ? "me" : "see"; $("#dwa").textContent = Q.a; $("#dwb").textContent = Q.b; const c = $("#dwc"); c.textContent = Q.t; c.className = ""; $("#dwm").className = ""; $("#dws").textContent = Q.mode === "me" ? "Show mercy" : "See results"; $("#dwu").disabled = $("#dwd").disabled = true; $(".dwt i").style.transform = ""; ink(); },
    get on() { return !!Q; }, get mode() { return Q?.mode; }, get by() { return Q?.pl; },
    stop() { shut = 0; pend = null; if (Q) { Q = null; el.hidden = true; } },
    // potezi iz sobe ili cijela šara računala; f: gotovo, no: poštedio ga je
    recv(s, f, no, bot) { if (!Q) { if (!shut) pend = [s, f, no, bot]; return; } if (Q.mode === "me") return; Q.goal = cleanD(s); Q.no = no ? 1 : 0; if (bot) Q.mode = "bot"; else if (f) Q.last = 1; if (points(Q.goal) < Q.n) { Q.n = points(Q.goal); Q.dirty = 1; } },
    // za probne igrače: gdje je na zaslonu točka papira
    at(gx, gy) { const b = Q?.sc.los.hatO(); if (!b || !ready()) return null; const v = b.localToWorld(spot(gx, gy, 0, W3)).project(cam()), r = el.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, ready, get state() { return Q && { mode: Q.mode, by: Q.by, who: Q.who, n: Q.L.length, t: Q.t0 ? Q.T - Q.t0 : 0, fin: !!Q.fin }; },
    frame(dt) {
      if (!Q) return; Q.T += dt; const f = F(); if (!f || !f.on) return; if (el.hidden && f.k > .55) { el.hidden = false; mum(); if (Q.mode === "me") f.px = 70; }
      if (Q.fin) { if (Q.T - Q.fin > 1.5) close(); return; }
      if (Q.mode === "me") {
        if (!Q.t0 && f.k >= 1 && !el.classList.contains("on")) { f.px = 33 + Math.cos(Q.T * 1.7) * 17; f.py = 28 + Math.sin(Q.T * 3.4) * 9; f.pz = .03; f.down = 0; } // dok se ne krene, flomaster lebdi nad papirom i mami
        if (Q.dirty) { Q.dirty = 0; live(Q.by, Q.who, packD(Q.L)); if (Q.net && Q.T > (Q.se || 0)) { Q.se = Q.T + .22; send(packD(Q.L), 0); } else Q.re = 1; } else if (Q.re && Q.net && Q.T > (Q.se || 0)) { Q.re = 0; Q.se = Q.T + .22; send(packD(Q.L), 0); }
        const l = Q.t0 ? SEC - (Q.T - Q.t0) : SEC, b = $(".dwt i"); b.style.transform = `scaleX(${clamp(l / SEC, 0, 1)})`; b.parentNode.classList.toggle("lo", l < 5); if (l < 5 && Math.ceil(l) !== Q.tk) { Q.tk = Math.ceil(l); if (Q.tk > 0) play("takt", null, 1); } if (l <= 0 || Q.net && !Q.t0 && Q.T > WAIT) finish(); return;
      }
      const L = points(Q.goal); if (!L) { f.px = 33 + Math.cos(Q.T * 1.7) * 15; f.py = 28 + Math.sin(Q.T * 3.4) * 8; f.pz = .05; if (Q.last && Q.no || Q.T > 45) { Q.fin = Q.T - 2; } return; }
      if (Q.n < L) { if (!Q.n && !(f.face && f.k >= 1)) return; const v = Q.mode === "bot" ? L / 2.5 : Math.max(26, (L - Q.n) * 3.2), a = Q.n; Q.n = Math.min(L, Q.n + v * dt); if (Math.ceil(Q.n) > Math.ceil(a) || Q.dirty) { const t = live(Q.by, Q.who, Q.goal, Q.n); if (t) { f.px = t.x; f.py = t.y; f.pz = .004; f.down = 1; f.c = t.c; } if (Q.T > (Q.st || 0)) { Q.st = Q.T + .08; play("flom"); } if (Q.T > (Q.mu || 0)) mum(); } }
      else { if (Q.dirty) live(Q.by, Q.who, Q.goal); f.down = 0; f.pz = .035; if (Q.mode === "bot" || Q.last) { Q.d = Q.goal; finish(); } } Q.dirty = 0;
    }
  };
}
