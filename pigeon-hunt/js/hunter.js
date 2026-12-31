// Lovci i Teta Ruža: modeli, hod i ruke na oružju (računa se uživo), oružje i pogled iz prvog lica.
import { seeThru } from "./xray.js";
import * as THREE from "three";
import { GLTFLoader } from "../vendor/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "../vendor/addons/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "../vendor/addons/utils/SkeletonUtils.js";
import { clamp, damp, lerp, wrap, SNOW } from "./config.js";
import { fabric, dotTex } from "./textures.js";
import * as Mv from "./moves.js";
import { makeWeapon, GunAnim, flashMesh, bake } from "./guns.js";
import { hatOf, hatMesh } from "./hats.js";
import { isBag, TOP as BAG } from "./bag.js";
import { perecMesh } from "./perec.js";
import { birdParts, PG_TOP } from "./birdy.js";
import { feather } from "./pigeon.js";
const PN = Mv.PN, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), C = h => new THREE.Color(h);
const FILE = { strijelac: "brko", zamkar: "zorka", tehnicar: "stef", ruza: "ruza" }, MORE = { pekarica: "betty", sokolar: "hank", kaskader: "rocco" }, src = {}, BIG = { zamkar: 1.5, pekarica: 1.5, sokolar: 2 };
// likovi su sažeti (tools/pack_models.mjs), a preuzimaju se čim se skripta pokrene, dok se grad još gradi; na lošoj vezi proba se triput
const got = {}, grab = f => got[f] ??= (async () => { for (let n = 0; ; n++) try { const r = await fetch(new URL(`../models/small/${f}.glb`, import.meta.url)); if (!r.ok) throw new Error(`${f} ${r.status}`); return await r.arrayBuffer(); } catch (e) { if (n > 1) { got[f] = null; throw e; } await new Promise(r => setTimeout(r, 700 + n * 1500)); } })();
for (const f of Object.values(FILE)) grab(f).catch(() => { });
// novi likovi se učitaju u pozadini, tek kad je izbornik već otvoren
let more = null; export const loadMore = () => more ??= load(MORE).catch(() => { more = null; }), hasAll = kinds => kinds.every(k => !MORE[k] || src[k]);
export const loadHunters = onStep => load(FILE, onStep);
async function load(list, onStep) {
  const fab = fabric(); fab.repeat.set(9, 9); const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); let n = 0;
  await Promise.all(Object.entries(list).map(async ([k, f]) => {
    const g = (await L.parseAsync(await grab(f), "")).scene; got[f] = null;
    g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const m = o.material; if (m.name === "cloth") { m.normalMap = fab; m.normalScale.set(.35, .35); } if (m.name === "eye") o.castShadow = false; if (SNOW && m.name === "cloth" && DARK[k]) { const c = o.geometry.attributes.color, d = new THREE.Color(DARK[k]); for (let i = 0; i < c.count; i++) if (Math.min(c.getX(i), c.getY(i), c.getZ(i)) > .55) c.setXYZ(i, d.r, d.g, d.b); c.needsUpdate = true; } } }); src[k] = g; onStep?.(++n);
  }));
}
const DARK = { kaskader: "#1d3a6e", pekarica: "#2c6a4c" }; // na snijegu bijela odjeća postaje tamna
const ORDER = ["hips", "spine", "chest", "neck", "head", "clav_L", "uparm_L", "loarm_L", "hand_L", "clav_R", "uparm_R", "loarm_R", "hand_R", "upleg_L", "loleg_L", "foot_L", "upleg_R", "loleg_R", "foot_R"];

