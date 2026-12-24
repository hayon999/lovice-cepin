// Lovci i Teta Ruža: modeli, hod i ruke na oružju (računa se uživo), oružje i pogled iz prvog lica.
import * as THREE from "three";
import { GLTFLoader } from "../vendor/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "../vendor/addons/utils/SkeletonUtils.js";
import { clamp, damp, lerp, wrap } from "./config.js";
import { fabric, dotTex } from "./textures.js";
import { makeWeapon, GunAnim, flashMesh, bake } from "./guns.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), C = h => new THREE.Color(h);
const FILE = { strijelac: "brko", zamkar: "zorka", tehnicar: "stef", ruza: "ruza" }, src = {};
export async function loadHunters(onStep) {
  const fab = fabric(); fab.repeat.set(9, 9); const L = new GLTFLoader(); let n = 0;
  await Promise.all(Object.entries(FILE).map(async ([k, f]) => {
    const g = (await L.loadAsync(new URL(`../models/${f}.glb`, import.meta.url).href)).scene;
    g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const m = o.material; if (m.name === "cloth") { m.normalMap = fab; m.normalScale.set(.35, .35); } if (m.name === "eye") o.castShadow = false; } }); src[k] = g; onStep?.(++n);
  }));
}
const ORDER = ["hips", "spine", "chest", "neck", "head", "clav_L", "uparm_L", "loarm_L", "hand_L", "clav_R", "uparm_R", "loarm_R", "hand_R", "upleg_L", "loleg_L", "foot_L", "upleg_R", "loleg_R", "foot_R"];

