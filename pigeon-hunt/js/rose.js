// Teta Ruža na romobilu (iznenađenje "rom"): kad joj se golub približi, odveze se. Gdje je u kojem trenu, svi računaju isto iz S.fin.mv, pa i isječci.
import * as THREE from "three";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
import { clamp, ROM } from "./config.js";
import * as W from "./world.js";
import { arenas, route, rlen, floorAt, r1 } from "./sim.js";

const run = u => u <= 0 ? 0 : u < ROM.up ? ROM.v * u * u / (2 * ROM.up) : ROM.v * (u - ROM.up / 2);
const at = (P, s) => { for (let j = 1; j < P.length; j++) { const [x, z] = P[j - 1], X = P[j][0] - x, Z = P[j][1] - z, l = Math.hypot(X, Z) || 1e-6; if (s <= l || j === P.length - 1) { const k = clamp(s / l, 0, 1); return [x + X * k, z + Z * k]; } s -= l; } return P[0]; };
// pomakne cilj F na mjesto gdje je Ruža u času t; vraća kamo gleda, vozi li i koliko brzo
export function ride(F, t) {
  const m = F?.mv; if (!m) return null; const s = Math.min(m.l, run(t - m.t)), p = at(m.P, s), a = at(m.P, Math.max(0, s - .8)), b = at(m.P, Math.min(m.l, s + .8)), go = t > m.t && s < m.l - .01;
  F.x = p[0]; F.z = p[1]; F.y = Math.max(0, floorAt(p[0], p[1], (F.y || 0) + .7)); return { yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), go, v: go ? Math.min(1, (t - m.t) / ROM.up) * ROM.v : 0, s, end: m.l > 1 && s >= m.l - .01 ? t : 0 };
}
// kamo će pobjeći: na neki drugi trg, najradije u smjeru od goluba, i to putem na kojem nema zidova
export function plan(F, b, R) {
  const ax = F.x - b.x, az = F.z - b.z, al = Math.hypot(ax, az) || 1, L = []; W.QUARTERS.forEach((_, q) => arenas(q).forEach(c => { const X = c.x - F.x, Z = c.z - F.z, D = Math.hypot(X, Z); if (D > ROM.len[0] && D < 80) L.push([(X * ax + Z * az) / (D * al) + R() * .25, D, c]); }));
  let best = null, top = -1e9; for (const [v, D, c] of L.sort((x, y) => y[0] - x[0]).slice(0, 5)) { const P = route(F.x, F.z, c.x, c.z); if (!P.ok) continue; const l = rlen(P), X = P[1][0] - P[0][0], Z = P[1][1] - P[0][1], w = v + (X * ax + Z * az) / ((Math.hypot(X, Z) || 1) * al) - Math.max(0, l / D - 1.1) * 3; if (w > top) { top = w; best = P; } }
  if (!best) return null; const P = [best[0]]; let left = ROM.len[1]; for (let j = 1; j < best.length && left > 0; j++) { const [x, z] = best[j - 1], X = best[j][0] - x, Z = best[j][1] - z, l = Math.hypot(X, Z), k = Math.min(1, left / (l || 1)); P.push([x + X * k, z + Z * k]); left -= l; } const Q = P.map(q => [r1(q[0]), r1(q[1])]); return { P: Q, l: r1(rlen(Q)) };
}

// ---------------- romobil ----------------
let sc = null, G = null, wh = [], lv = 0; export const initRose = s => { sc = s; G = null; wh = []; };
function make() {
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .55, ...o }), K = { g: [], d: [], c: [], p: [] }, add = (k, g) => { g.deleteAttribute("uv"); K[k].push(g.index ? g.toNonIndexed() : g); }; G = new THREE.Group();
  add("g", new THREE.BoxGeometry(.2, .05, .78).translate(0, .15, -.02)); add("d", new THREE.BoxGeometry(.17, .012, .6).translate(0, .181, -.06)); add("g", new THREE.CylinderGeometry(.026, .032, .98, 10).translate(0, .49, 0).rotateX(-.16).translate(0, .14, .46)); add("g", new THREE.BoxGeometry(.15, .03, .24).rotateX(.25).translate(0, .235, -.44));
  add("d", new THREE.CylinderGeometry(.017, .017, .56, 8).rotateZ(Math.PI / 2).translate(0, 1.1, .3)); for (const s of [1, -1]) add("c", new THREE.CylinderGeometry(.026, .026, .13, 8).rotateZ(Math.PI / 2).translate(s * .245, 1.1, .3));
  add("c", new THREE.CylinderGeometry(.19, .15, .22, 14, 1, true).translate(0, .9, .57)); add("c", new THREE.CylinderGeometry(.15, .15, .015, 14).translate(0, .8, .57)); add("c", new THREE.TorusGeometry(.19, .016, 6, 18).rotateX(Math.PI / 2).translate(0, 1.01, .57));
  for (const [x, y, z, r] of [[.05, 1.02, .52, .4], [-.07, 1.05, .6, -.5], [.02, 1.0, .65, 1.1]]) add("p", new THREE.BoxGeometry(.2, .13, .012).rotateY(r).rotateX(-.35).translate(x, y, z)); // pisma u košari
  const mat = { g: M("#57c785"), d: M("#22302b"), c: M("#f6efdc", { side: THREE.DoubleSide }), p: M("#f2a7b8", { side: THREE.DoubleSide }) }; for (const k in K) { const m = new THREE.Mesh(mergeGeometries(K[k]), mat[k]); m.castShadow = true; G.add(m); }
  for (const z of [.47, -.46]) { const w = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(.105, .034, 8, 20).rotateY(Math.PI / 2), mat.d), h = new THREE.Mesh(new THREE.BoxGeometry(.03, .16, .03), mat.c), k = h.clone(); k.rotation.x = Math.PI / 2; w.add(t, h, k); w.position.set(0, .14, z); t.castShadow = true; G.add(w); wh.push(w); }
  const l = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color("#fff2c4").multiplyScalar(2.2) })); l.position.set(0, .82, .43); G.add(l); sc.add(G);
}
// r: gdje stoji Ruža (njezin lik), m: što kaže ride(); vraća visinu na koju je treba podići
export function romDraw(on, r, m, dt, t) { if (!on) { if (G) G.visible = false; return 0; } if (!G) make(); G.visible = true; const v = m?.v || 0; lv += (v - lv) * Math.min(1, dt * 6); G.position.copy(r.position); G.scale.setScalar(ROM.k); G.rotation.set(0, r.rotation.y, 0); G.rotateZ(Math.sin(t * 7) * .035 * clamp(v / 3, 0, 1)); G.rotateX(-clamp((v - lv) * .06, -.12, .12)); for (const w of wh) w.rotation.x += v * dt / .18; return .185 * ROM.k; }