const mt = {}; const mat = (k, o) => mt[k] ??= new THREE.MeshStandardMaterial(o);
const bx = (w, h, l, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); return o; };
const q1 = Q(), q2 = Q(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), UP = V(0, 1, 0);
// kruna pobjednika zadnjeg meča: nazubljena traka s kuglicama; y je visina kape svakog lovca
const HAT = { strijelac: [.2, .125], zamkar: [.155, .115], tehnicar: [.13, .115], pekarica: [.235, .125], sokolar: [.175, .13], kaskader: [.15, .13], ruza: [.17, .12] };
export const WEAR = 1.3; // stvari iz ormara su na lovcu malo veće, da se vide izdaleka
// glava lovca kao samostalna mreža u koordinatama kosti glave: golub u letu nosi glavu igrača koji ga vodi
const heads = {}, NECK = .02;
export function faceOf(kind) {
  if (heads[kind] || !src[kind]) return heads[kind] || null; const root = src[kind], bone = root.getObjectByName("head"), out = []; root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh) return; const g = o.geometry, n = g.attributes.position.count, on = new Uint8Array(n), M4 = new THREE.Matrix4();
    if (o.isSkinnedMesh) { const L = o.skeleton.bones, hi = L.indexOf(bone); if (hi < 0) return; const si = g.attributes.skinIndex, sw = g.attributes.skinWeight; M4.copy(o.skeleton.boneInverses[hi]).multiply(o.bindMatrix); const at = new Map(); for (let i = 0; i < L.length; i++) { let q = L[i]; while (q && q !== bone) q = q.parent; at.set(i, q ? 1 : 0); } for (let i = 0; i < n; i++) { let w = 0; for (let k = 0; k < 4; k++) if (at.get(si.getComponent(i, k))) w += sw.getComponent(i, k); on[i] = w > .5 ? 1 : 0; } }
    else { let q = o; while (q && q !== bone) q = q.parent; if (!q) return; on.fill(1); M4.copy(bone.matrixWorld).invert().multiply(o.matrixWorld); }
    const ix = g.index ? g.index.array : Array.from({ length: n }, (_, i) => i), I = [], map = new Int32Array(n).fill(-1), use = []; for (let i = 0; i < ix.length; i += 3) if (on[ix[i]] && on[ix[i + 1]] && on[ix[i + 2]]) for (let k = 0; k < 3; k++) { const v = ix[i + k]; if (map[v] < 0) { map[v] = use.length; use.push(v); } I.push(map[v]); } if (!I.length) return;
    const h = new THREE.BufferGeometry(); for (const a of ["position", "normal", "uv", "color"]) { const q = g.attributes[a]; if (!q) continue; const s = q.itemSize, A = new Float32Array(use.length * s); use.forEach((v, i) => { for (let k = 0; k < s; k++) A[i * s + k] = q.getComponent(v, k); }); h.setAttribute(a, new THREE.BufferAttribute(A, s)); } h.setIndex(I); h.applyMatrix4(M4); out.push({ geo: h, mat: o.material.clone(), cast: o.castShadow }); });
  return heads[kind] = { parts: out, top: (HAT[kind] || HAT.ruza)[0], r: (HAT[kind] || HAT.ruza)[1] };
}
let plG = null;
function plumeMesh() {
  if (!plG) { const n = 9, L = .6, W = .088, P = [], C = [], I = [], a = new THREE.Color("#f0a206"), b = new THREE.Color("#ffdf80"), d = new THREE.Color("#b06c00"); for (let i = 0; i <= n; i++) { const t = i / n, w = t < .14 ? .005 : W * Math.pow(Math.sin(Math.PI * Math.min(1, .16 + (t - .14) * .977)), .62), y = L * t, z = -L * .34 * t * t; P.push(-w, y, z - w * .3, 0, y + w * .1, z, w, y, z - w * .3); const e = i % 2 ? a : d.clone().lerp(a, .6); for (const c of [e, b, e]) C.push(c.r, c.g, c.b); if (i) { const k = i * 3; for (const j of [0, 1]) I.push(k - 3 + j, k - 2 + j, k + j, k - 2 + j, k + 1 + j, k + j); } }
    plG = new THREE.BufferGeometry(); plG.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); plG.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); plG.setIndex(I); plG.computeVertexNormals(); }
  const o = new THREE.Mesh(plG, mat("pero", { vertexColors: true, roughness: .7, side: THREE.DoubleSide, emissive: "#b87200", emissiveIntensity: .4 })); o.castShadow = true; return o;
}
// sirovo jaje razbijeno na glavi: bjelanjak curi niz čelo, žumanjak je na vrhu, a sa strane visi pola ljuske
export function yolkMesh(r = .12) {
  const g = new THREE.Group(), w = mat("bjelanjak", { color: "#fbfaf2", roughness: .22 }), y = mat("zumanjak", { color: "#ffb51a", roughness: .18, emissive: "#8a4b00", emissiveIntensity: .4 }), s = mat("ljuska", { color: "#f3dfc2", roughness: .6, side: THREE.DoubleSide }), N = 36, P = [0, .03, 0], I = [], R = r * 1.32;
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, q = R * (1 + .15 * Math.sin(a * 3 + .6) + .09 * Math.sin(a * 5 + 2)); P.push(Math.cos(a) * q * .8, .012, Math.sin(a) * q * .8, Math.cos(a) * q, -.045, Math.sin(a) * q); if (i) { const k = 1 + i * 2; I.push(0, k, k - 2, k - 2, k, k - 1, k, k + 1, k - 1); } }
  const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); b.setIndex(I); b.computeVertexNormals(); const add = (q, m, x, Y, z) => { const o = new THREE.Mesh(q, m); o.position.set(x, Y, z); o.castShadow = true; g.add(o); return o; }; add(b, w, 0, 0, 0);
  for (const [a, l] of [[1.35, .09], [1.95, .05], [.5, .06], [-1.2, .07], [3.3, .055], [-2.3, .04]]) add(new THREE.CapsuleGeometry(.021, l, 3, 8), w, Math.cos(a) * R * .97, -.05 - l / 2, Math.sin(a) * R * .97);
  add(new THREE.SphereGeometry(r * .52, 20, 14), y, r * .1, .035, r * .12).scale.y = .72; const h = add(new THREE.SphereGeometry(r * .62, 14, 8, 0, 6.3, 0, 1.5), s, -r * .72, .05, -r * .2); h.rotation.set(.2, 0, 1.05); h.scale.y = 1.2; return g;
}
export function crownMesh(r = .12) {
  const g = new THREE.Group(), m = mat("kruna", { color: "#f4b52e", roughness: .3, metalness: .75, emissive: "#7a4c00", emissiveIntensity: .55, side: THREE.DoubleSide }), n = 5, N = n * 2, P = [], I = [];
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), h = i % 2 ? .55 : 1.25; P.push(s * r, 0, c * r, s * r * 1.16, h * r, c * r * 1.16); if (i) { const k = i * 2; I.push(k - 2, k, k - 1, k, k + 1, k - 1); } }
  const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); const o = new THREE.Mesh(q, m), t = new THREE.Mesh(new THREE.TorusGeometry(r, r * .1, 8, 24).rotateX(Math.PI / 2), m); g.add(o, t);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(r * .15, 10, 8), m), j = new THREE.Mesh(new THREE.SphereGeometry(r * .13, 8, 6), mat(i % 2 ? "krg" : "krr", { color: i % 2 ? "#57c785" : "#e5533d", roughness: .25 })); b.position.set(Math.sin(a) * r * 1.16, r * 1.33, Math.cos(a) * r * 1.16); const e = a + Math.PI / n; j.position.set(Math.sin(e) * r * 1.05, r * .3, Math.cos(e) * r * 1.05); g.add(b, j); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}
