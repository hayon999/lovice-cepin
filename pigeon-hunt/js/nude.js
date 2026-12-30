// Krivi golub: metak mu skine perje, a on u gaćama sa srcima poskoči, pokrije se i pobjegne s trga.
// Domaćin javi samo „krivi”; kamo tko trči, svatko računa isto iz mjesta i broja goluba. Za isječke se sprema snimka (nudeSnap).
import * as THREE from "three";
import { clamp, lerp, wrap } from "./config.js";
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
// golub i s mjesta x, y (tlo), z; s: tko ga je pogodio
export function strip(i, x, y, z, yaw, t, s) {
  const r = k => { const v = Math.sin(i * 12.9898 + x * 7.13 + z * 3.71 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, a0 = s ? Math.atan2(-(x - s.x), -(z - s.z)) : r(1) * 6.283, by = s && r(2) < .34, base = by ? a0 + Math.PI + (r(3) < .5 ? .2 : -.2) : a0 + (r(3) - .5) * 2.8; // svaki treći projuri ravno pokraj strijelca
  let a = base, l = 0, top = -9; for (const d of [0, .45, -.45, .9, -.9, 1.5, -1.5, 2.3, -2.3, 3.1]) { const f = free(x, z, y, base + d), v = f - Math.abs(d) * 2.2; if (v > top) { top = v; a = base + d; l = f; } if (f >= 21) break; }
  if (L.length >= NUDE_N) L.shift(); const q = { n: i, x, y, z, w: yaw, a, l: Math.max(l, 2), t, c: r(4) < .62 ? 1 : 0, r: r(5) < .5 ? 1 : -1, f: y, sa: a0 + Math.PI, X: x, Y: y, Z: z }; L.push(q); return q;
}
const pose = (q, t) => {
  const e = t - q.t; if (e < 0) return null; if (e < UP) { const u = e / UP; return [q.n, q.x, q.y + 4 * HOPH * u * (1 - u), q.z, q.w + q.r * u * 6.283, .3 + u * .55, 0, 1, 1]; }
  if (e < UP + GASP) { const u = (e - UP) / GASP; return [q.n, q.x + Math.sin(t * 60) * .012, q.y, q.z, q.w + wrap(q.sa - q.w) * clamp(u * 3, 0, 1), .85, 0, 0, 1]; }
  const g = e - UP - GASP, d = Math.min(q.l, V * (g - .14 * (1 - Math.exp(-g / .14)))), k = q.l / V + .14, o = clamp((g - k) / OUT, 0, 1); if (o >= 1) return null; const x = q.x - Math.sin(q.a) * d, z = q.z - Math.cos(q.a) * d; q.f = lerp(q.f, floorAt(x, z, q.f + .7), .5);
  return [q.n, x, q.f, z, q.sa + wrap(q.a - q.sa) * clamp(g / .12, 0, 1) + Math.sin(t * 8 + q.n) * .1, .72, 1, q.c ? 0 : 1, 1 - o * o];
};
// za crtanje i za snimku isječka: [broj, x, y, z, yaw, uspravnost, trk, ruke gore, veličina]
export function nudeSnap(t) { const o = []; if (L.length) L = L.filter(q => t - q.t < 6 && t >= q.t - .5); for (const q of L) { const p = pose(q, t); if (p) { q.X = p[1]; q.Y = p[2]; q.Z = p[3]; o.push(p); } else q.gone = 1; } return o; }
export const nudeMix = (A, B, k) => !B ? A : A.map(q => { const r = B.find(w => w[0] === q[0]); return !r || Math.hypot(r[1] - q[1], r[3] - q[3]) > 4 ? q : [q[0], lerp(q[1], r[1], k), lerp(q[2], r[2], k), lerp(q[3], r[3], k), q[4] + wrap(r[4] - q[4]) * k, lerp(q[5], r[5], k), q[6], q[7], lerp(q[8], r[8], k)]; });

// ---------------- crtanje ----------------
const cB = new THREE.Matrix4(), cM = new THREE.Matrix4(), cP = new THREE.Vector3(), cS = new THREE.Vector3(), cQ = new THREE.Quaternion(), cE = new THREE.Euler(0, 0, 0, "YXZ");
export class Nudes {
  constructor(scene) {
    const G = nudeParts(), skin = new THREE.MeshStandardMaterial({ color: "#f3b9a3", roughness: .55 }), bits = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide });
    this.p = [[G.body, skin, 1], [G.face, bits], [G.pants, G.pm], [G.bum, bits], [G.arm, bits], [G.armL, bits], [G.leg, bits], [G.leg, bits], [G.band, bits]].map(([g, m, s]) => { const o = new THREE.InstancedMesh(g, m, ALL); o.castShadow = !!s; o.receiveShadow = true; o.frustumCulled = false; o.count = 0; scene.add(o); return o; }); new Set([skin, bits]).forEach(lens);
  }
  draw(A, t) {
    const P = this.p; let n = 0, nb = 0; for (const [id, x, y, z, yaw, tilt, run, up, k, band] of A) { // up: 1 ruke u zraku, 2 maše njima u hodu, inače se njima pokriva
      if (n >= ALL || k < .02) continue; const w = t * (run < 1 ? 12 : 19) + id * 1.7, sn = Math.sin(w) * run, s = SIZE * 1.16 * k, bob = Math.abs(Math.cos(w)) * .09 * run;
      cB.compose(cP.set(x, y + (.5 + bob) * k, z), cQ.setFromEuler(cE.set(-tilt, yaw + Math.PI, sn * .13)), cS.setScalar(s)); const set = (i, m) => P[i].setMatrixAt(n, m); set(0, cB); set(1, cB); set(2, cB); set(3, cB);
      const fl = Math.sin(t * 31 + id) * .5; for (const j of [0, 1]) { const g = j ? -1 : 1, a = up > 1 ? -1.05 + sn * g * .45 : up ? .95 + fl * g : -1.95; set(4 + j, cM.makeRotationZ(a * g).setPosition(.07 * g, up ? .05 : .02, up ? .06 : j ? -.045 : .05).premultiply(cB)); }
      if (band) P[8].setMatrixAt(nb++, cB);
      for (const j of [0, 1]) set(6 + j, cM.makeRotationX(tilt + sn * (j ? -1.05 : 1.05)).setPosition(j ? -.036 : .036, -.055, -.105).premultiply(cB)); n++;
    }
    P.forEach((o, i) => { const c = i === 8 ? nb : n; o.count = c; o.visible = c > 0; if (c) o.instanceMatrix.needsUpdate = true; });
  }
}