const mt = {}; const mat = (k, o) => mt[k] ??= new THREE.MeshStandardMaterial(o);
const bx = (w, h, l, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); return o; };
const q1 = Q(), q2 = Q(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), UP = V(0, 1, 0);
export class Person {
  constructor(kind) {
    this.kind = kind; this.group = new THREE.Group(); const m = SkeletonUtils.clone(src[kind]); this.group.add(m); this.B = {}; this.R = {}; this.mq = {}; this.mp = {};
    m.updateMatrixWorld(true); for (const b of ORDER) { const o = m.getObjectByName(b); this.B[b] = o; this.R[b] = o.getWorldPosition(V()); this.mq[b] = Q(); this.mp[b] = V(); }
    this.legL = this.R.upleg_L.distanceTo(this.R.loleg_L) + this.R.loleg_L.distanceTo(this.R.foot_L); this.ph = Math.random() * 6; this.mv = 0; this.lx = 0; this.lz = 1; this.air = 0; this.kick = 0; this.wq = Q(); this.fl = 0; this.ft = 0;
    if (kind !== "ruza") { this.weapon = makeWeapon(kind, true); m.add(this.weapon); this.ga = new GunAnim(this.weapon, (k, n) => Person.cue?.(this, k, n)); this.fm = flashMesh(kind); this.fm.position.copy(this.weapon.userData.tip); this.weapon.add(this.fm); this.fx = 0; } else { const b = this.bag = new THREE.Group(), r = mat("torba", { color: "#a8323c", roughness: .45 }); b.add(bx(.3, .22, .1, r, 0, -.3, 0), bx(.31, .05, .11, mat("kopca", { color: "#e0b34a", roughness: .3, metalness: .8 }), 0, -.2, 0)); const h = new THREE.Mesh(new THREE.TorusGeometry(.1, .012, 8, 20, Math.PI), r); h.position.y = -.19; b.add(h); b.traverse(o => o.castShadow = true); this.B.hand_L.add(b); } this.model = m; this.meshes = []; m.traverse(o => o.isMesh && !this.fm?.getObjectById(o.id) && this.meshes.push(o));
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
    if (this.weapon) { this.weapon.visible = true; this.weapon.position.set(-.85 * k, lerp(1.1, .05, k) + Math.sin(sp * Math.PI) * .5, .35); this.weapon.quaternion.copy(e(sp * 6.28, .8, 1.5)); }
    if (net) { if (!this.net) { const g = new THREE.SphereGeometry(1, 11, 7); this.net = new THREE.Group(); this.net.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#c9b07a", wireframe: true })), new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#cdb98a", transparent: true, opacity: .1, depthWrite: false }))); this.model.add(this.net); } this.net.position.set(0, .28, .1); this.net.scale.set(.62, .42 + Math.sin(t * 9) * .03, 1.08); }
    this.fix();
  }
  // s: {vx,vz (lokalno prema +Z), air, pitch, dance, reload, aim, wave, sad, fall, fk, slap}
  update(dt, s, t) {
    this.fl = lerp(this.fl, s.fall > 0 ? 1 : 0, damp(s.fall > 0 ? 13 : 8, dt)); if (this.net) this.net.visible = s.fall > 0 && this.fk === 3; if (s.fall > 0 || this.fl > .04) return this.tumble(dt, s, t); this.was = false; if (this.bag) this.bag.visible = s.slap !== undefined;
    const sp = Math.hypot(s.vx || 0, s.vz || 0), k = damp(10, dt); this.mv = lerp(this.mv, clamp(sp / 5, 0, 1.5), k); if (sp > .3) { this.lx = lerp(this.lx, s.vx / sp, k); this.lz = lerp(this.lz, s.vz / sp, k); } this.air = lerp(this.air, s.air ? 1 : 0, damp(12, dt)); this.kick = Math.max(0, this.kick - dt * (this.kind === "tehnicar" ? 8 : 4)); if (this.fm) { this.fx -= dt; this.fm.visible = this.fx > 0; } this.ph += dt * (2.4 + sp * 1.05) * (sp > .3 ? 1 : 0);
    const run = this.mv, ph = this.ph, dn = s.dance || 0, R = this.R, beat = t * 7, pt = (s.pitch || 0);
    const bob = -.018 - Math.abs(Math.sin(ph)) * .035 * run - (sp < .3 ? Math.sin(t * 1.9) * .004 : 0) - this.air * .05 - (dn ? Math.abs(Math.sin(beat)) * .11 : 0) - (s.sad ? .03 : 0);
    this.mp.hips.copy(R.hips); this.mp.hips.y += bob - run * .03; this.mp.hips.x += dn * Math.sin(beat * .5) * .12; this.B.hips.position.copy(this.mp.hips);
    const lean = clamp(this.lz, -1, 1) * run * .09; const e = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, "YXZ"));
    this.mq.hips.copy(e(lean, Math.sin(ph) * .08 * run + dn * Math.sin(beat * .5) * .4, dn * Math.sin(beat) * .1)); this.B.hips.quaternion.copy(this.mq.hips);
    const armed = this.weapon && !dn && !s.sad, tw = armed ? -.5 : 0, slump = s.sad ? .3 : 0;
    this.set("spine", "hips", e(lean * 1.3 - pt * .22 + slump, tw * .35 - Math.sin(ph) * .05 * run, dn * Math.sin(beat + 1) * .12)); this.set("chest", "spine", e(lean * 1.5 - pt * .42 + slump * 1.6, tw * .8, dn * Math.sin(beat + 1.6) * .16)); this.set("neck", "chest", e(lean * .8 - pt * .6 + slump * 1.7, tw * .35, 0)); this.set("head", "neck", e(-pt * .85 + (s.sad ? .75 + Math.sin(t * 2) * .03 : 0) + dn * Math.sin(beat * 2) * .12, (s.sad ? Math.sin(t * 1.4) * .2 : 0) + (this.kind === "ruza" ? Math.sin(t * .7) * .3 : 0), armed ? .07 + (1 - (this.low ?? 1)) * (this.weapon.userData.pistol ? 0 : .16) : 0));
    // noge
    for (const [S, sg] of [["L", 0], ["R", Math.PI]]) {
      const c = Math.cos(ph + sg), sn = Math.sin(ph + sg), str = .34 * run * (this.legL / .85), lift = Math.max(0, -sn) * .19 * run, f = R["foot_" + S]; const T = V(f.x * (1 + dn * .5) + this.lx * c * str, f.y + lift + this.air * (sg ? .22 : .1) + (dn ? Math.max(0, Math.sin(beat + sg)) * .16 : 0), f.z + this.lz * c * str + this.air * (sg ? .12 : -.18) + this.mp.hips.z * 0);
      const pitch = run * (sn < 0 ? .55 * -sn * Math.sign(this.lz + .01) : -.12 * c) + this.air * .4; this.limb("upleg_" + S, "loleg_" + S, "foot_" + S, "hips", T, V(f.x * .8, 0, 1), () => e(pitch, f.x > 0 ? .06 : -.06, 0));
    }
    this.set("clav_L", "chest", e(this.mq.chest ? 0 : 0, 0, 0).premultiply(this.mq.chest)); this.set("clav_R", "chest", Q().copy(this.mq.chest));
    if (armed) {
      // kundak sjedi u jamici ramena, a šake se namještaju na hvatišta; kad ruka ne doseže, pomiče se puška
      const w = this.weapon, u = w.userData, pist = u.pistol, ga = this.ga.update(dt, clamp(s.reload || 0, 0, 1)), rl = ga.env, kk = this.kick * this.kick, big = pist ? .8 : this.kind === "zamkar" ? 1.5 : 1.15; this.low = lerp(this.low ?? 1, s.aim || this.kick > 0 ? 0 : 1, damp(s.aim ? 14 : 7, dt)); const lo = this.low * (1 - rl), sway = Math.sin(ph) * run * lo;
      if (pist) this.wq.setFromEuler(new THREE.Euler(-pt * (1 - rl * .6) + lo * (.45 + run * .15) - kk * .2 * big - rl * .3, lo * .35 + rl * .4, -rl * .3 + sway * .06, "YXZ")); else this.wq.setFromEuler(new THREE.Euler(-pt * (1 - rl * .6) + lo * (.36 - run * .05) - kk * .2 * big + rl * (this.kind === "zamkar" ? .12 : -.05), lo * (.68 + run * .1) + rl * .3 + sway * .05, rl * -.3 - lo * .15, "YXZ"));
      const C = (x, y, z) => V(x, y, z).applyQuaternion(this.mq.chest).add(this.mp.chest), hy = R.uparm_R.y - R.chest.y, piv = u.pistol ? u.grip : V(0, u.grip.y * .4, u.butt); w.position.copy(pist ? C(-.13, hy - .05 - lo * .2 + rl * .02, .42 - lo * .08 - rl * .08) : C(R.uparm_R.x + .055 + lo * .01, hy + .045 - lo * .15 - rl * .05, .085 + lo * .03)).sub(v4.copy(piv).applyQuaternion(this.wq)); w.position.add(v4.set(0, 0, -kk * .06 * big).applyQuaternion(this.wq)); w.position.y += Math.abs(sway) * .015; w.quaternion.copy(this.wq);
      const gp = (l, o) => l.clone().add(o).applyQuaternion(this.wq).add(w.position), gr = gp(u.grip, ga.R), fo = gp(u.hold, ga.L).addScaledVector(v4.set(0, 0, 1).applyQuaternion(this.wq), pist ? 0 : -.1 * Math.max(0, pt)); // kad cilja visoko, lijeva šaka klizne bliže
      this.arm("R", gr, V(-.62, -1, -.35), pist ? .9 : .55); this.arm("L", fo, pist ? V(.8, -.7, -.1) : V(.55, -1, .1), pist ? -.6 : -.95); w.visible = true;
    } else {
      if (this.weapon) this.weapon.visible = false;
      for (const [S, x] of [["L", 1], ["R", -1]]) { const up = dn || s.wave && S === "L"; const swing = Math.sin(ph + (x > 0 ? Math.PI : 0)) * .24 * run, a = R["uparm_" + S]; const T = s.slap !== undefined && S === "L" ? V(lerp(.35, -.12, s.slap), a.y + lerp(.5, -.18, s.slap), lerp(-.12, .5, s.slap)) : up ? V(a.x * 1.7 + Math.sin(beat + x) * .12, a.y + .42 + Math.sin(beat * (dn ? 1 : .8)) * .1, .12) : V(a.x + x * (this.kind === "ruza" ? .19 : .07), a.y - .5, .06 + swing + (s.sad ? .12 : 0)); this.limb("uparm_" + S, "loarm_" + S, "hand_" + S, "clav_" + S, T, V(x * .6, up ? -.6 : 0, -1)); }
    }
    this.fix();
  }
  muzzle(o = V()) { return this.weapon.localToWorld(o.copy(this.weapon.userData.tip)); }
}
const PARENT = { spine: "hips", chest: "spine", neck: "chest", head: "neck" }; for (const s of ["L", "R"]) Object.assign(PARENT, { ["clav_" + s]: "chest", ["uparm_" + s]: "clav_" + s, ["loarm_" + s]: "uparm_" + s, ["hand_" + s]: "loarm_" + s, ["upleg_" + s]: "hips", ["loleg_" + s]: "upleg_" + s, ["foot_" + s]: "loleg_" + s });