// likovi za idući meč slažu se jedan po jedan dok igrač gleda izbornik, pa dodir na Play ne čeka
const spare = {}; export const person = k => spare[k]?.pop() || new Person(k);
export function spareOne() { for (const k of [...Object.keys(FILE), ...Object.keys(MORE)]) if (k !== "ruza" && src[k] && !spare[k]?.length) { const o = new Person(k); (spare[k] ??= []).push(o); return o; } return null; }
export class Person {
  constructor(kind) {
    this.kind = kind; this.group = new THREE.Group(); const m = SkeletonUtils.clone(src[kind]); this.group.add(m); this.B = {}; this.R = {}; this.mq = {}; this.mp = {};
    m.updateMatrixWorld(true); for (const b of ORDER) { const o = m.getObjectByName(b); this.B[b] = o; this.R[b] = o.getWorldPosition(V()); this.mq[b] = Q(); this.mp[b] = V(); }
    this.legL = this.R.upleg_L.distanceTo(this.R.loleg_L) + this.R.loleg_L.distanceTo(this.R.foot_L); this.ph = Math.random() * 6; this.mv = 0; this.lx = 0; this.lz = 1; this.air = 0; this.kick = 0; this.wq = Q(); this.fl = 0; this.ft = 0;
    if (kind !== "ruza") { this.weapon = makeWeapon(kind, true); m.add(this.weapon); this.ga = new GunAnim(this.weapon, (k, n) => Person.cue?.(this, k, n)); this.fm = flashMesh(kind); this.fm.position.copy(this.weapon.userData.tip); this.weapon.add(this.fm); this.fx = 0; } else { const b = this.bag = new THREE.Group(), r = mat("torba", { color: "#a8323c", roughness: .45 }); b.add(bx(.3, .22, .1, r, 0, -.3, 0), bx(.31, .05, .11, mat("kopca", { color: "#e0b34a", roughness: .3, metalness: .8 }), 0, -.2, 0)); const h = new THREE.Mesh(new THREE.TorusGeometry(.1, .012, 8, 20, Math.PI), r); h.position.y = -.19; b.add(h); b.traverse(o => o.castShadow = true); this.B.hand_L.add(b); } seeThru(m, this.weapon); this.model = m; this.meshes = []; m.traverse(o => o.isMesh && !this.fm?.getObjectById(o.id) && this.meshes.push(o));
  }
  shot() { this.kick = 1; this.fx = .06; this.fm.rotation.z = Math.random() * 6; this.ga.shot(); }
  set(b, parent, q) { const p = this.B[b].parent.name; if (parent) { this.mp[b].copy(this.R[b]).sub(this.R[parent]).applyQuaternion(this.mq[parent]).add(this.mp[parent]); this.mq[b].copy(q); this.B[b].quaternion.copy(q1.copy(this.mq[parent]).invert()).multiply(q); } }
  limb(a, b, c, par, target, pole, endQ) {
    const pa = this.mp[a].copy(this.R[a]).sub(this.R[par]).applyQuaternion(this.mq[par]).add(this.mp[par]), l1 = this.R[a].distanceTo(this.R[b]), l2 = this.R[b].distanceTo(this.R[c]);
    v1.copy(target).sub(pa); const d = clamp(v1.length(), .05, (l1 + l2) * .995); v1.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    v2.copy(pole).addScaledVector(v1, -pole.dot(v1)).normalize(); const mid = v3.copy(pa).addScaledVector(v1, x).addScaledVector(v2, h), end = v4.copy(pa).addScaledVector(v1, d);
    const A = Q().setFromUnitVectors(this.R[b].clone().sub(this.R[a]).normalize(), mid.clone().sub(pa).normalize()), Bq = Q().setFromUnitVectors(this.R[c].clone().sub(this.R[b]).normalize(), end.clone().sub(mid).normalize());
    this.set(a, par, A); this.set(b, a, Bq); this.set(c, b, endQ ? endQ(Bq) : Bq);
  }
  // pero zataknuto za kapu: ovaj je lovac goluba već pogodio jednom, drugi pogodak donosi mu tijelo
  plume(on) { if (!on === !this.pf) return; this.pf = on ? 1 : 0; if (on && !this.pm) { const [y, r] = HAT[this.kind] || HAT.ruza; this.pm = plumeMesh(); this.pm.position.set(r * .86, y * .5, -r * .25); this.pm.rotation.set(-.42, .5, -.36, "YXZ"); this.B.head.add(this.pm); } if (this.pm) this.pm.visible = !!on && !this.pg; this.ps = 0; }
  // perec na leđima dok ga golub ne ukrade; k: malo veći kad ga gleda golub
  perec(on, k = 1) { if (!on && !this.pz?.visible) return; if (on && !this.pz) { this.pz = perecMesh(); seeThru(this.pz); const q = this.R.hips, c = this.R.spine; this.pz.position.set(0, (c.y - q.y) * .6, -.2); this.pz.rotation.set(.1, Math.PI, 0); this.B.hips.add(this.pz); } this.pz.visible = !!on; if (on) this.pz.scale.setScalar(k); }
  pzAt(v) { return this.pz?.parent ? this.pz.getWorldPosition(v) : null; }
  yolk(on) { if (!on && !this.yo?.visible) return; if (on && !this.yo) { this.yo = yolkMesh((HAT[this.kind] || HAT.ruza)[1]); seeThru(this.yo); this.B.head.add(this.yo); } this.yo.visible = !!on; if (on) this.yo.position.set(0, this.wy ?? (HAT[this.kind] || HAT.ruza)[0], 0); }
  crown(on) { if (on && !this.kr) { const [y, r] = HAT[this.kind] || HAT.ruza; this.kr = crownMesh(r); this.kr.position.set(0, y + (this.wt || 0), -.005); this.B.head.add(this.kr); } if (this.kr) this.kr.visible = !!on; }
  wear(k = "") { if (k === (this.wk || "")) return; this.wk = k; if (this.wm) this.B.head.remove(this.wm); this.wm = k ? hatMesh(k, mat("ormar", { vertexColors: true, roughness: .78 })) : null; const y = (HAT[this.kind] || HAT.ruza)[0]; this.wt = 0; if (this.wm) { this.wm.position.set(0, y - .03, -.005); seeThru(this.wm); this.B.head.add(this.wm); } this.topOff(); }
  // runda „Join the flock”: golublja glava, krila i rep preko lovčeve odjeće; puška se skloni, a šešir i kruna idu na vrh nove glave
  birdy(on) { if (!on === !this.pg) return; this.pg = on ? 1 : 0; if (on) (this.pq ??= birdParts(this)).t = 0; if (this.pq) for (const m of [this.pq.head, this.pq.tail, ...this.pq.w]) m.visible = !!on; this.topOff(); }
  topOff() { const g = this.pg, y = g ? PG_TOP : (HAT[this.kind] || HAT.ruza)[0]; if (isBag(this.wk)) { const k = g ? .62 : 1.04, b = g ? y - .05 : 0; this.wm.position.set(0, b, 0); this.wm.scale.setScalar(k); this.wt = b + BAG * k - y; } else { if (this.wm) { this.wm.position.y = y - .03; this.wm.scale.setScalar(WEAR * (g ? 1.3 : 1)); } this.wt = this.wm ? hatOf(this.wk).top * WEAR * (g ? 1.3 : 1) - .03 : 0; } this.wy = y + this.wt; if (this.kr) this.kr.position.y = this.wy; if (this.pm) this.pm.visible = !!this.pf && !g; }
  flap(dt, t) { const q = this.pq; q.t += dt; const k = q.t < .16 ? .2 + q.t * 6.9 : 1 + .3 * Math.exp(-(q.t - .16) * 9) * Math.cos((q.t - .16) * 20), v = clamp(this.m?.v / 6 || 0, 0, 1); q.head.scale.setScalar(k); q.head.position.z = Math.sin((this.m?.u || 0) * 12.566) * .05 * v; q.tail.scale.setScalar(Math.min(1.15, k)); q.tail.rotation.set(Math.sin(t * 7) * .12, Math.sin(t * 5) * .16, 0); for (const m of q.w) m.scale.setScalar(clamp(k, .2, 1)); }
  flinch() { this.fz = 1; }
  // Zorin laso i mreža koja joj padne na glavu
  lasso(dt) {
    const L = this.las; if (!L) { if (this.lg) this.lg.visible = this.ln.visible = false; return; } if (!this.lg) { const m = mat("laso", { color: "#d9b25a", roughness: .9 }), n = new THREE.MeshBasicMaterial({ color: "#d9c08a", wireframe: true }); this.lg = new THREE.Group(); const r = new THREE.Mesh(new THREE.TorusGeometry(.42, .012, 6, 40).rotateX(Math.PI / 2), m), d = new THREE.Mesh(new THREE.CircleGeometry(.41, 18, 0, 6.283).rotateX(-Math.PI / 2), n), h = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, 1, 6).translate(0, .5, 0), m); this.lg.add(r, d); this.lr = h; this.ln = new THREE.Mesh(new THREE.CylinderGeometry(.2, .46, 1.5, 16, 9, true), n); this.model.add(this.lg, this.ln); this.lg.add(h); this.lg.traverse(o => o.castShadow = true); }
    const h = this.mp.hand_R; this.lg.visible = L.k > .02 && L.net < .01; this.ln.visible = L.net > .02; if (this.lg.visible) { this.lg.position.set(h.x + Math.sin(L.a) * .3 * (1 - L.y), h.y + .3 + L.y, h.z + Math.cos(L.a) * .3 * (1 - L.y)); this.lg.rotation.set(Math.cos(L.a) * .22, 0, -Math.sin(L.a) * .22); this.lg.scale.setScalar(L.k); v1.copy(h).sub(this.lg.position); this.lr.scale.set(1, v1.length() / L.k, 1); this.lr.quaternion.copy(this.lg.quaternion).invert().multiply(Q().setFromUnitVectors(UP, v1.normalize())); this.lr.visible = L.y < .5; }
    if (this.ln.visible) { this.ln.position.set(this.mp.hips.x, this.mp.hips.y + .12, this.mp.hips.z + .03); this.ln.rotation.z = Math.sin(this.ct * 21) * .06; this.ln.scale.set(1, .9 + Math.sin(this.ct * 17) * .03, 1); }
  }
  // dlan točno na zadanu točku: ručni zglob je iza dlana, pa se cilj popravlja u nekoliko koraka
  arm(S, g, pole, roll) {
    const sg = S === "L" ? 1 : -1, off = V(sg * -.013, -.066, .06), T = g.clone(), W = V(), hand = q => Q().setFromAxisAngle(v4.set(0, -.74, .67).applyQuaternion(q), roll).multiply(q); this.set("clav_" + S, "chest", Q().copy(this.mq.chest));
    for (let i = 0; i < 5; i++) { if (i) T.copy(g).sub(W.copy(off).applyQuaternion(this.mq["hand_" + S])); this.limb("uparm_" + S, "loarm_" + S, "hand_" + S, "clav_" + S, T, pole, hand); }
    (this.err ??= {})[S] = W.copy(off).applyQuaternion(this.mq["hand_" + S]).add(this.mp["hand_" + S]).distanceTo(g);
  }
  fix() { if (!this.group.userData.pos) for (const b of ORDER) if (b !== "hips") this.B[b].position.copy(this.R[b]).sub(this.R[PARENT[b]]); this.group.userData.pos = true; }
  // pad: 1 = poskliznuo se, 2 = odbačen, 3 = koprca se u mreži
  tumble(dt, s, t) {
    if (s.fall > 0 && !this.was) this.ft = 0; this.was = s.fall > 0; this.ft += dt; this.fk = s.fk || this.fk || 1; const net = this.fk === 3, k = this.fl, R = this.R, e = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, "YXZ")), sp = clamp(this.ft / .65, 0, 1), wild = net ? 1 : clamp(1.6 - this.ft, .25, 1);
    const A = net ? 1.45 * k : this.fk === 2 && sp < 1 ? -7.78 * sp * (2 - sp) : -1.5 * k, F = e(A, 0, net ? Math.sin(t * 9) * .4 * k : Math.sin(t * 5) * .06); this.mp.hips.copy(R.hips); this.mp.hips.y = lerp(R.hips.y, .17, k) + (net ? Math.abs(Math.sin(t * 9)) * .06 : 0) + (this.fk === 1 ? Math.sin(clamp(this.ft / .45, 0, 1) * Math.PI) * .25 : 0); this.B.hips.position.copy(this.mp.hips); this.mq.hips.copy(F); this.B.hips.quaternion.copy(F);
    const J = (x, y, z) => e(x, y, z).premultiply(F), D = (x, y, z) => V(x, y, z).applyQuaternion(F); this.set("spine", "hips", J(Math.sin(t * 8) * .1 * wild, 0, 0)); this.set("chest", "spine", J(Math.sin(t * 8 + 1) * .16 * wild, 0, 0)); this.set("neck", "chest", J(.2, 0, 0)); this.set("head", "neck", J(.35 + Math.sin(t * 9) * .2 * wild, Math.sin(t * 6) * .4 * wild, 0));
    for (const [S, x] of [["L", 1], ["R", -1]]) { const w = Math.sin(t * 15 + (x > 0 ? 0 : 2.6)); this.limb("upleg_" + S, "loleg_" + S, "foot_" + S, "hips", D(x * (.17 + .12 * wild), -this.legL * (.72 - .16 * w * wild), .3 * wild + .3 * w * wild).add(this.mp.hips), D(x * .4, 0, 1), () => J(-.4, 0, 0)); this.set("clav_" + S, "chest", Q().copy(this.mq.chest)); const u = Math.sin(t * 13 + x * 1.4); this.limb("uparm_" + S, "loarm_" + S, "hand_" + S, "clav_" + S, D(x * (.42 + .1 * u), .2 + .32 * u * wild, .12 + .22 * wild).add(this.mp.chest), D(x, -.4, -.7)); }
    if (this.weapon) { this.weapon.visible = !this.pg && !this.pn; this.weapon.position.set(-.85 * k, lerp(1.1, .05, k) + Math.sin(sp * Math.PI) * .5, .35); this.weapon.quaternion.copy(e(sp * 6.28, .8, 1.5)); }
    if (net) { if (!this.net) { const g = new THREE.SphereGeometry(1, 11, 7); this.net = new THREE.Group(); this.net.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#c9b07a", wireframe: true })), new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#cdb98a", transparent: true, opacity: .1, depthWrite: false }))); this.model.add(this.net); } this.net.position.set(0, .28, .1); this.net.scale.set(.62, .42 + Math.sin(t * 9) * .03, 1.08); }
    this.fix();
  }
  // skok za golubom: ispružen naprijed, ruke ispred glave, noge mlataraju; na tlu klizi na trbuhu, a noge mu se prebace preko leđa
  dive(dt, s, t) {
    if (s.fall > 0 && (!this.was || this.fk !== 4)) { this.ft = this.lt = 0; } this.was = s.fall > 0; this.ft += dt; this.fk = 4; if (s.fall > 0 && !s.air) this.lt += dt; const k = this.fl, R = this.R, e = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, "YXZ")), gr = clamp(this.lt / .1, 0, 1), hit = Math.sin(clamp(this.lt / .55, 0, 1) * Math.PI), wild = 1 - gr;
    const F = e((1.38 + .16 * gr) * k, 0, Math.sin(t * 9) * .07 * k * wild); this.mp.hips.copy(R.hips); this.mp.hips.y = lerp(R.hips.y, lerp(1.08, .19 + hit * .05, gr), k); this.B.hips.position.copy(this.mp.hips); this.mq.hips.copy(F); this.B.hips.quaternion.copy(F);
    const J = (x, y, z) => e(x * k, y * k, z * k).premultiply(F), D = (x, y, z) => V(x, y, z).applyQuaternion(F); this.set("spine", "hips", J(-.1 - .22 * hit, 0, 0)); this.set("chest", "spine", J(-.16 - .1 * gr, Math.sin(t * 11) * .08 * wild, 0)); this.set("neck", "chest", J(-.42, 0, 0)); this.set("head", "neck", J(-.62 + .2 * gr, Math.sin(t * 13) * .12 * wild, 0));
    for (const [S, x] of [["L", 1], ["R", -1]]) { const w = Math.sin(t * 19 + (x > 0 ? 0 : 3.1)); this.limb("upleg_" + S, "loleg_" + S, "foot_" + S, "hips", D(x * (.13 + .1 * gr), -this.legL * (.96 - .1 * Math.abs(w) * wild - .5 * hit), -(.2 * w * wild) - .62 * hit).add(this.mp.hips), D(x * .3, 0, 1), () => J(.9, 0, 0)); this.set("clav_" + S, "chest", Q().copy(this.mq.chest)); const u = Math.sin(t * 23 + x); this.limb("uparm_" + S, "loarm_" + S, "hand_" + S, "clav_" + S, this.pg ? D(x * .62, .26, -.12 - .3 * Math.sin(t * 26) * wild).add(this.mp.chest) : D(x * (.15 + .3 * gr + .05 * u * wild), .74 - .16 * gr, .1 - .06 * gr + .05 * u * wild).add(this.mp.chest), D(x, -.2, .5)); }
    if (this.weapon) { this.weapon.visible = !this.pg && !this.pn; this.weapon.position.copy(D(.1, .1, -.24).add(this.mp.chest)); this.weapon.quaternion.copy(F).multiply(e(-1.35, 0, .5)); }
    this.fix();
  }
  // s: {vx,vz (lokalno prema +Z), air, pitch, dance, reload, aim, wave, sad, fall, fk, slap}
  update(dt, s, t) {
    if (this.pf && this.ps < 1) { const q = this.ps = Math.min(1, this.ps + dt * 2); this.pm.scale.setScalar(q < .45 ? .2 + q * 4 : 2 - (q - .45) * 1.82); } // novo pero prvo malo naraste
    this.fl = lerp(this.fl, s.fall > 0 ? 1 : 0, damp(s.fall > 0 ? 13 : 8, dt)); if (this.net) this.net.visible = s.fall > 0 && this.fk === 3; if (this.pg) this.flap(dt, t); if (s.fall > 0 || this.fl > .04) return (s.fall > 0 ? s.fk : this.fk) === 4 ? this.dive(dt, s, t) : this.tumble(dt, s, t); this.was = false; if (this.bag) this.bag.visible = s.slap !== undefined;
    this.kick = Math.max(0, this.kick - dt * (this.kind === "tehnicar" ? 8 : 4)); if (this.fm) { this.fx -= dt; this.fm.visible = this.fx > 0; } this.fz = Math.max(0, (this.fz || 0) - dt * 2.6);
    // koji je pokret na redu; kad se promijeni, stari se kratko prelije u novi
    const mode = s.slap !== undefined ? "slap" : s.kck > 0 ? "kick" : s.kip ? "kip" + s.kip : s.stare ? "stare" : s.sad ? "sad" : s.skd ? "skid" : s.mob ? "mob" : s.clp ? "clap" : s.boo ? "boo" : s.dance ? "dance" : s.wave ? "wave" : "go", P = this.P ??= new Float32Array(PN), O = this.O ??= new Float32Array(PN), F = this.F ??= new Float32Array(PN); if (mode !== this.mode) { this.kw = 0; if (mode === "dance") { this.ct = 0; this.cn = -1; } this.las = null; if (this.mode) { F.set(O); this.bt = 0; } else this.bt = 1; this.mode = mode; }
    Mv.locomotion(P, this, s, dt, t); if (mode === "slap") Mv.slap(P, this, s); else if (mode === "kick") Mv.kick(P, this, s); else if (s.kip) Mv.statue(P, this, s, dt, t); else if (mode === "stare") Mv.stareAt(P, this, s, dt, t); else if (mode === "sad") Mv.sadness(P, this, s, dt, t); else if (mode === "skid") Mv.skid(P, this, s, dt, t); else if (mode === "mob") Mv.mobbed(P, this, s, dt, t); else if (mode === "clap") Mv.clap(P, this, s, dt, t); else if (mode === "boo") Mv.boo(P, this, s, dt, t); else if (mode === "go" && s.bt >= 0) Mv.groove(P, this, s.bt, 1 - clamp(this.m.v / 3, 0, .8)); else if (mode === "dance") Mv.celebrate(P, this, s, dt, t); else if (mode === "wave") Mv.wave(P, this, s, dt, t); this.bt = Math.min(1, this.bt + dt / (mode === "kick" || mode === "skid" ? .07 : .2)); { const b = this.bt * this.bt * (3 - 2 * this.bt); for (let i = 0; i < PN; i++) O[i] = b < 1 ? lerp(F[i], P[i], b) : P[i]; }
    const R = this.R, I = Mv.I, pt = (mode === "go" ? s.pitch || 0 : 0), g = (O[I.gL] + O[I.gR]) / 2, e = (i, x = 0, y = 0, z = 0) => Q().setFromEuler(new THREE.Euler(O[i] + x, O[i + 1] + y, O[i + 2] + z, "YXZ")), nw = this.pg || this.pn, tw = this.weapon && !nw ? -.5 * O[I.gL] : 0, fz = this.fz * this.fz, am = nw ? 0 : 1 - (this.low ?? 1);
    this.mp.hips.copy(R.hips); this.mp.hips.x += O[0]; this.mp.hips.y += O[1] - fz * .05; this.mp.hips.z += O[2]; this.B.hips.position.copy(this.mp.hips); this.mq.hips.copy(e(I.h)); this.B.hips.quaternion.copy(this.mq.hips);
    this.set("spine", "hips", e(I.sp, -pt * .22 + O[I.h] - fz * .1, tw * .35 + O[I.h + 1] * .5, O[I.h + 2] * .5)); this.set("chest", "spine", e(I.ch, -pt * .42 + O[I.h] + O[I.sp] - fz * .22, tw * .8 + O[I.sp + 1] * .8, O[I.sp + 2] + O[I.h + 2] * .3)); this.set("neck", "chest", e(I.nk, -pt * .6 + (O[I.ch] + O[I.sp]) * .5 - fz * .1, tw * .35 + O[I.ch + 1] * .4, O[I.ch + 2] * .5)); this.set("head", "neck", e(I.hd, -pt * .85 + O[I.nk] + O[I.ch] * .3 + fz * .2, fz * .3 + (this.kind === "ruza" && mode === "go" ? Math.sin(t * .7) * .3 : 0), g * (.07 + am * (this.weapon?.userData.pistol ? 0 : .16))));
    for (const [S, i] of [["L", I.fL], ["R", I.fR]]) this.limb("upleg_" + S, "loleg_" + S, "foot_" + S, "hips", V(O[i], O[i + 1], O[i + 2]), V(R["foot_" + S].x * .8, 0, 1).applyQuaternion(this.mq.hips), () => Q().setFromEuler(new THREE.Euler(O[i + 3], O[i + 4], 0, "YXZ")));
    const C = (x, y, z) => V(x, y, z).applyQuaternion(this.mq.chest).add(this.mp.chest), hy = R.uparm_R.y - R.chest.y, free = (S, i) => [C(O[i], hy + O[i + 1], O[i + 2]), V(O[i + 3], O[i + 4], O[i + 5]).applyQuaternion(this.mq.chest)];
    let gr = null, fo = null, pist = false; if (nw) { if (this.weapon) this.weapon.visible = false; } else if (this.weapon) {
      // kundak sjedi u jamici ramena, a šake se namještaju na hvatišta; kad ruka ne doseže, pomiče se puška
      const w = this.weapon, u = w.userData, run = clamp(this.m.v / 5, 0, 1.5), ph = this.m.u * 6.283, ga = this.ga.update(dt, clamp(s.reload || 0, 0, 1)), rl = ga.env, kk = this.kick * this.kick; pist = u.pistol; const big = pist ? .8 : BIG[this.kind] || 1.15; this.low = lerp(this.low ?? 1, s.aim || this.kick > 0 ? 0 : 1, damp(s.aim ? 14 : 7, dt)); const lo = this.low * (1 - rl), sway = Math.sin(ph) * run * lo;
      if (pist) this.wq.setFromEuler(new THREE.Euler(-pt * (1 - rl * .6) + lo * (.45 + run * .15) - kk * .2 * big - rl * .3, lo * .35 + rl * .4, -rl * .3 + sway * .06, "YXZ")); else this.wq.setFromEuler(new THREE.Euler(-pt * (1 - rl * .6) + lo * (.36 - run * .05) - kk * .2 * big + rl * (this.kind === "zamkar" ? .12 : -.05) - fz * .3, lo * (.68 + run * .1) + rl * .3 + sway * .07, rl * -.3 - lo * .15, "YXZ"));
      const piv = pist ? u.grip : V(0, u.grip.y * .4, u.butt); w.position.copy(pist ? C(-.13, hy - .05 - lo * .2 + rl * .02, .42 - lo * .08 - rl * .08) : C(R.uparm_R.x + .055 + lo * .01, hy + .045 - lo * .15 - rl * .05, .085 + lo * .03)).sub(v4.copy(piv).applyQuaternion(this.wq)); w.position.add(v4.set(0, 0, -kk * .06 * big).applyQuaternion(this.wq)); w.position.y += Math.abs(sway) * .02;
      const wf = O[I.wf]; if (wf > 0) { w.position.lerp(C(O[I.w], hy + O[I.w + 1], O[I.w + 2]), wf); this.wq.slerp(Q().setFromEuler(new THREE.Euler(O[I.w + 3], O[I.w + 4], O[I.w + 5], "YXZ")).premultiply(this.mq.chest), wf); } w.quaternion.copy(this.wq); w.visible = true;
      const gp = (l, o) => l.clone().add(o).applyQuaternion(this.wq).add(w.position); gr = gp(u.grip, ga.R); fo = gp(u.hold, ga.L).addScaledVector(v4.set(0, 0, 1).applyQuaternion(this.wq), pist ? 0 : -.1 * Math.max(0, pt)); // kad cilja visoko, lijeva šaka klizne bliže
    }
    if (this.pg) { const v = clamp(this.m.v / 6, 0, 1), f = Math.sin(t * lerp(5, 15, v)), up = lerp(-.3, .12, v) + f * lerp(.06, .34, v); for (const [S, x] of [["L", 1], ["R", -1]]) this.arm(S, C(x * lerp(.42, .6, v), hy + up, -.1 + .06 * f * v), V(x * .3, .4, -1).applyQuaternion(this.mq.chest), 0); }
    else if (this.pn === 2) { /* „Bare hands”: ruke ispružene naprijed, prsti hvataju zrak */ const v = clamp(this.m.v / 6, 0, 1), w = t * lerp(4, 15, v); for (const [S, x, o] of [["L", 1, 0], ["R", -1, 2.6]]) this.arm(S, C(x * (lerp(.24, .2, v) + .03 * Math.sin(w * .7 + o)), hy + lerp(-.06, .1, v) + lerp(.03, .1, v) * Math.sin(w + o), lerp(.42, .56, v) + lerp(.02, .06, v) * Math.cos(w + o)), V(x * .8, -1, -.1).applyQuaternion(this.mq.chest), 0); }
    else if (this.pn) { const v = clamp(this.m.v / 6, 0, 1), w = t * 11; for (const [S, x, o] of [["L", 1, 0], ["R", -1, 2.4]]) this.arm(S, C(x * (.3 + .13 * Math.sin(w + o) * v), hy + lerp(-.12, .5, v) + .09 * Math.cos(w * 1.3 + o) * v, lerp(.3, .1, v)), V(x, lerp(-1, -.25, v), -.25).applyQuaternion(this.mq.chest), 0); }
    else for (const [S, i, G, tp, pole, roll] of [["R", I.aR, O[I.gR], gr, V(-.62, -1, -.35), pist ? .9 : .55], ["L", I.aL, O[I.gL], fo, pist ? V(.8, -.7, -.1) : V(.55, -1, .1), pist ? -.6 : -.95]]) { if (G > .99) { this.arm(S, tp, pole, roll); continue; } const [T, q] = free(S, i); if (G > .01) { T.lerp(tp, G); q.lerp(pole, G); } this.arm(S, T, q, roll * G); }
    this.lasso(dt);
    this.fix();
  }
  muzzle(o = V()) { return this.weapon.localToWorld(o.copy(this.weapon.userData.tip)); }
}
const PARENT = { spine: "hips", chest: "spine", neck: "chest", head: "neck" }; for (const s of ["L", "R"]) Object.assign(PARENT, { ["clav_" + s]: "chest", ["uparm_" + s]: "clav_" + s, ["loarm_" + s]: "uparm_" + s, ["hand_" + s]: "loarm_" + s, ["upleg_" + s]: "hips", ["loleg_" + s]: "upleg_" + s, ["foot_" + s]: "loleg_" + s });

