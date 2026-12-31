// Trampolini na putu do tete Ruže: izgled. Gdje stoje, kaže domaćin (S.fin.T), a kamo te bace, računa sim.js.
import * as THREE from "three";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
import { clamp } from "./config.js";
import { groundY } from "./world.js";

const H = .42, col = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.deleteAttribute("uv"); return g.index ? g.toNonIndexed() : g; };
let sc = null, G = null, hit = [-9, -9], was = null, t0 = 0; export const initHops = s => { sc = s; G = null; };
// netko je upravo naletio na trampolin i: podloga potone i još malo titra
export const hopHit = (i, t) => { hit[i] = t; };
function make() {
  const frame = mergeGeometries([col(new THREE.TorusGeometry(1.32, .1, 10, 40).rotateX(Math.PI / 2), "#4fb37a"), ...[...Array(12)].map((_, i) => col(new THREE.TorusGeometry(1.32, .112, 8, 5, .3).rotateX(Math.PI / 2).rotateY(i * Math.PI / 6), "#f6efdc")), ...[...Array(6)].map((_, i) => col(new THREE.CylinderGeometry(.045, .055, .44, 7).translate(1.3 * Math.cos(i * 1.047), -.22, 1.3 * Math.sin(i * 1.047)), "#8b9490")), ...[...Array(24)].map((_, i) => col(new THREE.BoxGeometry(.2, .025, .03).translate(1.18, 0, 0).rotateY(i * .2618), "#b9c1bc"))]);
  const mat = mergeGeometries([col(new THREE.CircleGeometry(1.1, 36).rotateX(-Math.PI / 2), "#22302b"), col(new THREE.RingGeometry(.42, .52, 32).rotateX(-Math.PI / 2).translate(0, .012, 0), "#57c785"), col(new THREE.CircleGeometry(.16, 20).rotateX(-Math.PI / 2).translate(0, .012, 0), "#57c785")]);
  const chev = new THREE.Shape(); chev.moveTo(-.42, .3); chev.lineTo(0, 0); chev.lineTo(.42, .3); chev.lineTo(.42, .52); chev.lineTo(0, .22); chev.lineTo(-.42, .52); const arrow = new THREE.ShapeGeometry(chev);
  const M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide, emissive: "#57c785", emissiveIntensity: .1 }), A = new THREE.MeshBasicMaterial({ color: "#f6efdc", side: THREE.DoubleSide, transparent: true, opacity: .95, depthWrite: false });
  return [0, 1].map(() => { const g = new THREE.Group(), f = new THREE.Mesh(frame, M), p = new THREE.Mesh(mat, M), a = [0, 1].map(() => new THREE.Mesh(arrow, A)); f.castShadow = true; f.receiveShadow = p.receiveShadow = true; f.position.y = H; g.add(f, p, ...a); g.visible = false; sc.add(g); return { g, f, p, a }; });
}
// hunter: oči onoga tko lovi; samo njemu iznad trampolina skakuće strelica
export const prepHops = () => sc ? (G ??= make()).map(o => o.g) : [];
export function hopDraw(t, S, cam, hunter) {
  const T = !S.scene && !S.du && (S.ph === "race" || S.clip) && S.fin?.T; if (!G) { if (!T || !sc) return; G = make(); } if (T !== was) { if (T && !was) t0 = t; was = T || null; if (!T) hit = [-9, -9]; }
  G.forEach((o, i) => {
    const q = T && T[i]; o.g.visible = !!q; if (!q) return; const u = S.clip ? 1 : clamp((t - t0 - .25 - i * .12) / .45, 0, 1), k = u >= 1 ? 1 : 1 - Math.cos(u * 4.2) * (1 - u) ** 1.6, w = t - hit[i], d = w >= 0 && w < 1.6 ? Math.exp(-w * 3.6) * Math.cos(w * 21) : 0;
    o.g.position.set(q[0], groundY(q[0], q[1]), q[1]); o.g.scale.setScalar(Math.max(.001, k)); o.p.position.y = H + .01 - d * .3; o.p.scale.set(1, 1, 1); o.f.scale.set(1 + d * .05, 1 - d * .16, 1 + d * .05);
    const on = hunter && !S.clip && u >= 1; const nr = cam ? Math.hypot(cam.x - q[0], cam.z - q[1]) : 9; o.a.forEach((a, j) => { a.visible = on && nr > 2.6; /* iz blizine bi zaklonila pola slike */ if (!a.visible) return; const b = Math.abs(Math.sin(t * 4.2)); a.position.set(0, 1.55 + j * .42 + b * .38, 0); a.rotation.y = cam ? Math.atan2(cam.x - q[0], cam.z - q[1]) : 0; });
  });
}
