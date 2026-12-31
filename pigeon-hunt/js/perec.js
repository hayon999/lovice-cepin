// Perec na lovčevim leđima: velik, zlatan i posut solju. Golub ga krade s leđa, pa perec odleti ravno u kljun.
import * as THREE from "three";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
const V = (x, y, z) => new THREE.Vector3(x, y, z), S = .31; let geo = null, mat = null;
// pletenica: kraj, preplet, desno uho, debeli luk, lijevo uho, preplet, kraj
const PATH = [[-.34, -.5, .13], [-.2, -.24, .13], [0, 0, .1], [.2, .27, .02], [.5, .5, 0], [.86, .3, 0], [.88, -.12, 0], [.52, -.5, 0], [0, -.64, 0], [-.52, -.5, 0], [-.88, -.12, 0], [-.86, .3, 0], [-.5, .5, 0], [-.2, .27, -.02], [0, 0, -.1], [.2, -.24, .1], [.34, -.5, .13]];
function build() {
  const c = new THREE.CatmullRomCurve3(PATH.map(p => V(...p)), false, "centripetal"), n = 84, m = 9, P = [], N = [], C = [], I = [], F = c.computeFrenetFrames(n), top = new THREE.Color("#a9520a"), low = new THREE.Color("#f0a035"), k = new THREE.Color();
  for (let i = 0; i <= n; i++) { const u = i / n, p = c.getPointAt(u), r = .17 * (.62 + .38 * Math.sin(Math.PI * Math.min(1, Math.max(0, u * 1.04 - .02)))) + (Math.abs(u - .5) < .16 ? .035 * Math.cos((u - .5) / .16 * Math.PI / 2) : 0); for (let j = 0; j <= m; j++) { const a = j / m * Math.PI * 2, d = F.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[i], Math.sin(a)); P.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); N.push(d.x, d.y, d.z); k.copy(low).lerp(top, THREE.MathUtils.smoothstep(d.z, -.35, .75)); C.push(k.r, k.g, k.b); if (i && j) { const q = i * (m + 1) + j; I.push(q - 1, q, q - m - 1, q - m - 1, q - m - 2, q - 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const L = [g]; for (let i = 0; i < 30; i++) { const u = .06 + .88 * ((i * .618) % 1), q = c.getPointAt(u), w = Math.round(u * n), a = (i * 2.4) % 1.5 - .75, z = V(0, 0, 1), s = F.tangents[w].clone().cross(z).normalize(), d = z.multiplyScalar(Math.cos(a)).addScaledVector(s, Math.sin(a)), b = new THREE.BoxGeometry(.05, .05, .05).rotateZ(i).rotateX(i * 1.7).translate(q.x + d.x * .165, q.y + d.y * .165, q.z + d.z * .165); b.deleteAttribute("uv"); b.setAttribute("color", new THREE.Float32BufferAttribute(new Array(b.attributes.position.count * 3).fill(1), 3)); L.push(b); }
  const o = mergeGeometries(L); o.scale(S, S, S); return o;
}
export function perecMesh() { geo ??= build(); mat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, emissive: "#a04a00", emissiveIntensity: .36 }); const o = new THREE.Mesh(geo, mat); o.castShadow = true; return o; }
// ukradeni perec leti s leđa u kljun
const L = [], T = .34; export const steal = (scene, a, b) => { const o = perecMesh(); scene.add(o); L.push({ o, a: V(a.x, a.y, a.z), b, t: 0 }); };
export function tick(dt) { for (let i = L.length; i--;) { const q = L[i]; q.t += dt; const u = Math.min(1, q.t / T); if (u >= 1) { q.o.removeFromParent(); L.splice(i, 1); continue; } q.o.position.set(q.a.x + (q.b.x - q.a.x) * u, q.a.y + (q.b.y - q.a.y) * u + Math.sin(u * Math.PI) * .45, q.a.z + (q.b.z - q.a.z) * u); q.o.rotation.set(u * 5, u * 9, 0); q.o.scale.setScalar(1 - u * .55); } }