// ---------------- pogled iz prvog lica ----------------
const SLEEVE = { strijelac: "#4d5a38", zamkar: "#a4482f", tehnicar: "#4b5560" }, GLOVE = { strijelac: "#4a3424", zamkar: "#6a4a2c", tehnicar: "#26292d" };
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
const FWD = V(0, 0, 1), eq = Q(), SKIN = { strijelac: "#d39c7e", zamkar: "#c98f6c", tehnicar: "#e0ae8e" }, NAIL = new THREE.MeshStandardMaterial({ color: "#efc6b2", roughness: .35 }), RUB = new THREE.MeshStandardMaterial({ color: "#15171a", roughness: .7 }), LED = new THREE.MeshBasicMaterial({ color: "#5dff7a", toneMapped: false }), STR = new THREE.MeshStandardMaterial({ color: "#d9b25a", roughness: .8 });
// kako koji lik drži svoju pušku: šaka [a, b, kutovi prstiju], nagib rukohvata, laktovi; položaj pri punjenju i trku; snaga trzaja
const HOLD = {
  strijelac: { R: { a: .021, b: .0165, f: [.05, 1.35, .75], idx: [-.35, 1.05, .8] }, L: { a: .021, b: .02, f: [-.05, .55, .5] }, tilt: .62, eR: V(-.2, -.36, -.5), eL: V(.22, -.42, -.2), rl: { p: [-.05, .035, .05], r: [.1, .28, .42] }, run: { p: [-.03, -.05, .03], r: [-.18, .62, .25] }, kick: [.085, .12, .012, 90, 13] },
  zamkar: { R: { a: .02, b: .0165, f: [.05, 1.35, .75], idx: [-.35, 1.05, .8] }, L: { a: .026, b: .025, f: [-.05, .5, .5] }, tilt: .5, eR: V(-.2, -.36, -.5), eL: V(.24, -.42, -.24), rl: { p: [-.03, .0, .06], r: [-.12, .2, .16] }, run: { p: [-.02, -.05, .03], r: [-.24, .58, .3] }, kick: [.105, .2, .02, 80, 12] },
  tehnicar: { R: { a: .021, b: .0165, f: [.05, 1.4, .8], idx: [-.3, .95, .7] }, L: { a: .026, b: .025, f: [0, 1.2, .6], thumb: [.2, -.5, .9] }, tilt: .16, eR: V(-.17, -.4, -.42), eL: V(.26, -.36, -.4), rl: { p: [-.045, .035, .04], r: [.3, .32, .4] }, run: { p: [.0, -.06, .03], r: [-.42, .25, .1] }, kick: [.035, .14, .004, 190, 19] },
};
class Spring { constructor(k, c) { this.k = k; this.c = c; this.x = this.v = 0; } up(dt) { for (let n = Math.ceil(dt / .012), h = dt / n; n > 0; n--) { this.v += (-this.k * this.x - this.c * this.v) * h; this.x += this.v * h; } return this.x; } }
export class ViewModel {
  constructor(type, cue) {
    this.g = new THREE.Group(); this.type = type; const w = this.w = makeWeapon(type), u = w.userData, H = this.H = HOLD[type]; w.rotation.y = Math.PI; const h = this.h = new THREE.Group(); h.add(w); this.g.add(h); this.ga = new GunAnim(w, cue);
    const R = this.R = new Hand(type, false, H.R), L = this.L = new Hand(type, true, H.L); this.r0 = u.grip.clone(); this.l0 = u.fore.clone(); R.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0))).premultiply(Q().setFromAxisAngle(V(1, 0, 0), H.tilt)); if (u.pistol) L.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0))).premultiply(Q().setFromAxisAngle(V(1, 0, 0), H.tilt)); else L.g.rotation.set(0, .16, .12); w.add(R.g, L.g);
    this.flash = flashMesh(type); this.flash.position.copy(u.tip); w.add(this.flash); this.g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } }); const [, , , k, c] = H.kick; this.sz = new Spring(k, c); this.sr = new Spring(k * .8, c); this.sy2 = new Spring(k, c); this.sl = new Spring(120, 13); this.fl = this.ads = this.sx = this.sy = this.bobT = this.thr = this.run = this.t = 0; this.eq = 1; this.sinceShot = 9; this.air = 0; this.fall = 0;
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
