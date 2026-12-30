// Runda „Join the flock”: koga golub dotakne, dobije golublju glavu, krila i rep, a odjeću zadrži, pa se i dalje vidi tko je tko.
// Oblici su zajednički svima; svaki lik ima samo svoje mreže na kostima.
import * as THREE from "three";
import { feather, paint, merge } from "./pigeon.js";
import { seeThru } from "./xray.js";
import { clamp } from "./config.js";
const C = h => new THREE.Color(h), V = (x, y, z) => new THREE.Vector3(x, y, z), M = () => new THREE.Matrix4();
export const PG_TOP = .43; // vrh golublje glave iznad kosti glave: ondje sjede šešir i kruna
let G = null, mt = null;
// pero s korijenom u o; a je smjer ruke (širina pera), d smjer u kojem pero visi
const put = (g, o, a, d) => { const Z = d.clone().normalize().negate(), X = a.clone().addScaledVector(Z, -a.dot(Z)).normalize(), Y = Z.clone().cross(X); return g.applyMatrix4(M().makeBasis(X, Y, Z).setPosition(o)); };
function build() {
  const slate = C("#66768c"), light = C("#9fabb9"), dark = C("#39414e"), green = C("#2f8064"), purple = C("#66508a"), head = [], add = (g, col, x = 0, y = 0, z = 0) => head.push(paint(g.translate(x, y, z), col));
  // glava i sjajan vrat
  add(new THREE.SphereGeometry(.25, 36, 26).scale(.9, .96, 1.04), p => slate.clone().lerp(C("#8794a6"), clamp(p.y * 2.4 + .1, 0, .6)).lerp(green, clamp((-p.y - .06) * 9, 0, .9)), 0, .17, .035);
  add(new THREE.LatheGeometry([[.2, -.17], [.215, -.12], [.205, -.05], [.2, .02], [.195, .09]].map(q => new THREE.Vector2(q[0], q[1])), 32), p => purple.clone().lerp(green, clamp((p.y + .11) * 9, 0, 1)), 0, 0, .005);
  // kljun, bijele nosnice i velike narančaste oči koje gledaju malo svaka na svoju stranu
  add(new THREE.ConeGeometry(.058, .23, 18).rotateX(Math.PI / 2 + .3).scale(1, .82, 1), C("#33343b"), 0, .1, .355); for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(.04, 16, 12).scale(.8, .62, 1.2), C("#f2eee6"), s * .034, .152, .292); add(new THREE.SphereGeometry(.078, 22, 16), C("#f08a24"), s * .172, .222, .168); add(new THREE.SphereGeometry(.0445, 18, 14), C("#0b0b0e"), s * .208, .229 + s * .012, .212); add(new THREE.SphereGeometry(.0135, 10, 8), C("#ffffff"), s * .226, .254 + s * .012, .244); }
  // krila: perje visi s nadlaktice i podlaktice, pa izgleda kao kostim
  const wing = s => { const S = V(0, 0, 0), a1 = V(s * .165, -.185, .003), a2 = V(s * .127, -.12, .179), down = V(-s * .7, -.62, -.62), U = [], F = [], n1 = a1.clone().normalize(), n2 = V(s * .165, -.185, .003).normalize();
    for (let q = 0; q < 2; q++) for (let i = 0; i < 6; i++) U.push(put(feather((q ? .2 : .36) + i * .012, .052, q ? light : C("#7f8a99"), light, q ? null : [.6, .84]), a1.clone().multiplyScalar(.06 + i * .19).add(V(0, .015 + q * .014, q * .02)), n1, down));
    for (let q = 0; q < 2; q++) for (let i = 0; i < 7; i++) F.push(put(feather(q ? .2 : .42 + i * .03, q ? .05 : .046, q ? light : dark, q ? light : C("#8b95a2")), a2.clone().multiplyScalar(i * .15).add(V(0, .015 + q * .014, q * .02)), n2, down.clone().addScaledVector(n2, i * i * .034)));
    for (let i = 0; i < 4; i++) F.push(put(feather(.5 - i * .035, .04, dark, C("#6b7583")), a2.clone().multiplyScalar(1.02 + i * .04).add(V(0, .012, 0)), n2, down.clone().addScaledVector(n2, 1.9 + i * 1.1))); return [merge(U), merge(F)]; };
  const tail = []; for (let i = 0; i < 9; i++) { const a = (i - 4) * .16; tail.push(put(feather(.46 - Math.abs(i - 4) * .012, .058, C("#7d8896"), light, [.7, .9]), V((i - 4) * .014, 0, 0), V(Math.cos(a), 0, Math.sin(a)), V(Math.sin(a), 1.05, -Math.cos(a)))); }
  mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide }); G = { head: merge(head), L: wing(1), R: wing(-1), tail: merge(tail) };
}
export function birdParts(o) { // o: Person
  if (!G) build(); const mk = (g, b, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(g, mt); m.castShadow = true; m.position.set(x, y, z); seeThru(m); o.B[b].add(m); return m; };
  return { head: mk(G.head, "head"), w: [mk(G.L[0], "uparm_L"), mk(G.L[1], "loarm_L"), mk(G.R[0], "uparm_R"), mk(G.R[1], "loarm_R")], tail: mk(G.tail, "hips", 0, .07, -.12), t: 0 };
}
