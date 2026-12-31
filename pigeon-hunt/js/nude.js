// Krivi golub: metak mu skine perje, a on u gaćama sa srcima poskoči, pokrije se i pobjegne s trga.
// Domaćin javi samo „krivi”; kamo tko trči, svatko računa isto iz mjesta i broja goluba. Za isječke se sprema snimka (nudeSnap).
import * as THREE from "three";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
import { clamp, lerp, wrap, SNITCH } from "./config.js";
import { floorAt, hitBox, wetAt } from "./sim.js";
import { nudeParts, SIZE } from "./pigeon.js";
import { lens } from "./xray.js";
import { OFF_N } from "./offend.js";

export const NUDE_N = 26; const ALL = NUDE_N + OFF_N; const UP = .42, GASP = .42, V = 6.4, HOPH = .85, OUT = .22; // skok, prepast, trk
let L = [];
export const nudeReset = () => { L = []; };
export const nudeDrop = i => { L = L.filter(q => q.n !== i); }; // taj se vraća po svoje: dalje ga vodi offend.js
// koliko je metara slobodno u tom smjeru
const free = (x, z, y, a) => { let l = 0; for (let i = 1; i <= 16; i++) { const X = x - Math.sin(a) * i * 1.5, Z = z - Math.cos(a) * i * 1.5, f = floorAt(X, Z, y + .5); if (hitBox(X, f + .1, Z) || wetAt(X, Z) || Math.abs(f - y) > .7) break; y = f; l = i * 1.5; } return l; };
// kako visoko je tlo na svakih pola metra od cinkaroša prema onome na koga pokazuje: smjer a, duljina l; stane pred zidom i vodom
const trail = (x, y, z, a, l) => { const C = [y]; for (let d = .5, f = y; d <= l; d += .5) { const X = x - Math.sin(a) * d, Z = z - Math.cos(a) * d, h = floorAt(X, Z, f + .6); if (Math.abs(h - f) > .7 || wetAt(X, Z) || hitBox(X, h + .5, Z)) break; f = h; C.push(h); } return C; };
export const SN = { me: null, all: 0, off: 0 }; // čije strelice vidim: svoje, a golub sve
// golub i s mjesta x, y (tlo), z; s: tko ga je pogodio; pt: [smjer, koliko je daleko] onoga koga cinka
export function strip(i, x, y, z, yaw, t, s, pt, id) {
  const r = k => { const v = Math.sin(i * 12.9898 + x * 7.13 + z * 3.71 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, a0 = s ? Math.atan2(-(x - s.x), -(z - s.z)) : r(1) * 6.283, by = s && r(2) < .34, base = by ? a0 + Math.PI + (r(3) < .5 ? .2 : -.2) : a0 + (r(3) - .5) * 2.8; // svaki treći projuri ravno pokraj strijelca
  let a = base, l = 0, top = -9; for (const d of [0, .45, -.45, .9, -.9, 1.5, -1.5, 2.3, -2.3, 3.1]) { const f = free(x, z, y, base + d), v = f - Math.abs(d) * 2.2; if (v > top) { top = v; a = base + d; l = f; } if (f >= 21) break; }
  if (L.length >= NUDE_N) L.shift(); const q = { n: i, x, y, z, w: yaw, a, l: Math.max(l, 2), t, c: r(4) < .62 ? 1 : 0, r: r(5) < .5 ? 1 : -1, f: y, sa: a0 + Math.PI, X: x, Y: y, Z: z }; if (pt) { const j = Math.abs(wrap(pt[0] - Math.PI / 2 - q.sa)) < Math.abs(wrap(pt[0] + Math.PI / 2 - q.sa)) ? 0 : 1; q.w1 = pt[0] + (j ? 1 : -1) * Math.PI / 2; q.pn = { a: pt[0], j, id, el: .1 + .5 * Math.abs(Math.cos(pt[0] - a0)), C: trail(x, y, z, pt[0], clamp(pt[1] - .9, SNITCH.len[0], SNITCH.len[1])) }; } L.push(q); return q; // pokazuje li od strijelca ili prema njemu, prst se digne uvis, da se vidi
}
const pose = (q, t) => {
  const e = t - q.t; if (e < 0) return null; if (e < UP) { const u = e / UP; return [q.n, q.x, q.y + 4 * HOPH * u * (1 - u), q.z, q.w + q.r * u * 6.283, .3 + u * .55, 0, 1, 1]; }
  const H = q.pn ? SNITCH.T : 0; if (H && e < UP + H) { const u = e - UP; return [q.n, q.x, q.y + Math.abs(Math.sin(u * 9)) * .05 * clamp(1.4 - u * 1.4, 0, 1), q.z, q.w + q.r * 6.283 + wrap(q.w1 - q.w) * clamp(u * 7, 0, 1), .85, 0, 0, 1, undefined, q.pn, u]; }
  if (!H && e < UP + GASP) { const u = (e - UP) / GASP; return [q.n, q.x + Math.sin(t * 60) * .012, q.y, q.z, q.w + wrap(q.sa - q.w) * clamp(u * 3, 0, 1), .85, 0, 0, 1]; }
  const g = e - UP - (H || GASP), d = Math.min(q.l, V * (g - .14 * (1 - Math.exp(-g / .14)))), k = q.l / V + .14, o = clamp((g - k) / OUT, 0, 1); if (o >= 1) return null; const x = q.x - Math.sin(q.a) * d, z = q.z - Math.cos(q.a) * d; q.f = lerp(q.f, floorAt(x, z, q.f + .7), .5);
  const s0 = H ? q.w1 : q.sa; return [q.n, x, q.f, z, s0 + wrap(q.a - s0) * clamp(g / .12, 0, 1) + Math.sin(t * 8 + q.n) * .1, .72, 1, q.c ? 0 : 1, 1 - o * o];
};
// za crtanje i za snimku isječka: [broj, x, y, z, yaw, uspravnost, trk, ruke gore, veličina]
export function nudeSnap(t) { const o = []; if (L.length) L = L.filter(q => t - q.t < (q.pn ? 7.2 : 6) && t >= q.t - .5); for (const q of L) { const p = pose(q, t); if (p) { q.X = p[1]; q.Y = p[2]; q.Z = p[3]; o.push(p); } else q.gone = 1; } return o; }
export const nudeMix = (A, B, k) => !B ? A : A.map(q => { const r = B.find(w => w[0] === q[0]); return !r || Math.hypot(r[1] - q[1], r[3] - q[3]) > 4 ? q : [q[0], lerp(q[1], r[1], k), lerp(q[2], r[2], k), lerp(q[3], r[3], k), q[4] + wrap(r[4] - q[4]) * k, lerp(q[5], r[5], k), q[6], q[7], lerp(q[8], r[8], k), q[9], q[10], q[11] !== undefined && r[11] !== undefined ? lerp(q[11], r[11], k) : q[11]]; });

// ---------------- crtanje ----------------
// strelica: tamni rub i svijetla sredina, vrh prema +x, okrenuta kameri
const chev = () => { const P = [], C = [], one = (w, h, d, z, k) => { for (const g of [-1, 1]) { const A = [d, 0, z], B = [d - h, g * w, z], D = [-h, g * w, z], E = [0, 0, z]; for (const q of g > 0 ? [A, B, D, A, D, E] : [A, D, B, A, E, D]) { P.push(...q); C.push(k, k, k); } } }; one(.62, .52, .56, 0, .05); one(.47, .4, .36, .02, 1); for (let i = 36; i < P.length; i += 3) P[i] += .09; const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); G.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); return G; }, CHN = 40;
// navijačka spužvasta ruka kojom cinkaroš pokazuje: kažiprst prema +x, palac gore, tamni rub i zelena manžeta
const foam = () => {
  const cut = b => { const H = Math.PI / 2, S = new THREE.Shape(); S.moveTo(.05, -.25); S.lineTo(.46, -.25); for (const y of [-.187, -.083, .021]) S.absarc(.46, y, .052, -H, H, false); S.lineTo(.96, .078); S.absarc(.96, .163, .085, -H, H, false); S.lineTo(.42, .248); S.quadraticCurveTo(.375, .26, .372, .31); S.lineTo(.372, .4); S.absarc(.297, .4, .075, 0, Math.PI, false); S.lineTo(.2, .26); S.quadraticCurveTo(.18, .25, .05, .25); S.lineTo(.05, -.25); const G = new THREE.ExtrudeGeometry(S, { depth: .1, bevelThickness: .035 + b, bevelSize: .025 + b, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -.05).toNonIndexed(); G.deleteAttribute("uv"); return G; };
  const tint = (G, h) => { const k = new THREE.Color(h), A = new Float32Array(G.attributes.position.count * 3); for (let i = 0; i < A.length; i += 3) A.set([k.r, k.g, k.b], i); G.setAttribute("color", new THREE.BufferAttribute(A, 3)); return G; }, flip = G => { for (const a of Object.values(G.attributes)) { const v = a.array; for (let i = 0; i < v.length; i += 9) for (let j = 0; j < 3; j++) { const w = v[i + 3 + j]; v[i + 3 + j] = v[i + 6 + j]; v[i + 6 + j] = w; } } return G; };
  const cu = new THREE.BoxGeometry(.13, .46, .2).translate(.02, 0, 0).toNonIndexed(); cu.deleteAttribute("uv"); return mergeGeometries([tint(cut(0), "#f7c42e"), flip(tint(cut(.03), "#0f2b23")), tint(cu, "#1f6b4a")]); };
const cA = new THREE.Color("#f7c42e"), cC = new THREE.Color("#fff3c4"), cT = new THREE.Color(), vH = new THREE.Vector3(), vR = new THREE.Vector3(), vU = new THREE.Vector3(), vF = new THREE.Vector3(), vP = new THREE.Vector3(), PT = [];
const cB = new THREE.Matrix4(), cM = new THREE.Matrix4(), cP = new THREE.Vector3(), cS = new THREE.Vector3(), cQ = new THREE.Quaternion(), cE = new THREE.Euler(0, 0, 0, "YXZ");
export class Nudes {
  constructor(scene) {
    const G = nudeParts(), skin = new THREE.MeshStandardMaterial({ color: "#f3b9a3", roughness: .55 }), bits = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide });
    this.p = [[G.body, skin, 1], [G.face, bits], [G.pants, G.pm], [G.bum, bits], [G.arm, bits], [G.armL, bits], [G.leg, bits], [G.leg, bits], [G.band, bits]].map(([g, m, s]) => { const o = new THREE.InstancedMesh(g, m, ALL); o.castShadow = !!s; o.receiveShadow = true; o.frustumCulled = false; o.count = 0; scene.add(o); return o; }); new Set([skin, bits]).forEach(lens);
    const add = (g, m, k) => { const o = new THREE.InstancedMesh(g, m, k); o.frustumCulled = false; o.count = 0; o.visible = false; scene.add(o); return o; }; this.f = add(foam(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, emissive: "#3b2c00", emissiveIntensity: .6 }), 8); this.f.castShadow = true; this.c = add(chev(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, toneMapped: false }), CHN); this.c.setColorAt(0, cA);
  }
  // strelice od cinkaroša: jednako velike na ekranu ma gdje bile, teku prema onome na koga pokazuje
  trail(q, x, z, u, cam) {
    const W = this.c, l = (q.C.length - 1) / 2, E = cam.matrixWorld.elements, T = Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1), d0 = 1.9; if (l < 2.4) return; vR.set(E[0], E[1], E[2]); vU.set(E[4], E[5], E[6]); vF.set(E[8], E[9], E[10]); let L = 0, m = 0;
    for (let i = 0; i <= 24; i++) { const d = lerp(d0, l, i / 24), k = Math.min(Math.floor(d * 2), q.C.length - 2), h = lerp(q.C[k], q.C[k + 1], d * 2 - k) + SNITCH.h; vP.set(x - Math.sin(q.a) * d - E[12], h - E[13], z - Math.cos(q.a) * d - E[14]); const w = -vP.dot(vF), o = PT[i] ??= {}; if (w < .6) break; o.x = vP.dot(vR) / w / T; o.y = vP.dot(vU) / w / T; o.w = w; o.X = vP.x + E[12]; o.Y = h; o.Z = vP.z + E[14]; if (i) L += Math.hypot(o.x - PT[i - 1].x, o.y - PT[i - 1].y); o.L = L; m = i; }
    if (m < 2 || L < .01) return; const g = .074, st = Math.min(g * 1.55, L * .8), o = clamp(u * 8, 0, 1) * clamp((SNITCH.T - u) * 6, 0, 1);
    for (let c = (u * 2.4 % 1) * st, i = 1; c <= L && this.nc < CHN; c += st) { while (i < m && PT[i].L < c) i++; const A = PT[i - 1], B = PT[i], k = clamp((c - A.L) / (B.L - A.L || 1), 0, 1), an = Math.atan2(B.y - A.y, B.x - A.x), w = lerp(A.w, B.w, k), s = g * T * w * o * clamp(c / st * 2.2 + .15, 0, 1) * clamp((L - c) / st * 2.2 + .35, 0, 1); if (s < .01) continue; const co = Math.cos(an) * s, si = Math.sin(an) * s;
      cM.set(vR.x * co + vU.x * si, vU.x * co - vR.x * si, vF.x * s, lerp(A.X, B.X, k), vR.y * co + vU.y * si, vU.y * co - vR.y * si, vF.y * s, lerp(A.Y, B.Y, k), vR.z * co + vU.z * si, vU.z * co - vR.z * si, vF.z * s, lerp(A.Z, B.Z, k), 0, 0, 0, 1); W.setMatrixAt(this.nc, cM); W.setColorAt(this.nc++, cT.copy(cA).lerp(cC, .5 + .5 * Math.sin(c / st * 1.6 - u * 14))); }
  }
  draw(A, t, cam) {
    const P = this.p, W = this.c, F = this.f; let n = 0, nb = 0, nf = 0; this.nc = 0; for (const [id, x, y, z, yaw, tilt, run, up, k, band, pn, pu] of A) { // up: 1 ruke u zraku, 2 maše njima u hodu, inače se njima pokriva
      if (n >= ALL || k < .02) continue; const w = t * (run < 1 ? 12 : 19) + id * 1.7, sn = Math.sin(w) * run, s = SIZE * 1.16 * k, bob = Math.abs(Math.cos(w)) * .09 * run;
      cB.compose(cP.set(x, y + (.5 + bob) * k, z), cQ.setFromEuler(cE.set(-tilt, yaw + Math.PI, sn * .13)), cS.setScalar(s)); const set = (i, m) => P[i].setMatrixAt(n, m); set(0, cB); set(1, cB); set(2, cB); set(3, cB);
      const fl = Math.sin(t * 31 + id) * .5; for (const j of [0, 1]) { const g = j ? -1 : 1, a = up > 1 ? -1.05 + sn * g * .45 : up ? .95 + fl * g : -1.95; if (pn && pn.j === j) { const po = clamp(pu * 7, 0, 1), jab = Math.sin(pu * 15) * .06; cM.makeRotationZ((pn.el * .8 + jab) * g).setPosition(.05 * g, .045, .02).premultiply(cB); set(4 + j, cM); if (nf < 8 && !SN.off) { vH.set(.165 * g, 0, 0).applyMatrix4(cM); const ce = Math.cos(pn.el) * jab, sw = Math.max(0, pn.el - .45) * 2.6 * Math.sin(pu * 9); F.setMatrixAt(nf++, cM.compose(cP.set(vH.x - Math.sin(pn.a) * ce, vH.y, vH.z - Math.cos(pn.a) * ce), cQ.setFromEuler(cE.set(0, pn.a + Math.PI / 2, pn.el + jab * .6 + sw)), cS.setScalar(Math.max(.01, po * (1 + .35 * Math.sin(po * Math.PI)) * k * clamp((SNITCH.T - pu) * 9, 0, 1) * (cam ? clamp(Math.hypot(vH.x - cam.matrixWorld.elements[12], vH.y - cam.matrixWorld.elements[13], vH.z - cam.matrixWorld.elements[14]) / 3.6, .3, 1) : 1))))); } continue; } set(4 + j, cM.makeRotationZ(a * g).setPosition(.07 * g, up ? .05 : .02, up ? .06 : j ? -.045 : .05).premultiply(cB)); }
      if (band) P[8].setMatrixAt(nb++, cB);
      for (const j of [0, 1]) set(6 + j, cM.makeRotationX(tilt + sn * (j ? -1.05 : 1.05)).setPosition(j ? -.036 : .036, -.055, -.105).premultiply(cB)); n++;
      if (pn && cam && (SN.all || pn.id === SN.me)) this.trail(pn, x, z, pu, cam);
    }
    P.forEach((o, i) => { const c = i === 8 ? nb : n; o.count = c; o.visible = c > 0; if (c) o.instanceMatrix.needsUpdate = true; }); const nc = this.nc; F.count = nf; F.visible = nf > 0; if (nf) F.instanceMatrix.needsUpdate = true; W.count = nc; W.visible = nc > 0; if (nc) { W.instanceMatrix.needsUpdate = true; W.instanceColor.needsUpdate = true; }
  }
}