// ---------------- pogled iz prvog lica ----------------
const SLEEVE = { kaskader: "#efeae0", sokolar: "#6d5a3c", pekarica: "#8fb4cc", strijelac: "#4d5a38", zamkar: "#a4482f", tehnicar: "#4b5560" }, GLOVE = { kaskader: "#20252b", sokolar: "#7b4a26", pekarica: "#e9dfc9", strijelac: "#4a3424", zamkar: "#6a4a2c", tehnicar: "#26292d" };
// Šaka drži zamišljenu šipku uzduž Z: dlan je ispod nje, prsti idu uz jednu stranu i preko vrha, palac uz drugu.
// a, b: pola širine i visine onoga što drži; f: kutovi triju članaka; idx: kutovi kažiprsta
class Hand {
  constructor(type, left, { a, b, f, idx, thumb }) {
    const s = this.s = left ? 1 : -1, g = this.g = new THREE.Group(), gl = new THREE.MeshStandardMaterial({ color: GLOVE[type], roughness: .78, normalMap: fabric() }), skin = new THREE.MeshStandardMaterial({ color: SKIN[type], roughness: .52 }), sl = new THREE.MeshStandardMaterial({ color: SLEEVE[type], roughness: .95, normalMap: fabric() }); gl.normalMap.repeat.set(5, 5); sl.normalMap.repeat.set(12, 12);
    const add = (p, geo, m, x = 0, y = 0, z = 0, rz = 0, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); p.add(o); return o; };
    // dlan i zglobovi
    const py = -b - .0135; add(g, new THREE.SphereGeometry(1, 20, 14).scale(a + .02, .0165, .041), gl, s * .004, py, 0, s * -.1); add(g, new THREE.SphereGeometry(.0205, 16, 12).scale(1, 1, 1.35), gl, s * (a + .004), py + .001, -.006);
    this.fing = []; for (let i = 0; i < 4; i++) { const z = .0315 - i * .0205, r = [.0093, .0097, .0093, .0083][i], l = [.031, .034, .0315, .025][i], q = i === 0 && idx ? idx : f, J = []; let p = g, x = -s * (a + r + .002), y = -b - .004; add(g, new THREE.SphereGeometry(r * 1.22, 12, 10), gl, x, y, z);
      for (let k = 0; k < 3; k++) { const j = new THREE.Group(), L = l * [1, .74, .6][k], rr = r * [1, .94, .86][k]; j.position.set(x, y, z * (k ? 0 : 1)); j.rotation.z = -s * q[k]; add(j, new THREE.CapsuleGeometry(rr, L, 5, 12), k ? skin : gl, 0, L / 2, 0); if (!k) add(j, new THREE.TorusGeometry(rr * 1.04, .0017, 6, 14).rotateX(Math.PI / 2), gl, 0, L * .92, 0); if (k === 2) add(j, new THREE.SphereGeometry(rr * .62, 8, 6).scale(1, 1.3, .8), NAIL, -s * rr * .55, L * .95, 0); p.add(j); J.push([j, -s * q[k]]); p = j; x = 0; y = L; } this.fing.push(J); }
    // palac
    { const t = thumb || [.25, -.55, .5]; let p = g, x = s * (a + .012), y = -b - .002, z = .004; this.th = []; for (let k = 0; k < 2; k++) { const j = new THREE.Group(), L = k ? .022 : .03; j.position.set(x, y, z); j.rotation.set(k ? .15 : t[2], 0, s * (k ? -t[1] : -t[0]) * -1); add(j, new THREE.CapsuleGeometry(k ? .0098 : .0112, L, 5, 12), k ? skin : gl, 0, L / 2, 0); p.add(j); this.th.push([j, j.rotation.z]); p = j; x = 0; y = L; z = 0; } }
    // ručni zglob, manšeta i rukav, okreću se prema laktu
    this.wr = V(s * (a + .016), py - .004, -.014); const A = this.arm = new THREE.Group(); A.position.copy(this.wr); add(A, new THREE.SphereGeometry(.0235, 14, 12), gl); add(A, new THREE.CylinderGeometry(.0265, .023, .05, 18).rotateX(Math.PI / 2), gl, 0, 0, .026); add(A, new THREE.TorusGeometry(.0275, .0038, 8, 20), gl, 0, 0, .05); const P = [], N = 26; for (let i = 0; i <= N; i++) { const k = i / N; P.push(new THREE.Vector2(.0315 + k * .026 + Math.sin(k * 34) * .0016 * (1 - k * .5) + Math.sin(k * 13) * .0016 + (i < 2 ? .0022 : 0), .056 + k * .46)); } const ge = new THREE.LatheGeometry(P, 22).rotateX(Math.PI / 2), q = ge.attributes.position; for (let i = 0; i < q.count; i++) { const z = q.getZ(i), t = Math.atan2(q.getY(i), q.getX(i)), k = 1 + Math.sin(t * 3 + z * 40) * .025; q.setX(i, q.getX(i) * k); q.setY(i, q.getY(i) * k); } ge.computeVertexNormals(); add(A, ge, sl).material.side = THREE.DoubleSide;
    if (type === "tehnicar" && left) { add(A, new THREE.CylinderGeometry(.0305, .0305, .02, 20).rotateX(Math.PI / 2), RUB, 0, 0, .03); add(A, new THREE.BoxGeometry(.03, .008, .026), RUB, 0, .031, .03); add(A, new THREE.PlaneGeometry(.024, .02).rotateX(-Math.PI / 2), LED, 0, .0356, .03); } if (type === "zamkar") add(A, new THREE.TorusGeometry(.0285, .003, 8, 20), STR, 0, 0, .02); g.add(A); bake(g);
  }
  // open: 0 stisnuta, 1 otvorena; lakat u prostoru puške
  pose(open, elbow) { for (const J of this.fing) for (const [j, r] of J) j.rotation.z = r * (1 - open * .75) + this.s * open * .16; for (const [j, r] of this.th) j.rotation.z = r * (1 - open * .6); eq.copy(this.g.quaternion).invert(); v1.copy(elbow).sub(this.g.position).applyQuaternion(eq).sub(this.wr).normalize(); this.arm.quaternion.setFromUnitVectors(FWD, v1); }
}
const FWD = V(0, 0, 1), eq = Q(), SKIN = { kaskader: "#c98d6a", sokolar: "#d8a78a", pekarica: "#e3ae90", strijelac: "#d39c7e", zamkar: "#c98f6c", tehnicar: "#e0ae8e" }, NAIL = new THREE.MeshStandardMaterial({ color: "#efc6b2", roughness: .35 }), RUB = new THREE.MeshStandardMaterial({ color: "#15171a", roughness: .7 }), LED = new THREE.MeshBasicMaterial({ color: "#5dff7a", toneMapped: false }), STR = new THREE.MeshStandardMaterial({ color: "#d9b25a", roughness: .8 });
// kako koji lik drži svoju pušku: šaka [a, b, kutovi prstiju], nagib rukohvata, laktovi; položaj pri punjenju i trku; snaga trzaja
const HOLD = {
  kaskader: { R: { a: .021, b: .0165, f: [.05, 1.4, .8], idx: [-.3, .95, .7] }, L: { a: .026, b: .025, f: [0, 1.2, .6], thumb: [.2, -.5, .9] }, tilt: .16, eR: V(-.17, -.4, -.42), eL: V(.26, -.36, -.4), rl: { p: [-.04, .04, .04], r: [.42, .3, .5] }, run: { p: [.0, -.06, .03], r: [-.42, .25, .1] }, kick: [.06, .24, .008, 150, 15] },
  sokolar: { R: { a: .021, b: .0165, f: [.05, 1.35, .75], idx: [-.35, 1.05, .8] }, L: { a: .026, b: .025, f: [-.05, .55, .5] }, tilt: .5, eR: V(-.2, -.36, -.5), eL: V(.24, -.42, -.24), rl: { p: [-.1, -.05, -.02], r: [.62, .34, .2] }, run: { p: [-.02, -.05, .03], r: [-.24, .58, .3] }, kick: [.19, .34, .03, 54, 9] },
  strijelac: { R: { a: .021, b: .0165, f: [.05, 1.35, .75], idx: [-.35, 1.05, .8] }, L: { a: .021, b: .02, f: [-.05, .55, .5] }, tilt: .62, eR: V(-.2, -.36, -.5), eL: V(.22, -.42, -.2), rl: { p: [-.05, .035, .05], r: [.1, .28, .42] }, run: { p: [-.03, -.05, .03], r: [-.18, .62, .25] }, kick: [.085, .12, .012, 90, 13] },
  zamkar: { R: { a: .02, b: .0165, f: [.05, 1.35, .75], idx: [-.35, 1.05, .8] }, L: { a: .026, b: .025, f: [-.05, .5, .5] }, tilt: .5, eR: V(-.2, -.36, -.5), eL: V(.24, -.42, -.24), rl: { p: [-.03, .0, .06], r: [-.12, .2, .16] }, run: { p: [-.02, -.05, .03], r: [-.24, .58, .3] }, kick: [.105, .2, .02, 80, 12] },
  pekarica: { R: { a: .021, b: .0165, f: [.05, 1.35, .75], idx: [-.35, 1.05, .8] }, L: { a: .028, b: .028, f: [-.05, .75, .5] }, tilt: .5, eR: V(-.2, -.36, -.5), eL: V(.24, -.42, -.24), rl: { p: [-.05, -.03, .02], r: [.1, .3, .22] }, run: { p: [-.02, -.05, .03], r: [-.24, .58, .3] }, kick: [.12, .16, .02, 62, 10] },
  tehnicar: { R: { a: .021, b: .0165, f: [.05, 1.4, .8], idx: [-.3, .95, .7] }, L: { a: .026, b: .025, f: [0, 1.2, .6], thumb: [.2, -.5, .9] }, tilt: .16, eR: V(-.17, -.4, -.42), eL: V(.26, -.36, -.4), rl: { p: [-.045, .035, .04], r: [.3, .32, .4] }, run: { p: [.0, -.06, .03], r: [-.42, .25, .1] }, kick: [.035, .14, .004, 190, 19] },
};
class Spring { constructor(k, c) { this.k = k; this.c = c; this.x = this.v = 0; } up(dt) { for (let n = Math.ceil(dt / .012), h = dt / n; n > 0; n--) { this.v += (-this.k * this.x - this.c * this.v) * h; this.x += this.v * h; } return this.x; } }
// perje u cijevi: šest pera viri iz puške dok se ne očisti
let stG = null; const stuffG = () => stG ??= [["#5b6472", "#a9b3bf"], ["#dfe4e8", "#f3f5f6"], ["#474f5c", "#97a2af"], ["#8b95a2", "#c9d0d7"], ["#3d4552", "#a3acb8"], ["#c9d0d7", "#eceff1"]].map(([a, b], i) => feather(.1 + (i % 3) * .02, .017, new THREE.Color(a), new THREE.Color(b)));
export class ViewModel {
  constructor(type, cue) {
    this.g = new THREE.Group(); this.type = type; const w = this.w = makeWeapon(type), u = w.userData, H = this.H = HOLD[type]; w.rotation.y = Math.PI; const h = this.h = new THREE.Group(); h.add(w); this.g.add(h);
    const R = this.R = new Hand(type, false, H.R), L = this.L = new Hand(type, true, H.L); this.r0 = u.grip.clone(); this.l0 = u.fore.clone(); R.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0))).premultiply(Q().setFromAxisAngle(V(1, 0, 0), H.tilt)); if (u.pistol) L.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0))).premultiply(Q().setFromAxisAngle(V(1, 0, 0), H.tilt)); else L.g.rotation.set(0, .16, .12); w.add(R.g, L.g);
    this.flash = flashMesh(type); this.flash.position.copy(u.tip); w.add(this.flash); this.g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } }); const [, , , k, c] = H.kick; this.sz = new Spring(k, c); this.sr = new Spring(k * .8, c); this.sy2 = new Spring(k, c); this.sl = new Spring(120, 13); this.fresh(cue);
  }
  // ruke i puška istog lika koriste se ponovno nakon svake zamjene tijela: kao da su tek uzete
  fresh(cue) { this.ga = new GunAnim(this.w, cue); for (const s of [this.sz, this.sr, this.sy2, this.sl]) s.x = s.v = 0; this.fl = this.ads = this.sx = this.sy = this.bobT = this.thr = this.run = this.t = 0; this.eq = 1; this.sinceShot = 9; this.air = 0; this.fall = 0; this.flash.visible = false; this.g.visible = true; this.stuff(1); return this; }
  // k = koliko je puška već očišćena; pera ispadaju jedno po jedno
  stuff(k) {
    if (k >= 1) { if (this.stf) this.stf.visible = false; return; }
    if (!this.stf) { const g = this.stf = new THREE.Group(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }); stuffG().forEach((q, i) => { const o = new THREE.Mesh(q, m), h = new THREE.Group(); o.rotation.set([-.62, -.35, -.8, -.5, -.95, -.2][i], 0, i * 1.3); h.rotation.z = i * 1.047 + .3; h.add(o); g.add(h); o.frustumCulled = false; }); g.rotation.y = Math.PI; g.position.copy(this.w.userData.tip); g.position.z -= .02; this.w.add(g); }
    this.stf.visible = true; this.stf.children.forEach((h, i) => { h.visible = k < .52 + i * .09; h.rotation.x = Math.sin(this.t * 31 + i * 2) * .06; h.scale.setScalar(Math.min(1, .3 + k * 9)); });
  }
  shoot() { const [z, r, y, k] = this.H.kick, w = Math.sqrt(k) * 1.9, q = lerp(1, .55, this.ads); this.fl = .055; this.flash.rotation.z = Math.random() * 6; this.flash.scale.setScalar(.85 + Math.random() * .3); this.sz.v += z * w * q; this.sr.v += r * w * q * .9; this.sy2.v += (Math.random() - .5) * y * w * 3 * q; this.sinceShot = 0; this.ga.shot(); }
  update(dt, { aim, speed, ground, dx, dy, reload, vy }) {
    const u = this.w.userData, H = this.H, h = this.h, ga = this.ga.update(dt, clamp(reload || 0, 0, 1)), rl = ga.env; this.t += dt; this.sinceShot += dt; this.ads = lerp(this.ads, aim && !reload ? 1 : 0, damp(13, dt)); this.fl -= dt; this.flash.visible = this.fl > 0; this.thr = Math.max(0, this.thr - dt * 2.4); this.eq = Math.max(0, this.eq - dt * 1.9);
    this.sx = lerp(this.sx, clamp(-dx * .0022, -.05, .05), damp(9, dt)); this.sy = lerp(this.sy, clamp(dy * .0022, -.04, .04), damp(9, dt)); this.bobT += dt * (speed > .5 && ground ? 3.2 + speed * .85 : 0); if (!ground) this.fall = Math.min(this.fall, vy); else { if (this.air > .12) this.sl.v -= clamp(-this.fall * .05, .12, .8); this.fall = 0; } this.air = ground ? 0 : this.air + dt;
    this.run = lerp(this.run, clamp((speed - 6) / 1.4, 0, 1) * (reload || this.sinceShot < .45 || !ground ? 0 : 1), damp(9, dt)); const a = this.ads, run = this.run * (1 - a), b = clamp(speed / 7, 0, 1) * (1 - a * .85) * (ground ? 1 : .2), th = Math.sin(this.thr * Math.PI), e = this.eq * this.eq * (3 - 2 * this.eq), kz = this.sz.up(dt), kr = this.sr.up(dt), ky = this.sy2.up(dt), ld = this.sl.up(dt), idle = (1 - a * .8) * (1 - b), B = this.bobT, S = Math.sin(B), C = Math.cos(B), [x, y, z] = H.rl.p, [rx, ry, rz] = H.rl.r, r = H.run;
    h.position.set(lerp(u.view.x, u.ads.x, a) + this.sx + C * (.009 + run * .014) * b + rl * x + run * r.p[0], lerp(u.view.y, u.ads.y, a) + this.sy - Math.abs(S) * (.012 + run * .012) * b + Math.sin(this.t * 1.5) * .0022 * idle + rl * y + run * r.p[1] - clamp(vy * .004, -.03, .03) - th * .16 + ld * .5 - e * .28, lerp(u.view.z, u.ads.z, a) + kz + rl * z + run * r.p[2]);
    h.rotation.set(kr + rl * rx + run * (r.r[0] + S * S * .04) - this.sy * 1.4 - th * .5 + ld * .7 - e * .9 + Math.sin(this.t * 1.1) * .004 * idle, this.sx * 1.6 + (1 - a) * .035 + rl * ry + run * (r.r[1] + C * .05) + ky + e * .5, -this.sx * 1.5 + rl * rz + run * (r.r[2] + C * .04) + C * .012 * b + ky * 1.5);
    this.R.g.position.copy(this.r0).add(ga.R); this.L.g.position.copy(this.l0).add(ga.L); this.R.pose(ga.Ro, H.eR); this.L.pose(ga.Lo, H.eL);
  }
  port(o) { return this.w.localToWorld(o.copy(this.w.userData.port)); }
}
