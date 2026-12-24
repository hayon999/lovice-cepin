// Golub pismonoša: pravi golub s pojedinačnim perima, kapom i torbom.
import * as THREE from "three";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
import { clamp, damp, lerp, rng } from "./config.js";
const C = h => new THREE.Color(h), V = (x, y, z) => new THREE.Vector3(x, y, z);
const paint = (g, col) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(), p = new THREE.Vector3(); for (let i = 0; i < n; i++) { typeof col === "function" ? c.copy(col(p.fromBufferAttribute(g.attributes.position, i))) : c.copy(col); a.set([c.r, c.g, c.b], i * 3); } g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; };
const clean = g => { const o = g.index ? g.toNonIndexed() : g; for (const k in o.attributes) if (!["position", "normal", "color"].includes(k)) o.deleteAttribute(k); return o; };
const merge = l => mergeGeometries(l.map(clean));

function loft(rings, seg, col) { // [z, y, rx, ry]
  const pos = [], c = [], idx = [], cc = new THREE.Color(); const N = 34, S = new THREE.CatmullRomCurve3(rings.map(r => V(r[0], r[1], 0))), Q = new THREE.CatmullRomCurve3(rings.map(r => V(r[2], r[3], 0)));
  for (let j = 0; j <= N; j++) { const a = S.getPoint(j / N), b = Q.getPoint(j / N); for (let i = 0; i <= seg; i++) { const t = i / seg * 6.28318, x = Math.sin(t) * Math.max(.001, b.x), y = a.y - Math.cos(t) * Math.max(.001, b.y); pos.push(x, y, a.x); cc.copy(col(a.x, -Math.cos(t), i)); c.push(cc.r, cc.g, cc.b); } }
  for (let j = 0; j < N; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; if (n.getX(Math.round(N / 2) * (seg + 1) + seg / 4 | 0) < 0) { idx.reverse(); g.setIndex(idx); g.computeVertexNormals(); } return g;
}
// jedno pero: od korijena prema -z, blago zakrivljeno
function feather(L, w, tipC, baseC, band) {
  const pos = [], col = [], idx = [], n = 7, c = new THREE.Color();
  for (let i = 0; i <= n; i++) { const t = i / n, ww = w * (t < .15 ? .45 + t * 3.6 : t > .75 ? Math.sqrt(Math.max(0, 1 - ((t - .75) / .27) ** 2)) : 1); for (const s of [-1, 0, 1]) { pos.push(s * ww * (s > 0 ? .8 : 1), (s ? -.004 : .002) - t * t * L * .05, -t * L); c.copy(baseC).lerp(tipC, clamp((t - .3) * 1.5, 0, 1)); if (band && t > band[0] && t < band[1]) c.set("#1c1f26"); if (!s) c.multiplyScalar(.72); col.push(c.r, c.g, c.b); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
let G = null;
const KAPA = { roughness: .5, onBeforeCompile: q => { q.fragmentShader = q.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * .42;"); }, customProgramCacheKey: () => "kapa" }; // kapa se vidi i u sjeni
function build() {
  const grey = C("#848f9e"), light = C("#a3acb8"), dark = C("#474f5c"), slate = C("#566274"), r = rng(4);
  const body = loft([[-.27, .045, .02, .012], [-.21, .035, .055, .035], [-.12, .012, .085, .072], [0, 0, .102, .096], [.1, .008, .096, .096], [.16, .042, .078, .084], [.192, .088, .056, .06], [.212, .13, .048, .05], [.235, .157, .051, .05], [.275, .162, .043, .042], [.305, .156, .02, .022], [.312, .154, .001, .001]], 28, (z, up) => {
    const c = grey.clone().lerp(light, clamp(-up * .5 + .4, 0, 1)); if (z < -.1) c.lerp(C("#dfe3e6"), clamp((-.1 - z) * 14, 0, 1) * (z > -.22 ? 1 : .3)); const k = clamp((z - .1) / .05, 0, 1) * clamp((.222 - z) / .025, 0, 1); c.lerp(z < .17 ? C("#5b4a7a") : C("#2f7a62"), k * .92); if (z > .2) c.lerp(slate, clamp((z - .2) / .025, 0, 1)); return c.multiplyScalar(.94 + r() * .1); });
  const face = [], uni = [], kap = []; let bits = face; const add = (g, col, m) => { if (m) g.applyMatrix4(m); bits.push(paint(g, col)); }, T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(.0125, 14, 10), C("#e2711d"), T(s * .042, .188, .318)); add(new THREE.SphereGeometry(.0078, 10, 8), C("#0a0a0c"), T(s * .0482, .1895, .3205)); add(new THREE.SphereGeometry(.0022, 6, 5), C("#ffffff"), T(s * .054, .194, .324)); add(new THREE.SphereGeometry(.0085, 10, 8).scale(.7, .6, 1.2), C("#eeeae2"), T(s * .008, .178, .366)); }
  add(new THREE.ConeGeometry(.0125, .05, 10).rotateX(Math.PI / 2 + .28).scale(1, .8, 1), C("#33343a"), T(0, .165, .38));
  // poštarska kapa
  // žuta s tamnim obodom i velikom kopčom, namjerno prevelika da se golub vidi i izdaleka
  bits = kap; const yel = C("#ffc21a"), navy = C("#14233f"), gold = C("#fff1b8"); /* tamni obrub: malo veći, izvrnut oblik */ add(new THREE.CylinderGeometry(.136, .115, .08, 28).rotateX(-.12).scale(-1, 1, 1), C("#0b1220"), T(0, .287, .271)); add(new THREE.CylinderGeometry(.128, .108, .062, 28).rotateX(-.12), yel, T(0, .282, .272)); add(new THREE.SphereGeometry(.128, 28, 8, 0, 6.29, 0, 1.571).scale(1, .2, 1).rotateX(-.12), yel, T(0, .313, .268)); add(new THREE.CylinderGeometry(.084, .082, .03, 28).rotateX(-.12), navy, T(0, .24, .278)); add(new THREE.CylinderGeometry(.094, .094, .01, 24, 1, false, -1.25, 2.5).scale(1, 1, 1.4).rotateX(.22), navy, T(0, .216, .3)); add(new THREE.BoxGeometry(.066, .042, .01).rotateX(-.35), gold, T(0, .285, .381)); for (const s of [-1, 1]) add(new THREE.BoxGeometry(.04, .006, .004).rotateZ(s * -.6).rotateX(-.35), navy, T(s * .015, .288, .388));
  for (const b of [...face, ...kap]) b.translate(0, -.02, -.05); bits = uni;
  // torba s remenom
  const strap = new THREE.TorusGeometry(.107, .0065, 6, 36).scale(1, 1, 1).rotateY(1.57).rotateZ(.0).rotateX(0); strap.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2)); strap.scale(1, .98, 1); add(strap.rotateX(-.35), navy, T(0, .0, .05)); add(new THREE.BoxGeometry(.05, .085, .11), yel, T(.112, -.055, .02)); add(new THREE.BoxGeometry(.054, .05, .114), C("#e09a10"), T(.113, -.034, .02)); add(new THREE.BoxGeometry(.006, .016, .02), C("#e0b34a"), T(.142, -.06, .02));
  // repna pera
  const tail = []; for (let i = 0; i < 9; i++) { const a = (i - 4) * .085; tail.push(paint2(feather(.2, .026, C("#7d8896"), light, [.68, .9])).applyMatrix4(new THREE.Matrix4().makeRotationY(a).setPosition((i - 4) * .006, .002 - Math.abs(i - 4) * .002, 0))); }
  function paint2(g) { return g; }
  // krila: unutarnji dio (podlaktica) i vanjski dio (šaka)
  const inner = [], outer = []; const put = (l, g, x, y, z, ry, rz = 0) => l.push(g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, rz)).setPosition(x, y, z)));
  for (let i = 0; i < 9; i++) put(inner, feather(.17, .025, C("#828d9b"), light, [.6, .85]), .02 + i * .03, -.004, -.02, -i * .012);
  for (let q = 0; q < 3; q++) for (let i = 0; i < 9; i++) put(inner, feather(.1 - q * .018, .024, q === 0 ? C("#7f8a99") : light, light, q === 0 ? [.55, .82] : null), .01 + i * .031 + q * .008, .006 + q * .005, .012 + q * .02, -i * .012);
  inner.push(paint(new THREE.CapsuleGeometry(.012, .27, 6, 12).rotateZ(Math.PI / 2).scale(1, .8, 1.25).translate(.145, .008, .035), light));
  for (let i = 0; i < 10; i++) { const t = i / 9; put(outer, feather(.19 + Math.sin(t * 2.4) * .085, .021, C("#2e333d"), C("#8b95a2")), .005 + i * .0165, -.002 - i * .0008, -.012 + t * .02, -.12 - t * 1.12); }
  for (let i = 0; i < 8; i++) put(outer, feather(.085, .02, C("#7a8594"), light), .005 + i * .019, .009, .012, -.1 - i * .1);
  outer.push(paint(new THREE.CapsuleGeometry(.0085, .15, 6, 10).rotateZ(Math.PI / 2).scale(1, .8, 1.2).translate(.08, .006, .026), light));
  // složeno krilo uz tijelo
  const fold = []; for (let q = 0; q < 5; q++) for (let i = 0; i < 5; i++) { const g = feather(q < 1 ? .26 - i * .015 : .13, .027, q < 1 ? C("#30353f") : C("#929dab"), light, q === 1 || q === 2 ? [.5, .8] : null); const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.1 + q * .02, .05 - .02 * i, -1.25 + i * .3)); m.setPosition(.094 - i * i * .0035 + q * .002, .005 + i * .023, -.02 + q * .036); fold.push(g.applyMatrix4(m)); } fold.push(paint(new THREE.SphereGeometry(.06, 18, 12).scale(.45, .95, 1.6).translate(.078, .035, .085), light));
  const leg = [paint(new THREE.CylinderGeometry(.008, .0075, .07, 8).translate(0, -.035, 0), C("#c2463c")), paint(new THREE.SphereGeometry(.024, 12, 8).scale(1, 1.2, 1).translate(0, .01, 0), grey)]; for (const a of [-.5, 0, .5, Math.PI]) leg.push(paint(new THREE.CapsuleGeometry(.005, a > 3 ? .022 : .042, 4, 6).rotateX(Math.PI / 2).translate(0, 0, .024).rotateY(a).translate(0, -.071, 0), C("#c2463c")));
  const env = [paint(new THREE.BoxGeometry(.13, .085, .007), C("#fbf6ea")), paint(new THREE.CylinderGeometry(.014, .014, .012, 14).rotateX(Math.PI / 2), C("#c0342a"))]; for (const s of [-1, 1]) env.push(paint(new THREE.BoxGeometry(.078, .0035, .0085).rotateZ(s * .55).translate(s * -.032, .021, 0), C("#c9bfa9")));
  return { body, face: merge(face), uni: merge([...uni.map(g => g.clone()), ...kap.map(g => g.clone())]), bag: merge(uni), kap: merge(kap.map(g => g.translate(0, -.2, -.22))), tail: merge(tail), inner: merge(inner), outer: merge(outer), fold: merge(fold), leg: merge(leg), env: merge(env) };
}
export function letterMesh(scale = 1) { G ??= build(); const m = new THREE.Mesh(G.env, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, emissive: "#fff3d0", emissiveIntensity: .12 })); m.scale.setScalar(scale); m.castShadow = true; return m; }
const mirror = g => { const o = g.clone().applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1)); const idx = o.index; if (!idx) { for (const k of ["position", "normal", "color"]) { const a = o.attributes[k], t = [0, 0, 0]; for (let i = 0; i < a.count; i += 3) for (let c = 0; c < 3; c++) { t[c] = a.getComponent(i + 1, c); a.setComponent(i + 1, c, a.getComponent(i + 2, c)); a.setComponent(i + 2, c, t[c]); } } } return o; };
const peckTilt = (k, t) => k < .02 ? 0 : k * (.45 + .33 * Math.sin(t * 11));
let stoneM, plushM; const stone = () => stoneM ??= new THREE.MeshStandardMaterial({ color: "#aaa79c", roughness: .92, side: THREE.DoubleSide }), plush = () => plushM ??= new THREE.MeshStandardMaterial({ vertexColors: true, color: "#ffd3dc", roughness: 1 });
// rekviziti za poze: postolje, cvijet, obod šešira, gumbi i cijena
function accessories(g, rig) {
  const mt = (c, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...x }), out = [], grp = p => { const q = new THREE.Group(); q.visible = false; p.add(q); out.push(q); return (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; o.userData.acc = 1; q.add(o); return o; }; };
  let a = grp(g); const st = mt("#8f8c82"); a(new THREE.BoxGeometry(.72, .1, .72), st, 0, -.28); a(new THREE.BoxGeometry(.56, .3, .56), mt("#a3a096"), 0, -.09); a(new THREE.BoxGeometry(.64, .06, .64), st, 0, .09); a(new THREE.BoxGeometry(.3, .11, .01), mt("#c79a45", { metalness: .8, roughness: .35 }), 0, -.08, .285);
  a = grp(g); a(new THREE.CylinderGeometry(.012, .012, .5, 6), mt("#4f7a3a"), 0, .3, .05, .1); for (let i = 0; i < 6; i++) { const w = i * 1.047; a(new THREE.SphereGeometry(.06, 10, 8).scale(1, .35, 1), mt("#f6f1e4"), Math.cos(w) * .08, .55, .075 + Math.sin(w) * .08); } a(new THREE.SphereGeometry(.045, 10, 8), mt("#e8b23a"), 0, .56, .075);
  a = grp(g); const felt = mt("#5a3d2b"); a(new THREE.CylinderGeometry(.6, .62, .035, 40), felt, 0, -.09, -.02); a(new THREE.CylinderGeometry(.33, .39, .46, 32).scale(1, 1, 1.12), felt, 0, .14, -.02); a(new THREE.SphereGeometry(.33, 32, 10, 0, 6.29, 0, 1.571).scale(1, .55, 1.12), felt, 0, .37, -.02); a(new THREE.CylinderGeometry(.385, .397, .1, 32, 1, true).scale(1, 1, 1.12), mt("#b8342a", { side: THREE.DoubleSide }), 0, -.02, -.02);
  a = grp(rig); const red = mt("#c9343c"); for (const s of [-1, 1]) { a(new THREE.CylinderGeometry(.026, .026, .01, 18), mt("#17181b", { roughness: .3 }), s * .046, .172, .272, 0, 0, Math.PI / 2); a(new THREE.SphereGeometry(.035, 12, 8).scale(1.3, .8, .5), red, s * .042, .09, .245, .5, 0, s * .35); } a(new THREE.SphereGeometry(.016, 10, 8), red, 0, .088, .255); a(new THREE.BoxGeometry(.1, .065, .005), mt("#fff3c9"), .115, .02, .16, .9, .5, .3); a(new THREE.BoxGeometry(.06, .009, .007), mt("#333"), .1155, .021, .161, .9, .5, .3);
  return out;
}
// Mnogo običnih golubova u nekoliko poziva crtanja: isti dijelovi kao pravi golub, bez kape i torbe.
export class Commons {
  constructor(scene, n) {
    makePigeon(); const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, ...o }), body = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, iridescence: .55, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 420], sheen: .3 }), feat = std({ side: THREE.DoubleSide }), bits = std({ roughness: .5 });
    this.p = [[G.body, body], [G.face, bits], [G.tail, feat], [G.fold, feat], [G.foldL, feat], [G.leg, bits], [G.leg, bits], [G.uni, std(KAPA)]].map(([g, m]) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = g === G.body || g === G.leg; o.receiveShadow = true; o.frustumCulled = false; o.count = 0; scene.add(o); return o; }); this.k = new Float32Array(n);
  }
  begin(caps) { this.n = 0; this.caps = caps; }
  put(i, o, dt, t) { // o: {x, y (tlo), z, yaw, walk, peck, coo}
    const n = this.n++, w = t + i * .37; this.k[i] = lerp(this.k[i], o.peck ? 1 : 0, damp(12, dt)); const tilt = peckTilt(this.k[i], w), bob = Math.max(0, Math.sin(w * (o.walk ? 13 : 2.4))) * (o.walk ? .025 : .008);
    cB.compose(cP.set(o.x, o.y + .33 + bob * SIZE, o.z), cQ.setFromEuler(cE.set(tilt, o.yaw + Math.PI, 0)), cS.setScalar(SIZE)); const P = this.p; if (o.coo) P[0].setMatrixAt(n, cM.copy(cB).scale(cS.setScalar(1.1))); else P[0].setMatrixAt(n, cB); P[1].setMatrixAt(n, cB); P[2].setMatrixAt(n, cM.copy(cB).multiply(tailM)); P[3].setMatrixAt(n, cB); P[4].setMatrixAt(n, cB); if (this.caps) P[7].setMatrixAt(n, cB);
    for (const s of [1, -1]) P[s > 0 ? 5 : 6].setMatrixAt(n, cM.makeRotationX((o.walk ? Math.sin(w * 13 + (s > 0 ? 0 : Math.PI)) * .55 : 0) - tilt).setPosition(s * .036, -.082, -.02).premultiply(cB));
  }
  end() { for (const o of this.p) { o.count = this.n; o.visible = this.n > 0 && (o !== this.p[7] || this.caps); o.instanceMatrix.needsUpdate = true; } }
}
const cB = new THREE.Matrix4(), cM = new THREE.Matrix4(), tailM = new THREE.Matrix4().makeTranslation(0, .043, -.23), cP = new THREE.Vector3(), cS = new THREE.Vector3(), cQ = new THREE.Quaternion(), cE = new THREE.Euler(0, 0, 0, "YXZ");
const rimU = { value: .012 };
export const zoom = { k: 1 }; // vidno polje, da kapa kroz ciljnik ne raste
export const SIZE = 2.1; // golub je dvostruko veći od pravog da ga se vidi
export function makePigeon({ simple = false, tint = null } = {}) {
  if (!G) { G = build(); G.innerL = mirror(G.inner); G.outerL = mirror(G.outer); G.foldL = mirror(G.fold); }
  if (!G.innerL) { G.innerL = mirror(G.inner); G.outerL = mirror(G.outer); G.foldL = mirror(G.fold); }
  const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, ...o });
  const mats = { body: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, iridescence: .55, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 420], sheen: .3 }), feat: std({ side: THREE.DoubleSide }), bits: std({ roughness: .5 }), uni: std(KAPA) }; if (tint) for (const k in mats) mats[k].color.set(tint);
  const g = new THREE.Group(), rig = new THREE.Group(); g.add(rig); rig.scale.setScalar(SIZE); const M = (geo, m, p) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = !simple; (p || rig).add(o); return o; };
  const body = M(G.body, mats.body); M(G.face, mats.bits); const uni = M(G.bag, mats.uni), kapa = M(G.kap, mats.uni); kapa.position.set(0, .2, .22);
  const tail = new THREE.Group(); tail.position.set(0, .043, -.23); rig.add(tail); const tm = M(G.tail, mats.feat, tail);
  const wings = [1, -1].map(s => { const w = new THREE.Group(), o = new THREE.Group(); w.position.set(s * .07, .062, .055); M(s > 0 ? G.inner : G.innerL, mats.feat, w); o.position.set(s * .285, .004, .01); M(s > 0 ? G.outer : G.outerL, mats.feat, o); w.add(o); rig.add(w); return { s, w, o }; });
  const folds = [G.fold, G.foldL].map(q => M(q, mats.feat)); const legs = [1, -1].map(s => { const l = new THREE.Group(); l.position.set(s * .036, -.082, -.02); M(G.leg, mats.bits, l); rig.add(l); return l; });
  const env = letterMesh(.8); env.position.set(0, .115, .345); rig.add(env); env.visible = false;
  const S = { ph: 0, amp: 0, fold: 0, brake: 0, bob: 0, pk: 0, act: 0 }; let acc = null;
  const white = new THREE.Color("#e6fbff"); let gl = 0, rim = null; return { group: g, rig, mats, env, uni, glow(a) { if (Math.abs(a - gl) < .01) return; gl = a; for (const k in mats) { mats[k].emissive.copy(white); mats[k].emissiveIntensity = a; } }, // taman obris dok je zaštićen, da ne nestane pred svijetlim nebom
    outline(v, far = 0) { if (rim && v) { const w = clamp(far * .0016, .012, .05); rimU.value = w; for (const o of rim) if (o.material.isMeshBasicMaterial && o.k) o.scale.set(1 + w * 3.2, 1, 1 + w * 7); } if (!v === !(rim && rim[0].visible)) return; if (!rim) { const m = new THREE.MeshBasicMaterial({ color: "#10201b", side: THREE.BackSide }), f = new THREE.MeshBasicMaterial({ color: "#10201b", side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 12 }); m.onBeforeCompile = s => { s.uniforms.uW = rimU; s.vertexShader = "uniform float uW;\n" + s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position + normal * uW;"); }; rim = [[G.body, m, body], [G.face, m, rig], [G.tail, f, tail], ...wings.flatMap(({ s, w, o }) => [[s > 0 ? G.inner : G.innerL, f, w], [s > 0 ? G.outer : G.outerL, f, o]])].map(([g, q, p]) => { const o = new THREE.Mesh(g, q); o.userData.acc = 1; o.k = q === f ? 1 : 0; p.add(o); return o; }); } for (const o of rim) o.visible = !!v; },
    setOpacity(a) { for (const k in mats) { mats[k].transparent = a < 1; mats[k].opacity = a; mats[k].depthWrite = a > .5; } env.material.transparent = a < 1; env.material.opacity = a; g.traverse(o => { if (o.isMesh) o.castShadow = a > .5; }); },
    // st: {flap 0..1, glide, dive 0..1, brake 0..1, perched, bank, pitch, walk}
    update(dt, st, t) {
      const flap = st.perched ? 0 : st.flap; S.amp = lerp(S.amp, flap, damp(7, dt)); S.ph += dt * (9 + S.amp * 17 + (st.brake || 0) * 6); S.fold = lerp(S.fold, st.perched ? 1 : 0, damp(st.perched ? 9 : 22, dt)); S.brake = lerp(S.brake, st.brake || 0, damp(8, dt)); const dive = st.dive || 0, f = S.fold > .5;
      folds.forEach(o => o.visible = f); const sn = Math.sin(S.ph), lag = Math.sin(S.ph - .95);
      for (const { s, w, o } of wings) { w.visible = !f; const up = .1 + S.brake * .25 + sn * (.95 * S.amp + .03) + (1 - S.amp) * .08; w.rotation.set(-S.brake * .55 + Math.cos(S.ph) * .22 * S.amp, s * (dive * 1.0 + Math.max(0, sn) * .1 * S.amp), s * up * (1 - dive * .75)); o.rotation.set(0, s * (dive * .95 + .12), s * (lag * .8 * S.amp - .1 + S.brake * .1)); }
      tail.rotation.set(S.brake * -.75 + (st.pitch || 0) * .3, 0, (st.bank || 0) * -.4); tm.scale.set(1 + S.brake * 1.3 + Math.abs(st.bank || 0) * .35, 1, 1);
      legs.forEach((l, i) => { const land = Math.max(S.fold, S.brake); l.rotation.set(lerp(1.35, 0, land) + (st.walk ? Math.sin(t * 13 + i * Math.PI) * .55 : 0), 0, 0); });
      S.bob = st.perched ? Math.max(0, Math.sin(t * (st.walk ? 13 : 2.4))) * (st.walk ? .025 : .008) : 0; rig.position.y = S.bob * SIZE - (st.perched ? 0 : sn * -.02 * S.amp); const act = st.perched ? st.act || 0 : 0; S.pk = lerp(S.pk, st.peck ? 1 : 0, damp(12, dt)); const tilt = peckTilt(S.pk, t); rig.rotation.set(tilt, 0, 0); if (tilt) legs.forEach(l => l.rotation.x -= tilt); body.scale.setScalar(1 + (st.coo ? .1 : 0)); env.visible = !!st.letter && !act; uni.visible = kapa.visible = !st.plain && (!act || (act === 1 || act === 3) && !!st.caps); kapa.scale.setScalar(act || !st.far ? 1 : clamp(st.far / 25, 1, 3));
      if (act !== S.act) { S.act = act; acc ??= accessories(g, rig); acc.forEach((a, i) => a.visible = act === i + 2); tail.visible = true; legs.forEach(l => l.scale.setScalar(1)); g.traverse(o => { if (!o.isMesh || o.userData.acc) return; o.userData.m ??= o.material; o.material = act === 2 ? stone() : act === 5 && o.userData.m === mats.body ? plush() : o.userData.m; }); rig.scale.setScalar(SIZE); rig.position.z = 0; }
      if (act < 2) return; const [L, R] = legs, wing = (i, x, y, z) => { folds[i].visible = false; wings[i].w.visible = true; wings[i].w.rotation.set(x, y, z); wings[i].o.rotation.set(0, wings[i].s * .1, 0); };
      if (act === 2) { rig.position.y = .4; wing(0, -.3, .5, 1.05); }
      else if (act === 3) { rig.rotation.set(0, 0, Math.PI); rig.position.y = -.12; const tw = Math.sin(t * .9) > .93 ? Math.sin(t * 40) * .35 : 0; L.rotation.set(-.25 + tw, 0, .2); R.rotation.set(.3 - tw, 0, -.25); wing(0, 0, .25, .12); wing(1, 0, -.35, -.16); }
      else if (act === 4) { rig.scale.setScalar(SIZE * .8); rig.position.set(0, .07, .1); rig.rotation.x = .95; for (const q of [tail, ...folds]) q.visible = false; legs.forEach(l => { l.rotation.x = -.95; l.scale.set(1.3, 2.9, 1.3); }); } // cijeli je pod šeširom, vire noge i kljun
      else { rig.rotation.set(-.95, 0, Math.sin(t * .7) * .02); rig.position.y = -.05; L.rotation.set(-.35, .3, .3); R.rotation.set(-.35, -.3, -.3); }
    } };
}
