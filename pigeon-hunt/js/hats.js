// Pokrivala lovaca u golubljoj veličini: golub u letu nosi ono što nosi lovac igrača koji je trenutačno u njemu, pa se bez riječi vidi tko je ukrao tijelo.
// Prostor je isti kao kod poštarske kape: 0 je tjeme, z naprijed, polumjer oko .13. top: visina na koju sjeda kruna.
import * as THREE from "three";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
const C = h => new THREE.Color(h), P = THREE;
const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (k !== "position" && k !== "normal") g.deleteAttribute(k); const n = g.attributes.position.count, a = new Float32Array(n * 3), q = new THREE.Color(), v = new THREE.Vector3(), f = typeof c === "function" ? c : null, d = f ? null : C(c); for (let i = 0; i < n; i++) { q.copy(f ? f(v.fromBufferAttribute(g.attributes.position, i)) : d); a.set([q.r, q.g, q.b], i * 3); } g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; };
const cyl = (r1, r2, h, x = 0, y = 0, z = 0) => new P.CylinderGeometry(r1, r2, h, 28).translate(x, y, z), ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new P.SphereGeometry(r, 22, 14).scale(sx, sy, sz).translate(x, y, z), dome = (r, k) => new P.SphereGeometry(r, 28, 10, 0, 6.2832, 0, 1.5708).scale(1, k, 1);
const plume = (L, w, x, y, z, rx, rz, c) => paint(new P.SphereGeometry(.5, 10, 12).scale(w, L, w * .35).translate(0, L * .5, 0).rotateX(rx).rotateZ(rz).translate(x, y, z), c);
const visor = (r, w, c, y, z, t = .2) => paint(new P.CylinderGeometry(r, r, .012, 26, 1, false, -1.25, 2.5).scale(1, 1, w).rotateX(t).translate(0, y, z), c);
const H = {
  // Buck: smeđi šešir širokog oboda s narančastim perom
  strijelac: { top: .125, g: () => [paint(new P.LatheGeometry([[.001, .125], [.055, .128], [.084, .112], [.092, .03], [.096, .014], [.17, .012], [.19, .03], [.186, .018], [.165, -.002], [.09, -.004], [.001, -.004]].map(q => new P.Vector2(...q)), 34), "#7a5230"), paint(cyl(.0955, .099, .026, 0, .03, 0), "#3a2415"), plume(.17, .05, -.098, .028, -.01, -.25, .32, "#f08a2c")] },
  // Zora: zelena šilterica i debela crvena pletenica
  zamkar: { top: .1, g: () => [paint(dome(.118, .86).translate(0, .002, 0), "#3f7048"), paint(cyl(.119, .117, .016, 0, .003, 0), "#2c5134"), visor(.104, 1.55, "#2c5134", .004, .035), paint(ball(.014, 0, .104, 0), "#2c5134"), ...[0, 1, 2, 3, 4, 5, 6].map(i => paint(ball(.04 - i * .0028, i % 2 ? .008 : -.008, -.02 - i * .034 + (i ? 0 : .012), -.105 - Math.sin(i * .62) * .035, 1.15, .82, 1), i > 5 ? "#e8c34a" : "#c8512a"))] },
  // Steve: velike narančaste slušalice s antenom
  tehnicar: { top: .064, g: () => [paint(new P.TorusGeometry(.074, .0135, 10, 30, Math.PI).scale(1, 1, 1).translate(0, -.026, 0), "#23262c"), ...[-1, 1].flatMap(s => [paint(new P.CylinderGeometry(.05, .05, .034, 26).rotateZ(1.5708).translate(s * .076, -.034, 0), "#f0822c"), paint(new P.CylinderGeometry(.034, .038, .02, 26).rotateZ(1.5708).translate(s * .1, -.034, 0), "#23262c")]), paint(cyl(.0045, .0055, .2, .096, .1, -.02), "#cfd6da"), paint(ball(.02, .096, .206, -.02), "#ff4a3d"), paint(new P.CylinderGeometry(.0055, .0055, .1, 8).rotateX(1.2).translate(-.092, -.066, .05), "#23262c"), paint(ball(.021, -.09, -.084, .1), "#23262c")] },
  // Betty: visoka bijela pekarska kapa i punđa
  pekarica: { top: .2, g: () => [paint(cyl(.092, .086, .085, 0, .04, 0), "#f4f1ea"), ...[0, 1, 2, 3, 4, 5, 6].map(i => paint(ball(.062, Math.cos(i * .898) * .074, .118, Math.sin(i * .898) * .074, 1, .92, 1), "#ffffff")), paint(ball(.085, 0, .145, 0, 1, .7, 1), "#ffffff"), paint(cyl(.0945, .0935, .012, 0, .078, 0), "#7fb0d6"), paint(ball(.05, 0, -.022, -.105), "#8f3a22"), paint(ball(.026, 0, .02, -.135), "#8f3a22")] },
  // Hank: ravna karirana kapa s guščjim perima
  sokolar: { top: .088, g: () => [paint(new P.SphereGeometry(.118, 26, 16).scale(1.02, .6, 1.12).rotateX(.2).translate(0, .024, -.014), v => C(Math.abs(Math.sin(v.x * 34)) > .9 || Math.abs(Math.sin(v.z * 34)) > .9 ? "#c79a63" : "#8a5f38")), visor(.112, 1.35, "#6d4728", .004, .03, .14), paint(ball(.016, 0, .095, -.022), "#6d4728"), plume(.2, .05, -.085, .03, -.05, -.5, .5, "#ffffff"), plume(.21, .05, -.075, .03, -.07, -.62, .22, "#f4f6f8"), plume(.18, .045, -.095, .03, -.035, -.34, .78, "#ffffff")] },
  // Rocco: bijela kaciga s narančastom i plavom prugom i naočalama
  kaskader: { top: .122, g: () => [paint(new P.SphereGeometry(.124, 34, 22, 0, 6.2832, 0, 1.66).scale(.98, .92, 1.06).translate(0, .012, -.012), v => Math.abs(v.x) < .014 ? C("#2f6fc0") : Math.abs(v.x) < .042 ? C("#f08a2c") : C("#f7f6f1")), paint(new P.TorusGeometry(.12, .012, 8, 30).rotateX(1.5708).scale(.99, 1, 1.07).translate(0, .034, -.012), "#15171c"), ...[-1, 1].map(s => paint(ball(.04, s * .046, .05, .106, 1, .82, .5), "#15171c")), ...[-1, 1].map(s => paint(ball(.03, s * .046, .052, .116, 1, .8, .5), "#8fd0ea"))] }
};
const cache = {};
export const hatOf = k => H[k] ? cache[k] ??= { top: H[k].top, geo: mergeGeometries(H[k].g()) } : null;
