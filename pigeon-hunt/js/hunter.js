// Lovci i Teta Ruža: modeli, hod i ruke na oružju (računa se uživo), oružje i pogled iz prvog lica.
import * as THREE from "three";
import { GLTFLoader } from "../vendor/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "../vendor/addons/utils/SkeletonUtils.js";
import { clamp, damp, lerp, wrap } from "./config.js";
import { fabric, dotTex } from "./textures.js";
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

// ---------------- oružje, cijev gleda prema +Z ----------------
const mt = {}; const mat = (k, o) => mt[k] ??= new THREE.MeshStandardMaterial(o);
const steel = () => mat("steel", { color: "#33363b", roughness: .34, metalness: .85 }), wood = () => mat("wood", { color: "#54331e", roughness: .48 }), black = () => mat("black", { color: "#1d1f22", roughness: .6 }), brass = () => mat("brass", { color: "#c79a45", roughness: .3, metalness: .9 });
function prof(pts, th, m, bev = .006) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ExtrudeGeometry(s, { depth: th - 2 * bev, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -(th - 2 * bev) / 2).rotateY(-Math.PI / 2); return new THREE.Mesh(g, m); } // x -> +Z
const cyl = (r0, r1, l, m, x, y, z, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, l, seg).rotateX(Math.PI / 2), m); o.position.set(x, y, z); return o; };
const bx = (w, h, l, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); return o; };
export function makeWeapon(type) {
  const g = new THREE.Group(), a = (...o) => g.add(...o);
  if (type === "strijelac") {
    a(prof([[-.36, -.1], [-.36, .025], [-.16, .02], [-.03, .035], [.3, .02], [.44, .012], [.44, -.022], [.12, -.045], [-.01, -.05], [-.05, -.12], [-.1, -.125], [-.1, -.06], [-.18, -.055]], .046, wood()), prof([[-.375, -.102], [-.375, .026], [-.36, .026], [-.36, -.102]], .044, black(), .003), cyl(.013, .0095, .62, steel(), 0, .035, .5), cyl(.017, .017, .22, steel(), 0, .035, .1), cyl(.0125, .0125, .05, black(), 0, .035, .82), bx(.022, .034, .1, steel(), 0, -.05, .1));
    const bolt = new THREE.Group(); bolt.add(cyl(.009, .009, .09, steel(), 0, 0, 0), (() => { const o = cyl(.005, .005, .05, steel(), .026, -.012, -.03); o.rotation.set(0, 1.2, 0); return o; })()); const k = new THREE.Mesh(new THREE.SphereGeometry(.0105, 12, 10), steel()); k.position.set(.05, -.022, -.036); bolt.add(k); bolt.position.set(.012, .037, -.02); a(bolt); g.userData.slide = bolt;
    a(cyl(.0165, .0165, .2, black(), 0, .092, .06), cyl(.0165, .026, .05, black(), 0, .092, .185), cyl(.026, .026, .035, black(), 0, .092, .225), cyl(.021, .0165, .045, black(), 0, .092, -.06), bx(.012, .045, .02, steel(), 0, .066, .0), bx(.012, .045, .02, steel(), 0, .066, .13)); const l = new THREE.Mesh(new THREE.CircleGeometry(.0245, 20), mat("lens", { color: "#33506a", roughness: .05, metalness: .8 })); l.position.set(0, .092, .243); a(l); const tk = new THREE.Mesh(new THREE.CylinderGeometry(.0085, .0085, .016, 12), black()); tk.position.set(0, .115, .06); a(tk);
    Object.assign(g.userData, { grip: V(0, -.075, -.055), fore: V(0, -.03, .27), tip: V(0, .035, .86), view: V(.15, -.175, -.44), ads: V(0, -.092, -.2) });
  } else if (type === "zamkar") {
    a(prof([[-.35, -.11], [-.35, .012], [-.14, .012], [-.02, .035], [.05, .035], [.05, -.03], [-.01, -.045], [-.05, -.11], [-.095, -.112], [-.09, -.05], [-.16, -.05]], .044, wood()), prof([[0, -.032], [0, .044], [.09, .044], [.09, -.036]], .05, steel(), .005), prof([[.09, -.035], [.09, .008], [.33, .008], [.33, -.02]], .05, wood(), .01)); for (const s of [-1, 1]) a(cyl(.0145, .0135, .58, steel(), s * .0142, .026, .37)); a(bx(.008, .008, .56, steel(), 0, .042, .37), new THREE.Mesh(new THREE.SphereGeometry(.0045, 8, 6), brass())); g.children.at(-1).position.set(0, .05, .64); a(prof([[-.365, -.112], [-.365, .013], [-.35, .013], [-.35, -.112]], .042, black(), .003)); const tr = new THREE.Mesh(new THREE.TorusGeometry(.024, .0035, 6, 18), steel()); tr.rotation.y = Math.PI / 2; tr.position.set(0, -.048, .02); a(tr);
    Object.assign(g.userData, { grip: V(0, -.06, -.05), fore: V(0, -.028, .21), tip: V(0, .026, .67), view: V(.15, -.165, -.42), ads: V(0, -.056, -.24) });
  } else {
    a(prof([[-.075, -.115], [-.085, -.01], [-.085, .012], [.11, .012], [.11, -.006], [.035, -.012], [.0, -.03], [-.02, -.118]], .03, black(), .005)); const s = prof([[-.09, .012], [-.09, .046], [.115, .046], [.12, .038], [.12, .012]], .029, steel(), .004); a(s); g.userData.slide = s; a(cyl(.0062, .0062, .012, black(), 0, .032, .124), bx(.004, .008, .008, brass(), 0, .052, .108), bx(.016, .008, .008, black(), 0, .052, -.08)); const tr = new THREE.Mesh(new THREE.TorusGeometry(.019, .003, 6, 16), black()); tr.rotation.y = Math.PI / 2; tr.position.set(0, -.016, .022); a(tr); a(bx(.018, .018, .05, mat("org", { color: "#d8722a", roughness: .5 }), 0, -.002, .08));
    Object.assign(g.userData, { grip: V(0, -.06, -.045), fore: V(-.012, -.075, -.04), tip: V(0, .032, .135), view: V(.11, -.12, -.42), ads: V(0, -.057, -.36), pistol: true });
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } }); return g;
}
const q1 = Q(), q2 = Q(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), UP = V(0, 1, 0);
export class Person {
  constructor(kind) {
    this.kind = kind; this.group = new THREE.Group(); const m = SkeletonUtils.clone(src[kind]); this.group.add(m); this.B = {}; this.R = {}; this.mq = {}; this.mp = {};
    m.updateMatrixWorld(true); for (const b of ORDER) { const o = m.getObjectByName(b); this.B[b] = o; this.R[b] = o.getWorldPosition(V()); this.mq[b] = Q(); this.mp[b] = V(); }
    this.legL = this.R.upleg_L.distanceTo(this.R.loleg_L) + this.R.loleg_L.distanceTo(this.R.foot_L); this.ph = Math.random() * 6; this.mv = 0; this.lx = 0; this.lz = 1; this.air = 0; this.kick = 0; this.wq = Q(); this.fl = 0; this.ft = 0;
    if (kind !== "ruza") { this.weapon = makeWeapon(kind); m.add(this.weapon); } else { const b = this.bag = new THREE.Group(), r = mat("torba", { color: "#a8323c", roughness: .45 }); b.add(bx(.3, .22, .1, r, 0, -.3, 0), bx(.31, .05, .11, mat("kopca", { color: "#e0b34a", roughness: .3, metalness: .8 }), 0, -.2, 0)); const h = new THREE.Mesh(new THREE.TorusGeometry(.1, .012, 8, 20, Math.PI), r); h.position.y = -.19; b.add(h); b.traverse(o => o.castShadow = true); this.B.hand_L.add(b); } this.model = m; this.meshes = []; m.traverse(o => o.isMesh && this.meshes.push(o));
  }
  set(b, parent, q) { const p = this.B[b].parent.name; if (parent) { this.mp[b].copy(this.R[b]).sub(this.R[parent]).applyQuaternion(this.mq[parent]).add(this.mp[parent]); this.mq[b].copy(q); this.B[b].quaternion.copy(q1.copy(this.mq[parent]).invert()).multiply(q); } }
  limb(a, b, c, par, target, pole, endQ) {
    const pa = this.mp[a].copy(this.R[a]).sub(this.R[par]).applyQuaternion(this.mq[par]).add(this.mp[par]), l1 = this.R[a].distanceTo(this.R[b]), l2 = this.R[b].distanceTo(this.R[c]);
    v1.copy(target).sub(pa); const d = clamp(v1.length(), .05, (l1 + l2) * .995); v1.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    v2.copy(pole).addScaledVector(v1, -pole.dot(v1)).normalize(); const mid = v3.copy(pa).addScaledVector(v1, x).addScaledVector(v2, h), end = v4.copy(pa).addScaledVector(v1, d);
    const A = Q().setFromUnitVectors(this.R[b].clone().sub(this.R[a]).normalize(), mid.clone().sub(pa).normalize()), Bq = Q().setFromUnitVectors(this.R[c].clone().sub(this.R[b]).normalize(), end.clone().sub(mid).normalize());
    this.set(a, par, A); this.set(b, a, Bq); this.set(c, b, endQ ? endQ(Bq) : Bq);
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
    const sp = Math.hypot(s.vx || 0, s.vz || 0), k = damp(10, dt); this.mv = lerp(this.mv, clamp(sp / 5, 0, 1.5), k); if (sp > .3) { this.lx = lerp(this.lx, s.vx / sp, k); this.lz = lerp(this.lz, s.vz / sp, k); } this.air = lerp(this.air, s.air ? 1 : 0, damp(12, dt)); this.kick = Math.max(0, this.kick - dt * 5); this.ph += dt * (2.4 + sp * 1.05) * (sp > .3 ? 1 : 0);
    const run = this.mv, ph = this.ph, dn = s.dance || 0, R = this.R, beat = t * 7, pt = (s.pitch || 0);
    const bob = -.018 - Math.abs(Math.sin(ph)) * .035 * run - (sp < .3 ? Math.sin(t * 1.9) * .004 : 0) - this.air * .05 - (dn ? Math.abs(Math.sin(beat)) * .11 : 0) - (s.sad ? .03 : 0);
    this.mp.hips.copy(R.hips); this.mp.hips.y += bob - run * .03; this.mp.hips.x += dn * Math.sin(beat * .5) * .12; this.B.hips.position.copy(this.mp.hips);
    const lean = clamp(this.lz, -1, 1) * run * .09; const e = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, "YXZ"));
    this.mq.hips.copy(e(lean, Math.sin(ph) * .08 * run + dn * Math.sin(beat * .5) * .4, dn * Math.sin(beat) * .1)); this.B.hips.quaternion.copy(this.mq.hips);
    const armed = this.weapon && !dn && !s.sad, tw = armed ? -.5 : 0, slump = s.sad ? .3 : 0;
    this.set("spine", "hips", e(lean * 1.3 - pt * .22 + slump, tw * .35 - Math.sin(ph) * .05 * run, dn * Math.sin(beat + 1) * .12)); this.set("chest", "spine", e(lean * 1.5 - pt * .42 + slump * 1.6, tw * .8, dn * Math.sin(beat + 1.6) * .16)); this.set("neck", "chest", e(lean * .8 - pt * .6 + slump * 1.7, tw * .35, 0)); this.set("head", "neck", e(-pt * .85 + (s.sad ? .75 + Math.sin(t * 2) * .03 : 0) + dn * Math.sin(beat * 2) * .12, (s.sad ? Math.sin(t * 1.4) * .2 : 0) + (this.kind === "ruza" ? Math.sin(t * .7) * .3 : 0), armed ? .07 : 0));
    // noge
    for (const [S, sg] of [["L", 0], ["R", Math.PI]]) {
      const c = Math.cos(ph + sg), sn = Math.sin(ph + sg), str = .34 * run * (this.legL / .85), lift = Math.max(0, -sn) * .19 * run, f = R["foot_" + S]; const T = V(f.x * (1 + dn * .5) + this.lx * c * str, f.y + lift + this.air * (sg ? .22 : .1) + (dn ? Math.max(0, Math.sin(beat + sg)) * .16 : 0), f.z + this.lz * c * str + this.air * (sg ? .12 : -.18) + this.mp.hips.z * 0);
      const pitch = run * (sn < 0 ? .55 * -sn * Math.sign(this.lz + .01) : -.12 * c) + this.air * .4; this.limb("upleg_" + S, "loleg_" + S, "foot_" + S, "hips", T, V(f.x * .8, 0, 1), () => e(pitch, f.x > 0 ? .06 : -.06, 0));
    }
    this.set("clav_L", "chest", e(this.mq.chest ? 0 : 0, 0, 0).premultiply(this.mq.chest)); this.set("clav_R", "chest", Q().copy(this.mq.chest));
    if (armed) {
      const w = this.weapon, u = w.userData, pist = u.pistol, sh = this.mp.uparm_R.copy(R.uparm_R).sub(R.chest).applyQuaternion(this.mq.chest).add(this.mp.chest), rl = s.reload ? Math.sin(s.reload * Math.PI) : 0, low = s.aim ? 0 : .3 + run * .12;
      this.wq.setFromEuler(new THREE.Euler(-pt + low + rl * .35 - this.kick * .12, -.02 + (s.aim ? 0 : .25), rl * .5, "YXZ")); const p = pist ? V(-.02, -.06 - low * .35, .43) : V(.045, .0 - low * .22, .16); w.position.copy(sh).add(V(p.x + .03, p.y, 0)).add(V(0, 0, p.z - this.kick * .05).applyQuaternion(pist ? this.wq : Q())); if (!pist) w.position.y += .02; w.quaternion.copy(this.wq);
      const gp = l => l.clone().applyQuaternion(this.wq).add(w.position), gr = gp(u.grip), fo = gp(u.fore); if (rl) fo.lerp(this.mp.hips.clone().add(V(.18, .12, .16)), rl);
      const hand = d => q => Q().setFromAxisAngle(V(0, 0, 1), d).premultiply(q); this.limb("uparm_R", "loarm_R", "hand_R", "clav_R", gr.add(V(-.03, -.01, -.06)), V(-.75, -1, -.25), hand(.2)); this.limb("uparm_L", "loarm_L", "hand_L", "clav_L", fo.add(V(.035, -.045, -.05)), V(.7, -1, 0), hand(-.3)); w.visible = true;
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
function hand(type, left) {
  const g = new THREE.Group(), gl = new THREE.MeshStandardMaterial({ color: GLOVE[type], roughness: .75 }), skin = new THREE.MeshStandardMaterial({ color: "#d39c7e", roughness: .55 }), sl = new THREE.MeshStandardMaterial({ color: SLEEVE[type], roughness: .95, normalMap: fabric() }); sl.normalMap.repeat.set(12, 12); const s = left ? 1 : -1, add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); };
  add(new THREE.SphereGeometry(.036, 18, 14).scale(.72, .95, 1.15), gl, s * .026, -.004, -.005); for (let i = 0; i < 4; i++) { const z = .03 - i * .0185, r = .0092 - (i === 3 ? .0012 : 0); add(new THREE.CapsuleGeometry(r, .024, 5, 10), gl, s * .017, -.03, z, 0, 0, s * .7); add(new THREE.CapsuleGeometry(r * .95, .02, 5, 10), i < 3 ? skin : skin, -s * .008, -.033, z, 0, 0, s * 1.75); add(new THREE.CapsuleGeometry(r * .88, .013, 5, 10), skin, -s * .023, -.017, z, 0, 0, s * 2.7); } add(new THREE.CapsuleGeometry(.0105, .032, 5, 10), gl, s * .018, .026, .018, 1.25, 0, s * .25);
  add(new THREE.CylinderGeometry(.03, .027, .035, 18), gl, s * .036, -.016, -.05, 1.35, 0, 0); const arm = new THREE.CylinderGeometry(.052, .036, .36, 20, 6, true), P = arm.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = 1 + Math.sin(y * 60) * .045; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } arm.computeVertexNormals(); const ax = new THREE.Group(); const a = new THREE.Mesh(arm, sl); a.position.y = -.2; ax.add(a); ax.position.set(s * .036, -.02, -.055); ax.rotation.set(left ? 1.15 : 1.05, 0, left ? -.42 : .28); g.add(ax); return g;
}
export class ViewModel {
  constructor(type) { this.g = new THREE.Group(); this.type = type; const w = this.w = makeWeapon(type), u = w.userData; w.rotation.y = Math.PI; const h = new THREE.Group(); h.add(w); this.h = h; this.g.add(h); const R = hand(type, false), L = hand(type, true); R.position.copy(u.grip).add(V(0, .005, .0)); L.position.copy(u.fore).add(V(0, -.002, 0)); if (u.pistol) { L.position.add(V(.006, -.004, -.004)); L.scale.setScalar(.98); } w.add(R, L); this.L = L; this.l0 = L.position.clone(); this.flash = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), new THREE.MeshBasicMaterial({ map: dotTex(), color: "#ffd48a", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.flash.rotation.y = Math.PI; this.flash.position.copy(u.tip); w.add(this.flash); this.g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } }); this.k = 0; this.ads = 0; this.sx = this.sy = 0; this.fl = 0; this.bobT = 0; this.land = 0; this.thr = 0; }
  shoot() { this.k = 1; this.fl = 1; this.flash.rotation.z = Math.random() * 6; }
  update(dt, { aim, speed, ground, dx, dy, reload, vy }) {
    const u = this.w.userData; this.ads = lerp(this.ads, aim && !reload ? 1 : 0, damp(13, dt)); this.k = Math.max(0, this.k - dt * (this.type === "tehnicar" ? 9 : 4.5)); this.fl = Math.max(0, this.fl - dt * 16); this.thr = Math.max(0, this.thr - dt * 2.4); this.flash.visible = this.fl > .1; this.flash.scale.setScalar(.6 + this.fl);
    this.sx = lerp(this.sx, clamp(-dx * .0022, -.05, .05), damp(9, dt)); this.sy = lerp(this.sy, clamp(dy * .0022, -.04, .04), damp(9, dt)); this.bobT += dt * (speed > .5 && ground ? 3.2 + speed * .85 : 0); const b = clamp(speed / 7, 0, 1) * (1 - this.ads * .85) * (ground ? 1 : .2), a = this.ads, h = this.h, rl = reload ? Math.sin(clamp(reload, 0, 1) * Math.PI) : 0, run = clamp((speed - 6) / 2, 0, 1) * (1 - a), kk = this.k * this.k, th = Math.sin(this.thr * Math.PI);
    h.position.set(lerp(u.view.x, u.ads.x, a) + this.sx + Math.cos(this.bobT) * .009 * b, lerp(u.view.y, u.ads.y, a) + this.sy - Math.abs(Math.sin(this.bobT)) * .012 * b - rl * .07 - run * .04 - clamp(vy * .004, -.03, .03) - th * .16, lerp(u.view.z, u.ads.z, a) + kk * .07); h.rotation.set(kk * .1 - rl * .5 - run * .22 - this.sy * 1.4 - th * .5, this.sx * 1.6 + (1 - a) * .035 + rl * .35 + run * .45, -this.sx * 1.5 + rl * .35);
    if (u.slide) u.slide; if (this.w.userData.slide) this.w.userData.slide.position.z = (this.type === "strijelac" ? -.02 : 0) - (this.type === "strijelac" ? Math.sin(clamp((1 - this.k) * 1.4, 0, 1) * Math.PI) * .07 * (this.k > 0 ? 1 : 0) : this.k * .035); this.L.position.copy(this.l0); if (rl && !u.pistol) this.L.position.add(v1.set(.04 * rl, -.16 * rl, -.12 * rl)); if (rl && u.pistol) this.L.position.add(v1.set(.03, -.14 * rl, 0));
  }
}
