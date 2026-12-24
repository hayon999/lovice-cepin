// Mapa: visoki centar, stari grad, veliki trg, park, rijeka i livada.
// Raspored je isti kod svih igrača jer dolazi iz istog sjemena.
import * as THREE from "three";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
import { HALF, rng, clamp } from "./config.js";
import * as T from "./textures.js";

export const boxes = [];      // sudari: {x0,y0,z0,x1,y1,z1}
export const crowns = [];     // krošnje: {x,y,z,r}
export const vents = [];      // zračni otvori koji lovce izbace na krov
export const letterSpots = [];// {x,y,z,name}
export const ruzaSpots = [];
export const hunterSpawns = [];
export const QUARTERS = [];    // {name, x, z, r, letters: [indeksi], ruza: [indeksi]}; runda se igra u jednoj četvrti
export const lampPos = [];
export const RIVER = { x0: 84, x1: 114, bed: -2.6, water: -1.35 };
const G = 8, grid = new Map();
const key = (i, j) => i * 1000 + j;
function box(x0, y0, z0, x1, y1, z1, tag) {
  const b = { x0, y0, z0, x1, y1, z1, tag }; boxes.push(b);
  for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let j = Math.floor(z0 / G); j <= Math.floor(z1 / G); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b); }
  return b;
}
export function near(x, z, r, fn) {
  const seen = new Set();
  for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) { const l = grid.get(key(i, j)); if (l) for (const b of l) if (!seen.has(b)) { seen.add(b); fn(b); } }
}
export function groundY(x, z) { return x > RIVER.x0 && x < RIVER.x1 && Math.abs(z) < HALF + 200 ? RIVER.bed : 0; }
// udaljenost do prve prepreke na zraci (ili max)
export function ray(ox, oy, oz, dx, dy, dz, max) {
  let best = max; const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
  for (const b of boxes) {
    let a = (b.x0 - ox) * ix, c = (b.x1 - ox) * ix, lo = Math.min(a, c), hi = Math.max(a, c);
    a = (b.y0 - oy) * iy; c = (b.y1 - oy) * iy; lo = Math.max(lo, Math.min(a, c)); hi = Math.min(hi, Math.max(a, c)); if (hi < lo || lo > best || hi < 0) continue;
    a = (b.z0 - oz) * iz; c = (b.z1 - oz) * iz; lo = Math.max(lo, Math.min(a, c)); hi = Math.min(hi, Math.max(a, c));
    if (hi >= Math.max(lo, 0) && lo < best) best = Math.max(lo, 0);
  }
  if (dy < 0) { const t = -oy / dy; if (t > 0 && t < best && groundY(ox + dx * t, oz + dz * t) === 0) best = t; const w = (RIVER.water - oy) / dy; if (w > 0 && w < best) best = w; }
  return best;
}
export function inCrown(x, y, z, pad = 0) { for (const c of crowns) { const dx = x - c.x, dy = y - c.y, dz = z - c.z, r = c.r + pad; if (dx * dx + dy * dy + dz * dz < r * r) return c; } return null; }
export function crownBetween(a, b) { // ukupna debljina krošnji na crti
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz) || 1; let sum = 0;
  for (const c of crowns) { const t = clamp(((c.x - a.x) * dx + (c.y - a.y) * dy + (c.z - a.z) * dz) / (L * L), 0, 1), px = a.x + dx * t - c.x, py = a.y + dy * t - c.y, pz = a.z + dz * t - c.z, d2 = px * px + py * py + pz * pz, r2 = c.r * c.r; if (d2 < r2) sum += 2 * Math.sqrt(r2 - d2); }
  return sum;
}
export function sees(a, b) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz); if (L < .5) return true; return ray(a.x, a.y, a.z, dx / L, dy / L, dz / L, L) >= L - .6 && crownBetween(a, b) < 2.2; }

// ---------------- gradnja geometrije ----------------
class Mesher {
  constructor() { this.m = {}; }
  get(k) { return this.m[k] || (this.m[k] = { p: [], n: [], u: [], c: [] }); }
  quad(k, a, b, c, d, uv, col) { // a,b,c,d suprotno od kazaljke
    const g = this.get(k), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const i of [0, 1, 2, 0, 2, 3]) { const q = [a, b, c, d][i]; g.p.push(q[0], q[1], q[2]); g.n.push(nx, ny, nz); g.u.push(uv[i][0], uv[i][1]); g.c.push(col.r, col.g, col.b); }
  }
  tri(k, a, b, c, uv, col) { this.quad(k, a, b, c, c, [...uv, uv[2]], col); const g = this.get(k); for (const q of ["p", "n", "c"]) g[q].length -= 9; g.u.length -= 6; }
  box(k, x0, y0, z0, x1, y1, z1, col, s = 1, { top = true, bottom = false, sides = true, topKey = k, topCol = col, topS = s, fit = 0 } = {}) {
    const f = L => fit ? Math.max(1, Math.round(L / fit)) * fit * s : L * s, w = f(x1 - x0), d = f(z1 - z0), h0 = fit ? 0 : y0 * s, h1 = fit ? (y1 - y0) * s : y1 * s;
    const uv = L => [[0, h0], [L, h0], [L, h1], [0, h1]];
    if (sides) {
      this.quad(k, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], uv(w), col); this.quad(k, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], uv(w), col);
      this.quad(k, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], uv(d), col); this.quad(k, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], uv(d), col);
    }
    const t = [[x0 * topS, -z1 * topS], [x1 * topS, -z1 * topS], [x1 * topS, -z0 * topS], [x0 * topS, -z0 * topS]];
    if (top) this.quad(topKey, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], t, topCol);
    if (bottom) this.quad(topKey, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], t, topCol);
  }
  geo(k, geometry, col, mtx) { // gotova three geometrija
    const g0 = geometry.index ? geometry.toNonIndexed() : geometry.clone(); if (mtx) g0.applyMatrix4(mtx);
    const g = this.get(k), P = g0.attributes.position.array, N = g0.attributes.normal.array, U = g0.attributes.uv?.array;
    for (let i = 0; i < P.length / 3; i++) { g.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); g.n.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); g.u.push(U ? U[i * 2] : 0, U ? U[i * 2 + 1] : 0); g.c.push(col.r, col.g, col.b); }
  }
  cyl(k, x, y0, z, r0, r1, h, col, seg = 10) { this.geo(k, new THREE.CylinderGeometry(r1, r0, h, seg), col, new THREE.Matrix4().makeTranslation(x, y0 + h / 2, z)); }
  build(mats, parent) {
    for (const k in this.m) {
      const g = this.m[k], b = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
      b.setAttribute("position", f(g.p, 3)); b.setAttribute("normal", f(g.n, 3)); b.setAttribute("uv", f(g.u, 2)); b.setAttribute("color", f(g.c, 3));
      const me = new THREE.Mesh(b, mats[k]); if (!mats[k]) throw new Error("Nema materijala " + k); me.castShadow = !["cesta", "plocnik", "kocka", "trava"].includes(k); me.receiveShadow = true; me.name = k; parent.add(me);
    }
  }
}
const C = h => new THREE.Color(h), WHITE = C("#fff");

export const W = { group: null, mats: {}, emissive: [], blades: null, water: null, fountain: null, flags: [], wind: { value: 0 }, time: { value: 0 }, grass: null };

export function buildWorld({ grass = 9000 } = {}) {
  const r = rng(20261224), M = new Mesher(), root = new THREE.Group(); W.group = root;
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, ...o });
  const mats = W.mats = {};
  const styles = ["zbuka", "cigla", "beton", "staklo"];
  styles.forEach((s, i) => { const f = T.facade(s, 40 + i); mats[s] = std({ map: f.map, roughnessMap: f.roughnessMap, metalnessMap: f.roughnessMap, metalness: 1, normalMap: f.normalMap, emissiveMap: f.emissiveMap, emissive: C("#ffb866"), emissiveIntensity: 0 }); W.emissive.push(mats[s]); });
  const sf = T.shopfront(8); mats.izlog = std({ map: sf.map, roughnessMap: sf.roughnessMap, metalnessMap: sf.roughnessMap, metalness: 1, emissiveMap: sf.emissiveMap, emissive: C("#ffc980"), emissiveIntensity: .07 }); W.emissive.push(mats.izlog);
  const rt = T.roofTiles(); mats.crijep = std({ ...rt, roughness: .85 });
  const as = T.paving("asfalt"), pl = T.paving("ploce"), ko = T.paving("kocka"), tr = T.paving("trava");
  mats.cesta = std({ ...as, roughness: .92 }); mats.plocnik = std({ ...pl, roughness: .85 }); mats.kocka = std({ ...ko, roughness: .8 }); mats.trava = std({ ...tr, roughness: 1 });
  mats.krov = std({ ...as, roughness: .95 }); mats.glatko = std({ roughness: .75 }); mats.metal = std({ roughness: .38, metalness: .75 }); mats.drvo = std({ map: T.wood(), roughness: .8 });
  mats.lim = std({ roughness: .3, metalness: .35 }); mats.staklence = std({ roughness: .06, metalness: .6, color: C("#1b2329") });
  mats.tkanina = std({ roughness: .95, side: THREE.DoubleSide }); mats.zuto = std({ roughness: .5, emissive: C("#ffc36b"), emissiveIntensity: .3 }); W.emissive.push(mats.zuto);

  // ---- tlo ----
  const H = HALF, R = RIVER;
  const flat = (k, x0, z0, x1, z1, y, s, col = WHITE) => M.quad(k, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [[x0 * s, -z1 * s], [x1 * s, -z1 * s], [x1 * s, -z0 * s], [x0 * s, -z0 * s]], col);
  flat("cesta", -H - 30, -H - 30, R.x0, H + 30, 0, .16); flat("trava", R.x1, -H - 260, H + 300, H + 260, 0, .16);
  flat("trava", -H - 300, -H - 260, -H - 30, H + 260, 0, .16); flat("trava", -H - 30, -H - 260, R.x0, -H - 30, 0, .16); flat("trava", -H - 30, H + 30, R.x0, H + 260, 0, .16);
  M.quad("kocka", [R.x0, R.bed, H + 260], [R.x1, R.bed, H + 260], [R.x1, R.bed, -H - 260], [R.x0, R.bed, -H - 260], [[0, 0], [8, 0], [8, 80], [0, 80]], C("#5a5a48"));
  // obala s kamenim zidom
  M.quad("kocka", [R.x0, R.bed, -H - 260], [R.x0, R.bed, H + 260], [R.x0, 0, H + 260], [R.x0, 0, -H - 260], [[0, 0], [150, 0], [150, .8], [0, .8]], C("#b9ad97")); M.quad("kocka", [R.x1, R.bed, H + 260], [R.x1, R.bed, -H - 260], [R.x1, 0, -H - 260], [R.x1, 0, H + 260], [[0, 0], [150, 0], [150, .8], [0, .8]], C("#b9ad97"));

  // ---- pomoćne funkcije za kuće ----
  const SM = {}, signMat = (n, b) => SM[n] ??= new THREE.MeshStandardMaterial({ map: T.sign(n, b, "#f3e6c8", 512, 88), roughness: .6 });
  const pal = ["#f3dcb4", "#e8c3a0", "#d9e0d2", "#f0e9da", "#e3b79a", "#cfdbe0", "#f2d28f", "#e9d2cf"].map(C), awn = ["#c8452f", "#2f7f6d", "#d99a2b", "#355f93", "#8c3f63"].map(C);
  const roofJunk = (x0, z0, x1, z1, y, rich) => {
    const w = x1 - x0, d = z1 - z0, spot = (a, b) => [x0 + w * a, z0 + d * b];
    { const [x, z] = spot(.25, .3), hw = 2.1, hd = 1.7; M.box("glatko", x - hw, y, z - hd, x + hw, y + 2.8, z + hd, C("#d8d0c2")); M.box("krov", x - hw - .2, y + 2.8, z - hd - .2, x + hw + .2, y + 3, z + hd + .2, C("#8b8780"), .2); M.box("drvo", x - .5, y, z + hd, x + .5, y + 2.1, z + hd + .08, C("#7a5a44"), .4); box(x - hw, y, z - hd, x + hw, y + 3, z + hd, "krov"); }
    for (let i = 0; i < 2 + r() * 3; i++) { const [x, z] = spot(.5 + r() * .4, .15 + r() * .7), s = .7 + r() * .4; M.box("metal", x - s, y + .15, z - s * .7, x + s, y + 1.2, z + s * .7, C("#c9ccd0")); M.cyl("metal", x, y + 1.2, z, s * .5, s * .5, .1, C("#50555a"), 12); box(x - s, y, z - s * .7, x + s, y + 1.3, z + s * .7, "krov"); }
    if (rich) { // vodeni spremnik
      const [x, z] = spot(.75, .28); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) M.box("drvo", x + a * 1.1 - .1, y, z + b * 1.1 - .1, x + a * 1.1 + .1, y + 2.2, z + b * 1.1 + .1, C("#6a4a32"), .4);
      M.cyl("drvo", x, y + 2.2, z, 1.7, 1.65, 2.7, C("#a87f58"), 16); M.geo("glatko", new THREE.ConeGeometry(1.95, 1.2, 16), C("#6b4d3a"), new THREE.Matrix4().makeTranslation(x, y + 5.5, z)); for (const q of [2.6, 3.6, 4.5]) M.cyl("metal", x, y + q, z, 1.73, 1.72, .09, C("#444"), 16); box(x - 1.6, y + 2.2, z - 1.6, x + 1.6, y + 5.2, z + 1.6, "krov");
    }
    { const [x, z] = spot(.12 + r() * .1, .85); M.cyl("metal", x, y, z, .05, .03, 4.6, C("#8a8d90"), 5); for (let q = 0; q < 4; q++) M.box("metal", x - .7 + q * .1, y + 2.8 + q * .45, z - .02, x + .7 - q * .1, y + 2.84 + q * .45, z + .02, C("#8a8d90")); }
    if (r() < .5) { const [x, z] = spot(.45, .8); for (let q = 0; q < 3; q++) { M.box("drvo", x + q * 1.5, y, z, x + 1.2 + q * 1.5, y + .55, z + .8, C("#8d6748"), .5); M.geo("glatko", new THREE.IcosahedronGeometry(.55, 1), C(["#5f8a3a", "#77a045", "#4d7a38"][q]), new THREE.Matrix4().makeTranslation(x + .6 + q * 1.5, y + .85, z + .4)); } }
  };
  const tower = (x0, z0, x1, z1, floors, style, col, o = {}) => {
    const g = 4, y1 = g + floors * 3.2, trim = C("#efe7d8").lerp(col, .3);
    M.box("izlog", x0, 0, z0, x1, g, z1, C("#fff").lerp(col, .35), 1 / 6.4, { fit: 6.4, top: false }); // v: 4 m = 1
    { const gg = M.get("izlog"); for (let i = gg.u.length - 48; i < gg.u.length; i += 2) if (gg.u[i + 1] > .1) gg.u[i + 1] = .995; }
    M.box(style, x0, g, z0, x1, y1, z1, col, 1 / 6.4, { fit: style === "staklo" ? 1.6 : 3.2, top: true, topKey: "krov", topCol: C("#a7a198"), topS: .2 });
    const band = (y, h, o2) => M.box("glatko", x0 - o2, y, z0 - o2, x1 + o2, y + h, z1 + o2, trim, 1, { bottom: true });
    band(g - .15, .4, .22); if (style === "zbuka" || style === "cigla") for (let f = 3; f < floors; f += 3) band(g + f * 3.2 - .1, .22, .14);
    // vijenac i ograda krova
    const p = .32, ph = 1; band(y1 - .5, .45, .4);
    for (const [a, b, c, d] of [[x0, z0, x1, z0 + p], [x0, z1 - p, x1, z1], [x0, z0, x0 + p, z1], [x1 - p, z0, x1, z1]]) { M.box("glatko", a, y1, b, c, y1 + ph, d, trim); box(a, y1, b, c, y1 + ph, d, "krov"); }
    box(x0, 0, z0, x1, y1, z1, "zgrada"); roofJunk(x0 + .5, z0 + .5, x1 - .5, z1 - .5, y1, floors > 8);
    { const N = [["BAKERY", "#7d2f22"], ["COFFEE", "#2c4a41"], ["FLOWERS", "#5d3d63"], ["HARDWARE", "#3a4650"], ["FISH MARKET", "#23506b"], ["BOOKS", "#6b4a26"], ["CAKE SHOP", "#9a5a3a"], ["BARBER", "#2f3437"]]; for (const s of [0, 1]) { const [n, b] = N[r() * N.length | 0], m = signMat(n, b), me = new THREE.Mesh(new THREE.BoxGeometry(3.6, .62, .1), m); me.position.set(x0 + 3.2 + 6.4 * (r() * Math.floor((x1 - x0) / 6.4) | 0), 3.75, s ? z1 + .32 : z0 - .32); me.rotation.y = s ? 0 : Math.PI; root.add(me); const m2 = new THREE.Mesh(new THREE.BoxGeometry(3.6, .62, .1), signMat(...N[r() * N.length | 0])); m2.position.set(s ? x1 + .32 : x0 - .32, 3.75, (z0 + z1) / 2 + (r() - .5) * 12); m2.rotation.y = s ? Math.PI / 2 : -Math.PI / 2; root.add(m2); } }
    // tende i balkoni
    const wx = x1 - x0, wz = z1 - z0;
    for (let x = x0 + 1; x < x1 - 4; x += 6.4) if (r() < .55) for (const s of [0, 1]) { const z = s ? z1 : z0, q = s ? 1 : -1, cc = awn[r() * awn.length | 0]; for (let k = 0; k < 8; k++) { const a = x + k * .5, b = a + .5, cl = k & 1 ? C("#f6efe0") : cc; const A = [a, 3.5, z], B = [b, 3.5, z], D = [b, 2.75, z + q * 1.5], E = [a, 2.75, z + q * 1.5]; s ? M.quad("tkanina", E, D, B, A, [[0, 0], [1, 0], [1, 1], [0, 1]], cl) : M.quad("tkanina", D, E, A, B, [[0, 0], [1, 0], [1, 1], [0, 1]], cl); } }
    if (style !== "staklo" && o.balcony !== false) for (let f = 1; f < floors; f += 1 + (r() * 2 | 0)) for (let i = 0; i < Math.floor(wz / 3.2); i++) if (r() < .3) for (const s of [0, 1]) {
      const y = g + f * 3.2 - .05, z = z0 + (i + .5) * wz / Math.floor(wz / 3.2), x = s ? x1 : x0, q = s ? 1 : -1, a = Math.min(x, x + q * 1.15), b = Math.max(x, x + q * 1.15);
      M.box("glatko", a, y, z - 1.2, b, y + .16, z + 1.2, trim, 1, { bottom: true }); const e = x + q * 1.1; M.box("metal", e - .03, y + 1, z - 1.2, e + .03, y + 1.07, z + 1.2, C("#3b3f42")); for (let k = 0; k <= 8; k++) M.box("metal", e - .02, y + .16, z - 1.18 + k * .295 - .015, e + .02, y + 1, z - 1.18 + k * .295 + .015, C("#3b3f42"), 1, { top: false });
      if (r() < .4) M.geo("glatko", new THREE.IcosahedronGeometry(.32, 1), C(["#d9566b", "#e8a23c", "#6b9b46"][r() * 3 | 0]), new THREE.Matrix4().makeTranslation(x + q * .8, y + .45, z + (r() - .5) * 1.6)); box(a, y, z - 1.2, b, y + .2, z + 1.2, "balkon");
    }
    return y1;
  };
  const house = (x0, z0, x1, z1, floors, col, alongX) => {
    const y1 = 1 + floors * 3.2; M.box("glatko", x0 - .1, 0, z0 - .1, x1 + .1, 1, z1 + .1, C("#a39a8b")); M.box("zbuka", x0, 1, z0, x1, y1, z1, col, 1 / 6.4, { fit: 3.2, top: false });
    const o = .6, w = alongX ? z1 - z0 : x1 - x0, h = w * .42, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, s = 1 / 4, L = Math.hypot(w / 2 + o, h) * s;
    if (alongX) { const l = (x1 - x0 + 2 * o) * s; M.quad("crijep", [x0 - o, y1 - .3, z1 + o], [x1 + o, y1 - .3, z1 + o], [x1 + o, y1 + h, cz], [x0 - o, y1 + h, cz], [[0, 0], [l, 0], [l, L], [0, L]], WHITE); M.quad("crijep", [x1 + o, y1 - .3, z0 - o], [x0 - o, y1 - .3, z0 - o], [x0 - o, y1 + h, cz], [x1 + o, y1 + h, cz], [[0, 0], [l, 0], [l, L], [0, L]], WHITE); M.tri("glatko", [x1, y1, z1], [x1, y1, z0], [x1, y1 + h * .97, cz], [[0, 0], [1, 0], [.5, 1]], col); M.tri("glatko", [x0, y1, z0], [x0, y1, z1], [x0, y1 + h * .97, cz], [[0, 0], [1, 0], [.5, 1]], col); }
    else { const l = (z1 - z0 + 2 * o) * s; M.quad("crijep", [x1 + o, y1 - .3, z1 + o], [x1 + o, y1 - .3, z0 - o], [cx, y1 + h, z0 - o], [cx, y1 + h, z1 + o], [[0, 0], [l, 0], [l, L], [0, L]], WHITE); M.quad("crijep", [x0 - o, y1 - .3, z0 - o], [x0 - o, y1 - .3, z1 + o], [cx, y1 + h, z1 + o], [cx, y1 + h, z0 - o], [[0, 0], [l, 0], [l, L], [0, L]], WHITE); M.tri("glatko", [x0, y1, z1], [x1, y1, z1], [cx, y1 + h * .97, z1], [[0, 0], [1, 0], [.5, 1]], col); M.tri("glatko", [x1, y1, z0], [x0, y1, z0], [cx, y1 + h * .97, z0], [[0, 0], [1, 0], [.5, 1]], col); }
    // donja strana krova da se ne vidi kroz njega
    M.quad("drvo", [x0 - o, y1 - .3, z0 - o], [x1 + o, y1 - .3, z0 - o], [x1 + o, y1 - .3, z1 + o], [x0 - o, y1 - .3, z1 + o], [[0, 0], [3, 0], [3, 3], [0, 3]], C("#8a6a4c"));
    box(x0, 0, z0, x1, y1, z1, "zgrada"); for (let q = 0; q < 4; q++) { const k = (q + .5) / 4, ins = w / 2 * k; alongX ? box(x0, y1 + h * q / 4, z0 + ins, x1, y1 + h * (q + 1) / 4, z1 - ins, "krov") : box(x0 + ins, y1 + h * q / 4, z0, x1 - ins, y1 + h * (q + 1) / 4, z1, "krov"); }
    const chx = alongX ? x0 + (x1 - x0) * .7 : cx + w * .2, chz = alongX ? cz + w * .2 : z0 + (z1 - z0) * .7; M.box("cigla", chx - .45, y1, chz - .45, chx + .45, y1 + h + 1, chz + .45, C("#b06a4a"), .8); M.box("glatko", chx - .55, y1 + h + 1, chz - .55, chx + .55, y1 + h + 1.2, chz + .55, C("#6d655c")); box(chx - .45, y1, chz - .45, chx + .45, y1 + h + 1.2, chz + .45, "krov");
    // vrata
    const dc = [C("#6b3f2a"), C("#2e5b4d"), C("#7a2f2f")][r() * 3 | 0]; alongX ? M.box("drvo", cx - .6, 0, z1, cx + .6, 2.4, z1 + .14, dc, .4) : M.box("drvo", x1, 0, cz - .6, x1 + .14, 2.4, cz + .6, dc, .4);
    return y1 + h;
  };
  const tree = [], addTree = (x, z, kind, s = 1) => tree.push({ x, z, kind, s });
  const lamp = (x, z) => { M.cyl("metal", x, 0, z, .11, .06, 4.4, C("#2e3436"), 8); M.cyl("metal", x, 0, z, .2, .16, .5, C("#2e3436"), 8); M.geo("zuto", new THREE.SphereGeometry(.27, 12, 8), C("#fff1cf"), new THREE.Matrix4().makeTranslation(x, 4.6, z)); M.cyl("metal", x, 4.82, z, .3, .05, .16, C("#2e3436"), 10); lampPos.push([x, 4.6, z]); box(x - .1, 0, z - .1, x + .1, 4.9, z + .1, "stup"); };
  const bench = (x, z, rot) => { const m = new THREE.Matrix4().makeRotationY(rot).setPosition(x, 0, z); const p = (w, h, d, X, Y, Z, k, c) => M.geo(k, new THREE.BoxGeometry(w, h, d), c, m.clone().multiply(new THREE.Matrix4().makeTranslation(X, Y, Z))); for (let i = 0; i < 3; i++) p(1.9, .05, .13, 0, .48, -.17 + i * .16, "drvo", C("#a5754a")); for (let i = 0; i < 2; i++) p(1.9, .13, .05, 0, .7 + i * .18, -.28 - i * .03, "drvo", C("#a5754a")); for (const s of [-.8, .8]) { p(.06, .48, .5, s, .24, 0, "metal", C("#333")); p(.06, .5, .06, s, .72, -.28, "metal", C("#333")); } box(x - .8, 0, z - .8, x + .8, .5, z + .8, "sitno"); };
  const billboard = (x, y, z, w, h, text, bg, fg, ry) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, .2), [0, 0, 0, 0, 1, 1].map(q => q ? new THREE.MeshStandardMaterial({ map: T.sign(text, bg, fg, 512, 512 * h / w | 0), roughness: .6 }) : mats.metal)); me.position.set(x, y + h / 2 + 1.4, z); me.rotation.y = ry; me.castShadow = true; root.add(me); for (const s of [-w * .35, w * .35]) M.box("metal", x + Math.cos(ry) * s - .08, y, z - Math.sin(ry) * s - .08, x + Math.cos(ry) * s + .08, y + 1.5, z - Math.sin(ry) * s + .08, C("#555")); };

  // ---- centar s neboderima (zapad) ----
  const cols = [[-148, -118], [-106, -76], [-64, -36]], tops = [];
  for (let c = 0; c < 3; c++) for (let q = 0; q < 8; q++) {
    const [x0, x1] = cols[c], z0 = -148 + q * 38, z1 = z0 + 26; M.box("plocnik", x0 - 2.6, 0, z0 - 2.6, x1 + 2.6, .16, z1 + 2.6, C("#e9e2d6"), .3); box(x0 - 2.6, -1, z0 - 2.6, x1 + 2.6, .16, z1 + 2.6, "plocnik");
    if (c === 1 && (q === 2 || q === 6)) { // džepni parkovi usred centra
      flat("trava", x0, z0, x1, z1, .2, .16); for (let i = 0; i < 7; i++) addTree(x0 + 4 + r() * 22, z0 + 3 + r() * 20, r() < .3 ? "jesen" : "lipa", .8 + r() * .35); bench((x0 + x1) / 2, z0 + 4, 0); lamp((x0 + x1) / 2 + 4, z0 + 4); continue;
    }
    const tall = 6 + (r() * 9 | 0) + (c === 1 ? 4 : 0) + (q > 1 && q < 6 ? 2 : 0), st = styles[r() * 4 | 0], pc = st === "staklo" ? C("#dfe9ee") : st === "cigla" ? [C("#c77b58"), C("#b5654a"), C("#d0a080")][r() * 3 | 0] : st === "beton" ? C("#dcd8cf") : pal[r() * pal.length | 0];
    if (r() < .5) { const m = x0 + (x1 - x0) * (.42 + r() * .16); const s2 = styles[(r() * 2 | 0)], p2 = s2 === "cigla" ? C("#c98a68") : pal[r() * pal.length | 0]; const a = tower(x0, z0, m, z1, tall, st, pc), b = tower(m, z0, x1, z1, Math.max(4, tall - 3 - (r() * 5 | 0)), s2, p2, { balcony: false }); tops.push([x0, z0, m, z1, a], [m, z0, x1, z1, b]); }
    else tops.push([x0, z0, x1, z1, tower(x0, z0, x1, z1, tall, st, pc)]);
  }
  for (let q = 0; q < 8; q++) for (const x of [-112, -70, -33]) lamp(x + (x === -33 ? 1 : 3.5), -148 + q * 38 - 4);
  // oznake na cesti
  for (const x of [-112, -70]) for (let z = -150; z < 150; z += 6) flat("glatko", x - .1, z, x + .1, z + 3, .012, 1, C("#e9e4d4"));
  for (let q = 0; q < 7; q++) { const z = -148 + q * 38 + 32; for (const x of [-112, -70]) for (let k = 0; k < 7; k++) flat("glatko", x - 3.6 + k * 1.1, z - 7.5, x - 3 + k * 1.1, z - 5, .013, 1, C("#efeadb")); }
  const car = (x, z, rot, col, van) => {
    const m = new THREE.Matrix4().makeRotationY(rot).setPosition(x, 0, z), L = van ? 2.4 : 2.1, prof = van ? [[-L, .35], [L, .35], [L + .02, 1], [L - .55, 1.2], [L - 1.1, 2.05], [-L + .05, 2.1], [-L, 1]] : [[-L, .38], [L, .38], [L + .04, .78], [L - .15, .92], [.95, 1.02], [.35, 1.5], [-1.25, 1.52], [-1.85, 1.05], [-L, 1]];
    const sh = new THREE.Shape(prof.map(q => new THREE.Vector2(...q))), g = new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: true, bevelSize: .07, bevelThickness: .11, bevelSegments: 2 }).translate(0, 0, -.75); M.geo("lim", g, col, m);
    const P = (w, h, d, X, Y, Z, k, c, rz = 0) => M.geo(k, new THREE.BoxGeometry(w, h, d).rotateZ(rz), c, m.clone().multiply(new THREE.Matrix4().makeTranslation(X, Y, Z)));
    const glass = new THREE.Shape((van ? [[.2, 1.3], [L - .75, 1.3], [L - 1.15, 1.92], [.2, 1.92]] : [[-1.6, 1.08], [.78, 1.08], [.3, 1.42], [-1.2, 1.44]]).map(q => new THREE.Vector2(...q))); M.geo("staklence", new THREE.ExtrudeGeometry(glass, { depth: 1.76, bevelEnabled: false }).translate(0, 0, -.88), C("#fff"), m); if (!van) P(.06, .4, 1.74, -.4, 1.26, 0, "lim", col);
    van ? P(.05, .74, 1.4, L - .82, 1.62, 0, "staklence", C("#fff"), .58) : (P(.05, .62, 1.36, .69, 1.27, 0, "staklence", C("#fff"), .9), P(.05, .6, 1.36, -1.58, 1.3, 0, "staklence", C("#fff"), -.9));
    for (const a of [-1.3, 1.3]) for (const b of [-.8, .8]) { const w = m.clone().multiply(new THREE.Matrix4().makeTranslation(a, .34, b)); M.geo("glatko", new THREE.CylinderGeometry(.34, .34, .24, 18).rotateX(Math.PI / 2), C("#17181a"), w); M.geo("metal", new THREE.CylinderGeometry(.2, .2, .26, 12).rotateX(Math.PI / 2), C("#c4c8cc"), w); }
    for (const b of [-.6, .6]) { P(.08, .15, .34, L + .06, .74, b, "zuto", C("#fff4dc")); P(.08, .15, .3, -L - .06, .82, b, "glatko", C("#a3201c")); } P(.1, .14, 1.7, L + .09, .5, 0, "glatko", C("#26282b")); P(.1, .14, 1.7, -L - .08, .5, 0, "glatko", C("#26282b")); P(.04, .11, .46, L + .15, .5, 0, "glatko", C("#eee"));
    const s = Math.abs(Math.sin(rot)) > .7, a = s ? 1 : L + .1, b = s ? L + .1 : 1; box(x - a, 0, z - b, x + a, van ? 2.1 : 1.05, z + b, "auto"); if (!van) box(x - a * .55, 1, z - b * .55, x + a * .55, 1.55, z + b * .55, "auto");
  };
  const cc = ["#7d8288", "#2c3e55", "#8e2f28", "#d8d9d6", "#1f2326", "#4c6457", "#b0a78f", "#c08a2c"].map(C);
  for (const [x, w] of [[-112, 3.4], [-70, 3.4]]) for (let q = 0; q < 8; q++) for (let k = 0; k < 4; k++) if (r() < .42) { const s = r() < .5 ? 1 : -1; car(x + s * w, -148 + q * 38 + 3.5 + k * 6.2, s * Math.PI / 2, cc[r() * cc.length | 0], r() < .18); }
  for (let q = 0; q < 8; q++) for (const x of [-120.6, -103.6, -78.4, -61.6]) { const z = -148 + q * 38 + 24; if (r() < .6) { M.cyl("glatko", x, .16, z, .3, .34, .9, C("#3f5a4a"), 12); M.cyl("metal", x, 1.06, z, .37, .2, .14, C("#2e3436"), 12); box(x - .3, 0, z - .3, x + .3, 1.1, z + .3, "sitno"); } else { M.box("glatko", x - .55, .16, z - .55, x + .55, .75, z + .55, C("#c9c0ae")); M.geo("glatko", new THREE.IcosahedronGeometry(.62, 1), C("#4f7038"), new THREE.Matrix4().makeTranslation(x, 1.05, z)); box(x - .55, 0, z - .55, x + .55, 1.4, z + .55, "sitno"); } }
  // drvored uz ulicu prema trgu
  for (let q = 0; q < 8; q++) for (const k of [4, 20]) addTree(-33.6, -148 + q * 38 + k, "lipa", .62);
  // natpisi na krovovima
  const by = [...tops].sort((a, b) => b[4] - a[4]);
  billboard((by[0][0] + by[0][2]) / 2, by[0][4], by[0][3] - 1, 13, 5, "BREAD & CRUMBS", "#b8342a", "#ffeecb", 0); billboard(by[3][2] - 1, by[3][4], (by[3][1] + by[3][3]) / 2, 12, 5, "HOTEL FEATHER", "#1f4d63", "#ffd98a", Math.PI / 2); billboard(by[6][2] - 1, by[6][4], (by[6][1] + by[6][3]) / 2, 12, 5, "GRAIN & SON", "#e2a52e", "#3a2412", Math.PI / 2);

  // ---- trg s fontanom i satnim tornjem ----
  M.box("kocka", -31, 0, -42, 78, .1, 44, C("#efe6d6"), .3); box(-31, -1, -42, 78, .1, 44, "plocnik");
  { const x = 22, z = 0; // fontana
    M.cyl("plocnik", x, .1, z, 7.4, 7.2, .8, C("#e8dfce"), 40); M.cyl("glatko", x, .9, z, 6.8, 6.8, .02, C("#3f7f93"), 40); M.cyl("glatko", x, .1, z, 1.3, .7, 3.2, C("#e8dfce"), 20); M.cyl("glatko", x, 3.1, z, .8, 2.8, .5, C("#e8dfce"), 28); M.cyl("glatko", x, 3.6, z, .5, .35, 1.6, C("#e8dfce"), 16); M.cyl("glatko", x, 5, z, .4, 1.3, .35, C("#e8dfce"), 20);
    M.cyl("glatko", x, 3.58, z, 2.6, 2.6, .03, C("#4c95a8"), 28); for (let q = -6; q <= 6; q++) { const k = Math.sqrt(7.35 ** 2 - q * q); box(x - k, 0, z + q * 1.08 - .54, x + k, .9, z + q * 1.08 + .54, "fontana"); } box(x - 1.9, .9, z - 1.9, x + 1.9, 3.6, z + 1.9, "fontana"); W.fountain = [x, z]; letterSpots.push({ x, y: 5.4, z });
    for (let i = 0; i < 8; i++) if (i !== 2) { const a = i * Math.PI / 4; bench(x + Math.cos(a) * 12, z + Math.sin(a) * 12, -a - Math.PI / 2); } }
  { const x = -14, z = -28, s = 4.5, h = 38; // satni toranj, zvonik je otvoren
    M.box("cigla", x - s, .1, z - s, x + s, h, z + s, C("#e0b48c"), 1 / 6.4, { fit: 3.2 }); for (const y of [.1, 12, 24, h - .8]) M.box("glatko", x - s - .35, y, z - s - .35, x + s + .35, y + .8, z + s + .35, C("#f0e6d2"), 1, { bottom: true }); box(x - s, 0, z - s, x + s, h, z + s, "zgrada");
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const px = x + a * (s - .7), pz = z + b * (s - .7); M.box("glatko", px - .6, h, pz - .6, px + .6, h + 5.4, pz + .6, C("#f0e6d2")); box(px - .6, h, pz - .6, px + .6, h + 5.4, pz + .6, "stup"); }
    M.box("glatko", x - s - .4, h + 5.4, z - s - .4, x + s + .4, h + 6.2, z + s + .4, C("#f0e6d2"), 1, { bottom: true }); box(x - s - .4, h + 5.4, z - s - .4, x + s + .4, h + 6.2, z + s + .4, "krov"); M.geo("crijep", new THREE.ConeGeometry(6.6, 9, 4, 1), C("#7fae9c"), new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(x, h + 10.7, z)); for (let q = 0; q < 4; q++) { const k = (4 - q) / 4 * 4.3; box(x - k, h + 6.2 + q * 2.2, z - k, x + k, h + 6.2 + (q + 1) * 2.2, z + k, "krov"); } M.geo("metal", new THREE.SphereGeometry(.5, 14, 10), C("#e6b84c"), new THREE.Matrix4().makeTranslation(x, h + 15.4, z));
    M.geo("metal", new THREE.CylinderGeometry(.45, 1.2, 1.6, 20, 1, true), C("#c08a3a"), new THREE.Matrix4().makeTranslation(x, h + 4, z)); const cf = new THREE.MeshStandardMaterial({ map: T.clockFace(), transparent: true, roughness: .5, emissive: C("#ffe2a8"), emissiveIntensity: .1 }); W.emissive.push(cf); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), cf); m.position.set(x + Math.sin(i * Math.PI / 2) * (s + .08), 31, z + Math.cos(i * Math.PI / 2) * (s + .08)); m.rotation.y = i * Math.PI / 2; root.add(m); }
    letterSpots.push({ x, y: h, z }); }
  // štandovi i kafić na trgu
  for (let i = 0; i < 9; i++) { const x = -22 + i * 6.5, z = 34, cc = awn[i % 5]; for (const [a, b] of [[-1.9, -1.2], [1.9, -1.2], [-1.9, 1.2], [1.9, 1.2]]) M.box("drvo", x + a - .06, .1, z + b - .06, x + a + .06, 2.5, z + b + .06, C("#7d5a3c"), .5); M.box("drvo", x - 1.8, .1, z - .9, x + 1.8, 1, z + .7, C("#a77d52"), .5);
    for (let k = 0; k < 8; k++) { const a = x - 2.1 + k * .525, cl = k & 1 ? C("#fbf3e2") : cc; M.quad("tkanina", [a, 2.45, z + 1.6], [a + .525, 2.45, z + 1.6], [a + .525, 3.1, z], [a, 3.1, z], [[0, 0], [1, 0], [1, 1], [0, 1]], cl); M.quad("tkanina", [a + .525, 2.45, z - 1.6], [a, 2.45, z - 1.6], [a, 3.1, z], [a + .525, 3.1, z], [[0, 0], [1, 0], [1, 1], [0, 1]], cl); }
    for (let k = 0; k < 22; k++) M.geo("glatko", new THREE.IcosahedronGeometry(.11 + r() * .08, 1), C(["#d8402f", "#f0a52a", "#7fae3a", "#f4d44c", "#8c3f63"][(i + (k > 11)) % 5]), new THREE.Matrix4().makeTranslation(x - 1.6 + (k % 11) * .32, 1.1, z - .4 + (k / 11 | 0) * .5)); box(x - 1.9, 0, z - .9, x + 1.9, 1.1, z + .7, "sitno"); box(x - 2, 2.5, z - 1.4, x + 2, 3, z + 1.4, "krov"); }
  const table = (x, z, cc) => { M.cyl("metal", x, .1, z, .05, .05, 2.5, C("#eee"), 6); M.cyl("drvo", x, .82, z, .65, .65, .06, C("#f1e3cc"), 18); M.geo("tkanina", new THREE.ConeGeometry(1.7, .6, 8, 1, true), cc, new THREE.Matrix4().makeTranslation(x, 2.7, z)); for (let i = 0; i < 3; i++) { const a = i * 2.1; M.box("drvo", x + Math.cos(a) * 1.1 - .22, .1, z + Math.sin(a) * 1.1 - .22, x + Math.cos(a) * 1.1 + .22, .55, z + Math.sin(a) * 1.1 + .22, C("#b98a5c"), .7); } box(x - .5, 0, z - .5, x + .5, .88, z + .5, "sitno"); };
  for (let i = 0; i < 6; i++) table(52 + (i % 3) * 5, -26 + (i / 3 | 0) * 5.5, awn[i % 5]);
  for (const [x, z] of [[-24, 14], [-6, 14], [44, 20], [64, 20], [4, -36], [44, -36], [72, -10]]) lamp(x, z);
  for (const [x, z] of [[44, -10], [64, 6], [44, 12], [-8, 22]]) addTree(x, z, "lipa", .85);

  // ---- stari grad (sjever) ----
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const x0 = -26 + i * 21 + r() * 2, z0 = -146 + j * 25 + r() * 2; if (i === 2 && j === 1) { flat("kocka", x0 - 2, z0 - 2, x0 + 17, z0 + 19, .03, .3); addTree(x0 + 7, z0 + 8, "jesen", 1.15); bench(x0 + 7, z0 + 13, Math.PI); continue; } const top = house(x0, z0, x0 + 11 + r() * 4, z0 + 12 + r() * 5, 1 + (r() * 3 | 0) + (j === 3 ? 1 : 0), pal[r() * pal.length | 0], r() < .5); if (i === 4 && j === 2) letterSpots.push({ x: x0 + 5, y: top + .1, z: z0 + 6, snap: 1 }); }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) lamp(-9 + i * 21, -128 + j * 25);
  // konopci s rubljem
  for (let i = 0; i < 9; i++) { const x = -10 + (i % 4) * 21, z = -140 + i * 10; M.box("glatko", x - 2.5, 6.2, z, x + 5, 6.23, z + .03, C("#eee")); for (let k = 0; k < 6; k++) { const a = x - 2 + k * 1.15; M.quad("tkanina", [a, 5.1 + r() * .3, z], [a + .8, 5.1 + r() * .3, z], [a + .8, 6.2, z], [a, 6.2, z], [[0, 0], [1, 0], [1, 1], [0, 1]], C(["#f5f2ea", "#d8635b", "#7fa8c9", "#f0cf7c"][r() * 4 | 0])); } }

  // ---- park (jug) ----
  flat("trava", -31, 50, 80, 152, .05, .16); box(-31, -1, 50, 80, .05, 152, "trava");
  const path = (pts, w) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * w / 2, nz = (b[0] - a[0]) / L * w / 2; M.quad("plocnik", [a[0] + nx, .08 + i * .002, a[1] + nz], [b[0] + nx, .08 + i * .002, b[1] + nz], [b[0] - nx, .08 + i * .002, b[1] - nz], [a[0] - nx, .08 + i * .002, a[1] - nz], [[0, 0], [L * .3, 0], [L * .3, w * .3], [0, w * .3]], C("#d9c7a2")); } };
  path([[24, 46], [24, 78], [8, 96], [-6, 120], [-4, 150]], 3.4); path([[24, 78], [44, 94], [62, 98], [80, 100]], 3.4); path([[8, 96], [40, 122], [44, 94]], 2.8);
  { const x = 24, z = 104; M.cyl("glatko", x, .06, z, 8.6, 8.6, .05, C("#3f7d86"), 36); for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283; M.geo("glatko", new THREE.IcosahedronGeometry(.45 + r() * .3, 0), C("#a8a294"), new THREE.Matrix4().makeTranslation(x + Math.cos(a) * 8.8, .15, z + Math.sin(a) * 8.8)); } }
  { const x = 56, z = 122; M.cyl("plocnik", x, .05, z, 4.6, 4.5, .4, C("#e6dcc8"), 8); box(x - 3.9, 0, z - 3.9, x + 3.9, .45, z + 3.9, "plocnik"); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39; M.cyl("glatko", x + Math.cos(a) * 4, .45, z + Math.sin(a) * 4, .13, .1, 3.2, C("#fbf6ea"), 10); } M.geo("glatko", new THREE.ConeGeometry(5.4, 2.3, 8), C("#4f8a7c"), new THREE.Matrix4().makeTranslation(x, 4.8, z)); box(x - 4, 3.7, z - 4, x + 4, 4.4, z + 4, "krov"); box(x - 2, 4.4, z - 2, x + 2, 5.6, z + 2, "krov"); letterSpots.push({ x, y: 5.6, z }); ruzaSpots.push({ x, y: .45, z }); }
  const clear = [[24, 104, 12], [56, 122, 8]]; const onPath = (x, z) => [[24, 46, 24, 78], [24, 78, 8, 96], [8, 96, -6, 120], [-6, 120, -4, 150], [24, 78, 44, 94], [44, 94, 62, 98], [62, 98, 80, 100], [8, 96, 40, 122], [40, 122, 44, 94]].some(([a, b, c, d]) => { const L2 = (c - a) ** 2 + (d - b) ** 2, t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / L2, 0, 1); return Math.hypot(a + (c - a) * t - x, b + (d - b) * t - z) < 3; });
  for (let i = 0, n = 0; i < 900 && n < 62; i++) { const x = -27 + r() * 103, z = 54 + r() * 94; if (onPath(x, z) || clear.some(([a, b, q]) => Math.hypot(x - a, z - b) < q) || tree.some(t => Math.hypot(t.x - x, t.z - z) < 7.6)) continue; addTree(x, z, r() < .2 ? "topola" : r() < .28 ? "jesen" : "lipa", .85 + r() * .5); n++; }
  for (const [x, z, a] of [[20.5, 66, 1.57], [36, 85, .7], [0, 104, .9], [36, 110, -2]]) bench(x, z, a); for (const [x, z] of [[27, 58], [27, 76], [10, 92], [48, 98], [-3, 128], [38, 118]]) lamp(x, z); letterSpots.push({ x: 0, y: .6, z: 104 });

  // ---- mostovi, obala i čamci ----
  for (const z of [-52, 47]) { M.box("plocnik", R.x0 - 3, .02, z - 4.5, R.x1 + 3, .4, z + 4.5, C("#e3d8c4"), .3, { bottom: true }); box(R.x0 - 3, -.3, z - 4.5, R.x1 + 3, .4, z + 4.5, "most"); for (const s of [-4.5, 4.2]) { M.box("plocnik", R.x0 - 3, .4, z + s, R.x1 + 3, 1.3, z + s + .3, C("#e3d8c4"), .3); box(R.x0 - 3, .4, z + s, R.x1 + 3, 1.3, z + s + .3, "most"); } for (const x of [R.x0 + 9, R.x1 - 9]) { M.box("kocka", x - 1.2, R.bed, z - 4.5, x + 1.2, 0, z + 4.5, C("#b9ad97"), .3); box(x - 1.2, R.bed, z - 4.5, x + 1.2, 0, z + 4.5, "most"); } for (const x of [R.x0 - 1, R.x1 + 1]) for (const s of [-4.2, 4.2]) lamp(x, z + s); }
  for (let z = -146; z < 150; z += 3) if (Math.abs(z + 52) > 7 && Math.abs(z - 47) > 7 && Math.abs(z + 5) > 5) { M.box("metal", R.x0 - .7, 0, z, R.x0 - .6, 1, z + .1, C("#3b4144")); M.box("metal", R.x0 - .69, .95, z, R.x0 - .61, 1.02, z + 3, C("#3b4144")); M.box("metal", R.x0 - .67, .5, z, R.x0 - .63, .54, z + 3, C("#3b4144")); }
  const boat = (x, z, l, cc, cabin) => { const s = new THREE.Shape(); s.moveTo(-1.5, -l / 2); s.lineTo(1.5, -l / 2); s.quadraticCurveTo(1.9, l * .2, 0, l / 2); s.quadraticCurveTo(-1.9, l * .2, -1.5, -l / 2); const g = new THREE.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: false, curveSegments: 8 }); g.rotateX(-Math.PI / 2); M.geo("glatko", g, cc, new THREE.Matrix4().makeTranslation(x, -1.75, z)); M.box("drvo", x - 1.2, -.45, z - l * .3, x + 1.2, -.38, z + l * .3, C("#c79b69"), .5); box(x - 1.6, -1.8, z - l / 2, x + 1.6, -.4, z + l * .4, "brod"); if (cabin) { M.box("glatko", x - 1.1, -.4, z - l * .1, x + 1.1, 1.7, z + l * .3, C("#f7f0e0")); M.box("drvo", x - 1.4, 1.7, z - l * .15, x + 1.4, 1.85, z + l * .35, C("#a5553a"), .5); box(x - 1.4, -.4, z - l * .1, x + 1.4, 1.85, z + l * .3, "brod"); } };
  boat(95, -5, 11, C("#b3402f"), true); boat(102, -98, 7, C("#2f6f8a")); boat(90, 88, 8, C("#d9a441"), true); letterSpots.push({ x: 95, y: 1.85, z: -4 });
  M.box("drvo", R.x0 - 2, .02, -9, R.x0 + 6, .2, -1, C("#b98d60"), .4, { bottom: true }); box(R.x0 - 2, -.2, -9, R.x0 + 6, .2, -1, "mol"); ruzaSpots.push({ x: R.x0 + 1.5, y: .2, z: -5 });

  // ---- livada s vjetrenjačom (istok) ----
  { const x = 138, z = -72; M.cyl("glatko", x, 0, z, 4.6, 3, 15, C("#f7f1e4"), 18); M.cyl("cigla", x, 0, z, 4.8, 4.7, 1.6, C("#c08a68"), 18); M.geo("crijep", new THREE.ConeGeometry(3.7, 3.8, 18), WHITE, new THREE.Matrix4().makeTranslation(x, 16.9, z)); M.box("drvo", x - 4.9, 0, z - .8, x - 4.3, 2.4, z + .8, C("#6b3f2a"), .4); box(x - 3.6, 0, z - 3.6, x + 3.6, 15, z + 3.6, "zgrada"); box(x - 2, 15, z - 2, x + 2, 17.4, z + 2, "krov"); box(x - .8, 17.4, z - .8, x + .8, 18.6, z + .8, "krov"); letterSpots.push({ x, y: 18.6, z });
    const bl = new THREE.Group(), bm = new Mesher(); for (let i = 0; i < 4; i++) { const m = new THREE.Matrix4().makeRotationZ(i * Math.PI / 2); bm.geo("drvo", new THREE.BoxGeometry(.25, 9, .2).translate(0, 4.5, 0), C("#7a5638"), m); bm.geo("tkanina", new THREE.PlaneGeometry(1.7, 6.8).translate(.95, 5.3, 0), C("#f4ead2"), m); for (let q = 0; q < 6; q++) bm.geo("drvo", new THREE.BoxGeometry(1.8, .07, .08).translate(.9, 2 + q * 1.3, .05), C("#7a5638"), m); } bm.build(mats, bl); bl.position.set(x - 4.2, 14, z); bl.rotation.y = -Math.PI / 2; W.blades = bl; root.add(bl); }
  { const x0 = 134, z0 = 2; const top = house(x0, z0, x0 + 13, z0 + 18, 1, C("#b24a38"), false); letterSpots.push({ x: x0 + 6.5, y: top, z: z0 + 9, snap: 1 }); for (let i = 0; i < 9; i++) { const hx = 122 + r() * 30, hz = -44 + r() * 38; M.geo("tkanina", new THREE.CylinderGeometry(1.1, 1.1, 1.5, 18).rotateZ(Math.PI / 2), C("#d8b45a"), new THREE.Matrix4().makeRotationY(r() * 3).setPosition(hx, 1.1, hz)); box(hx - .9, 0, hz - .9, hx + .9, 2.1, hz + .9, "bala"); } }
  for (let z = -150; z < 150; z += 4) if (Math.abs(z + 52) > 8 && Math.abs(z - 47) > 8) { M.box("drvo", 117.9, 0, z, 118.1, 1.1, z + .16, C("#8d6b4a"), .5); for (const y of [.45, .85]) M.box("drvo", 117.95, y, z, 118.05, y + .12, z + 4, C("#9a7753"), .5); }
  for (let i = 0, n = 0; i < 500 && n < 34; i++) { const x = 121 + r() * 36, z = 34 + r() * 116; if (tree.some(t => Math.hypot(t.x - x, t.z - z) < 7) || Math.abs(z - 47) < 6) continue; addTree(x, z, r() < .4 ? "topola" : "lipa", .95 + r() * .5); n++; } for (const z of [-140, -122, -104, -30]) addTree(152 + r() * 5, z, "topola", 1.2); for (let z = -140; z < 150; z += 19) if (Math.abs(z + 52) > 8 && Math.abs(z - 47) > 8 && Math.abs(z + 5) > 12) addTree(80.5, z, z % 2 ? "jesen" : "lipa", .8);

  // ---- mjesta za pisma, Ružu i zračne otvore na krovovima ----
  const rt2 = [...tops].filter(t => t[0] > -70 && Math.abs(t[1]) < 80 && t[2] - t[0] > 14).sort((a, b) => a[4] - b[4])[0]; ruzaSpots.push({ x: (rt2[0] + rt2[2]) / 2, y: rt2[4], z: rt2[1] + 14 }); ruzaSpots.push({ x: 57, y: .1, z: -14 });
  const vent = (x, z, t) => { const to = { x: t[0] + (t[2] - t[0]) * .5, y: t[4], z: t[1] + (t[3] - t[1]) * .5 }; vents.push({ x, y: groundY(x, z) === 0 ? .1 : 0, z, to }); M.cyl("metal", x, .02, z, 1.6, 1.5, .28, C("#d9a02c"), 24); M.cyl("metal", x, .3, z, 1.25, 1.25, .03, C("#2a2d30"), 24); for (let q = -4; q <= 4; q++) M.box("metal", x - 1.15, .32, z + q * .26 - .03, x + 1.15, .37, z + q * .26 + .03, C("#8b8f93")); };
  const VT = [[-70, -9.8 - 38 * 2], [-70, 1], [-70, 77], [-112, -47], [-112, 65], [-33.5, 36], [-33.5, -40], [-112, -124]]; for (const [x, z] of VT) { const t = tops.map(t => [t, Math.hypot((t[0] + t[2]) / 2 - x, (t[1] + t[3]) / 2 - z) + (t[4] > 48 ? 60 : 0)]).sort((a, b) => a[1] - b[1])[vents.length % 2][0]; vent(x, z, t); }
  hunterSpawns.push([6, 12], [12, 16], [30, 16], [38, 10]);
  for (const s of letterSpots) if (s.snap) { let y = 0; near(s.x, s.z, .5, b => { if (s.x > b.x0 && s.x < b.x1 && s.z > b.z0 && s.z < b.z1) y = Math.max(y, b.y1); }); s.y = y; }
  // četvrti
  const L = (x, y, z, snap) => { let i = letterSpots.findIndex(s => Math.hypot(s.x - x, s.z - z) < 4); if (i < 0) { if (snap) { y = 0; near(x, z, .5, b => { if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) y = Math.max(y, b.y1); }); } i = letterSpots.push({ x, y, z }) - 1; } return i; }, Z = (x, y, z) => { let i = ruzaSpots.findIndex(s => Math.hypot(s.x - x, s.z - z) < 4); return i < 0 ? ruzaSpots.push({ x, y, z }) - 1 : i; }, Q = (name, x, z, r, letters, ruza) => QUARTERS.push({ name, x, z, r, letters, ruza });
  const free = (x, z) => { let k = 0; for (; k < 40; k++) { let ok = true; near(x + k, z, 2.5, b => { if (b.y1 > .5 && b.y0 < 2 && x + k + 2 > b.x0 && x + k - 2 < b.x1 && z + 2 > b.z0 && z - 2 < b.z1) ok = false; }); if (ok) break; } return x + k; };
  Q("Main Square", 20, -2, 58, [L(22, 5.4, 0), L(-14, 38, -28), L(-2.5, 3, 34)], [Z(57, .1, -14)]);
  Q("Old Town", 20, -104, 58, [L(65, 0, -88), L(-20, 0, -89, 1), L(1, 0, -139, 1), L(43, 0, -63, 1)], [Z(29, .03, -105)]);
  Q("City Park", 26, 104, 58, [L(0, .6, 104), L(24, .3, 104), L(22, .6, 62), L(-6, .6, 140)], [Z(56, .45, 122)]);
  Q("Riverside", 104, -2, 62, [L(95, 1.85, -4), L(99, .6, -52), L(99, .6, 47), L(140.5, 0, 11)], [Z(86, .2, -5), Z(free(124, -9), 0, -9)]);
  Q("The Farm", 122, -56, 56, [L(138, 18.6, -72), L(102, -.3, -98), L(99, .6, -52), L(140.5, 0, 11)], [Z(free(123, -30), 0, -30)]);
  Q("Downtown", -60, 10, 60, [L(-57, 36, -21), L(-42, 36, 55), L(-84, 33, -21), L(-70, .6, 44)], [Z(-50, 29.6, 18)]);
  // svako visoko mjesto ima svoj otvor: na tlu blizu zgrade, a baca nekoliko metara od cilja, s pogledom na njega
  {
    const top = (x, z) => { let y = groundY(x, z); near(x, z, 1, b => { if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) y = Math.max(y, b.y1); }); return y; };
    const clear2 = (x, z, r, y0, y1) => { let ok = true; near(x, z, r, b => { if (b.y1 > y0 && b.y0 < y1 && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) ok = false; }); return ok; };
    const lands = (s, w = 1) => { let best = null; for (let d = w < 1 ? 3 : 5; d <= 26; d++) for (let a = 0; a < 24; a++) { const x = s.x + Math.cos(a * .2618) * d, z = s.z + Math.sin(a * .2618) * d, y = top(x, z); if (y < 3 || y < s.y - 7 || y > s.y + 9 || Math.abs(x) > 150 || Math.abs(z) > 150) continue; if ([[w, w], [w, -w], [-w, w], [-w, -w]].some(([i, j]) => Math.abs(top(x + i, z + j) - y) > .05)) continue; const ex = s.x - x, ey = s.y + .6 - y - 1.6, ez = s.z - z, l = Math.hypot(ex, ey, ez); if (ray(x, y + 1.6, z, ex / l, ey / l, ez / l, l) < l - .3) continue; const c = (d < 8 ? 8 - d : d > 12 ? d - 12 : 0) + Math.abs(y - s.y) * .3; if (!best || c < best.c) best = { x, y, z, c }; }
      return best || (w === 1 ? lands(s, .4) : top(s.x, s.z) > s.y + 4 ? { x: s.x + 2.4, y: s.y, z: s.z + 2.4, h: 3 } : null); }; // ravan krov, pa sljeme, pa zvonik iznutra
    const grounds = s => { let best = null; for (let d = 6; d <= 40; d += 1.5) for (let a = 0; a < 32; a++) { const x = s.x + Math.cos(a * .19635) * d, z = s.z + Math.sin(a * .19635) * d; if (groundY(x, z) < 0 || Math.abs(x) > 145 || Math.abs(z) > 145 || !clear2(x, z, 2.6, .5, 4)) continue; if (tree.some(t => Math.hypot(t.x - x, t.z - z) < 3) || lampPos.some(p => Math.hypot((p.x ?? p[0]) - x, (p.z ?? p[1]) - z) < 2.4) || [...letterSpots, ...ruzaSpots].some(p => p.y < 3 && Math.hypot(p.x - x, p.z - z) < 7) || vents.some(v => Math.hypot(v.x - x, v.z - z) < 7)) continue; if (!best || d < best.d) best = { x, z, d }; if (best && d > best.d) return best; } return best; };
    const high = [...new Set(QUARTERS.flatMap(q => [...q.letters.map(i => letterSpots[i]), ...q.ruza.map(i => ruzaSpots[i])]))].filter(s => s.y > 7);
    for (const s of high) { const to = lands(s); if (!to) { (W.noVent ??= []).push(["krov", s.x, s.z]); continue; } let v = vents.find(v => !v.up && Math.hypot(v.x - s.x, v.z - s.z) < 34 && Math.hypot(v.to.x - s.x, v.to.z - s.z) < 9); if (!v) { const g = grounds(s); if (!g) { (W.noVent ??= []).push(["tlo", s.x, s.z]); continue; } vent(g.x, g.z, [to.x, to.z, to.x, to.z, to.y]); v = vents.at(-1); } v.to = { x: to.x, y: to.y, z: to.z, h: to.h }; v.up = s; }
  }
  // rubovi mape
  W.treePos = tree.map(t => [t.x, t.z]); M.build(mats, root); buildTrees(tree, root, r); buildWater(root); buildBackdrop(root, r); if (grass) buildGrass(root, r, grass, onPath, clear);
  root.traverse(o => { if (o.isMesh) o.matrixAutoUpdate = o.parent === W.blades || o === W.blades; if (o.isMesh && !o.matrixAutoUpdate) o.updateMatrix(); }); if (W.blades) W.blades.children.forEach(c => c.matrixAutoUpdate = true);
  W.tops = tops; return root;
}

const windy = (mat, amt) => { mat.onBeforeCompile = s => { s.uniforms.uT = W.time; s.uniforms.uW = W.wind; s.vertexShader = "uniform float uT;uniform float uW;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
  { vec4 wp=vec4(transformed,1.);
  #ifdef USE_INSTANCING
  wp=instanceMatrix*wp;
  #endif
  float a=${amt}*(1.+uW*3.); transformed.x+=sin(uT*1.6+wp.x*.35+wp.z*.3)*a+sin(uT*4.3+wp.y*2.+wp.x)*a*.35; transformed.z+=cos(uT*1.3+wp.z*.4)*a*.7; }`); }; return mat; };
const oneNormal = mat => { const ob = mat.onBeforeCompile; mat.onBeforeCompile = s => { ob(s); s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;"); }; return mat; };
function buildTrees(list, root, r) {
  const kinds = { lipa: [[0, 6.6, 0, 3.1], [1.9, 5.6, .6, 2.3], [-1.6, 5.8, 1.1, 2.3], [-.4, 5.5, -1.9, 2.3], [.5, 8.4, .1, 2]], jesen: [[0, 6, 0, 2.8], [1.6, 5.2, -.8, 2], [-1.5, 5.4, .7, 2.1], [.2, 7.6, .2, 1.9]], topola: [[0, 4.6, 0, 1.6], [0, 6.8, 0, 1.75], [.1, 9, 0, 1.55], [0, 11, 0, 1.1]] };
  const bark = new THREE.MeshStandardMaterial({ color: "#6d543f", roughness: 1 });
  for (const k in kinds) {
    const L = list.filter(t => t.kind === k); if (!L.length) continue;
    const pos = [], nor = [], uv = [], q = new THREE.Quaternion(), v = new THREE.Vector3();
    for (const [bx, by, bz, br] of kinds[k]) for (let i = 0; i < Math.round(br * br * 7.5); i++) {
      const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u), d = br * (.62 + r() * .34), n = new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a)), c = n.clone().multiplyScalar(d).add(new THREE.Vector3(bx, by, bz)), z = .72 + r() * .4;
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n.clone().add(new THREE.Vector3(r() - .5, r() - .5, r() - .5).multiplyScalar(1.5)).normalize()); const sp = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r() * 6.28);
      const nn = n.clone().multiplyScalar(.8).add(new THREE.Vector3(bx * .15, .35 + (by - 6) * .08, bz * .15)).normalize();
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(x * z, y * z, 0).applyQuaternion(sp).applyQuaternion(q).add(c); pos.push(v.x, v.y, v.z); nor.push(nn.x, nn.y, nn.z); uv.push((x + 1) / 2, (y + 1) / 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const map = T.leafCard(k, 31), mat = windy(new THREE.MeshStandardMaterial({ map, alphaTest: .45, side: THREE.DoubleSide, roughness: .9 }), .045);
    // lišće ne smije potamnjeti na stražnjoj strani
    oneNormal(mat);
    const me = new THREE.InstancedMesh(g, mat, L.length); me.castShadow = true; me.receiveShadow = true;
    me.customDepthMaterial = windy(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .45 }), .045);
    const tg = [new THREE.CylinderGeometry(.13, .3, k === "topola" ? 9 : 6, 8).translate(0, k === "topola" ? 4.5 : 3, 0)]; if (k !== "topola") for (let i = 0; i < 4; i++) tg.push(new THREE.CylinderGeometry(.05, .12, 3, 5).translate(0, 1.5, 0).rotateZ(.75).rotateY(i * 1.6 + .4).translate(0, 3 + i * .35, 0));
    const tr = new THREE.InstancedMesh(mergeGeometries(tg), bark, L.length); tr.castShadow = tr.receiveShadow = true;
    const m = new THREE.Matrix4(), col = new THREE.Color(); L.forEach((t, i) => { const s = t.s; m.makeRotationY(r() * 6.28); const e = m.elements, rot = Math.atan2(e[8], e[0]); m.scale(new THREE.Vector3(s, s * (.92 + r() * .16), s)).setPosition(t.x, 0, t.z); me.setMatrixAt(i, m); tr.setMatrixAt(i, m); col.setHSL(.1 + r() * .1, .25, .78 + r() * .2); me.setColorAt(i, col); for (const [bx, by, bz, br] of kinds[k]) { const p = new THREE.Vector3(bx, by, bz).applyMatrix4(m); crowns.push({ x: p.x, y: p.y, z: p.z, r: br * s }); } box(t.x - .25 * s, 0, t.z - .25 * s, t.x + .25 * s, 4 * s, t.z + .25 * s, "deblo"); });
    me.computeBoundingSphere(); tr.computeBoundingSphere(); root.add(me, tr);
  }
}
function buildWater(root) {
  const n = T.waterNormal(), n2 = n.clone(); n.repeat.set(5, 90); n2.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ color: "#2f6f78", roughness: .08, metalness: .25, normalMap: n, normalScale: new THREE.Vector2(.5, .5), transparent: true, opacity: .9 });
  const me = new THREE.Mesh(new THREE.PlaneGeometry(RIVER.x1 - RIVER.x0, HALF * 2 + 520), m); me.rotation.x = -Math.PI / 2; me.position.set((RIVER.x0 + RIVER.x1) / 2, RIVER.water, 0); me.receiveShadow = true; root.add(me); W.water = n;
}
function buildBackdrop(root, r) { // brda i dalji grad iza ruba mape
  const hill = (R0, h, col, seed) => { const q = rng(seed), P = [], n = 96, hs = []; for (let i = 0; i < n; i++) hs.push(h * (.45 + .35 * Math.sin(i * .31 + seed) + .22 * Math.sin(i * .87 + seed * 2) + q() * .16)); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, h0 = Math.max(6, hs[i]), h1 = Math.max(6, hs[(i + 1) % n]), p = (t, R, y) => [Math.cos(t) * R, y, Math.sin(t) * R]; const A = p(a, R0, -8), B = p(b, R0, -8), D = p(b, R0 + 90, h1), E = p(a, R0 + 90, h0); P.push(...A, ...D, ...B, ...A, ...E, ...D); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const me = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: 1, side: THREE.DoubleSide })); root.add(me); };
  hill(330, 62, "#6f8a4e", 3); hill(430, 120, "#6d8574", 8);
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), me = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 1 }), 150), m = new THREE.Matrix4(), c = new THREE.Color(); for (let i = 0; i < 150; i++) { const a = Math.PI * (.62 + r() * .76), d = 215 + r() * 90, w = 12 + r() * 16; m.makeScale(w, 12 + r() * 34, w).setPosition(Math.cos(a) * d, 0, Math.sin(a) * d); me.setMatrixAt(i, m); me.setColorAt(i, c.set(["#d9c9ad", "#c9a58a", "#c6ccce", "#e5dccb"][r() * 4 | 0])); } root.add(me);
  const cg = mergeGeometries([0, 1.57].map(a => new THREE.PlaneGeometry(2, 2).translate(0, 1, 0).rotateY(a))); { const N = cg.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, .8, 0); }
  const t = new THREE.InstancedMesh(cg, oneNormal(new THREE.MeshStandardMaterial({ map: T.farTree(), alphaTest: .4, side: THREE.DoubleSide, roughness: 1 })), 900); for (let i = 0; i < 900; i++) { const a = r() * 6.283, d = 188 + Math.sqrt(r()) * 135, x = Math.cos(a) * d, z = Math.sin(a) * d; const s = Math.abs(x - 99) < 24 || (x < -H0 && x > -H0 - 110 && Math.abs(z) < 200) || (Math.abs(x) < 165 && Math.abs(z) < 165) ? .01 : 5 + r() * 4; m.makeRotationY(r() * 3).scale(new THREE.Vector3(s, s * (1 + r() * .3), s)).setPosition(x, -.3, z); t.setMatrixAt(i, m); t.setColorAt(i, c.setHSL(.15 + r() * .1, .3, .62 + r() * .25)); } t.computeBoundingSphere(); root.add(t);
}
const H0 = HALF;
function buildGrass(root, r, n, onPath, clear) {
  const g = mergeGeometries([0, 1.05, 2.1].map(a => new THREE.PlaneGeometry(1, .5).translate(0, .25, 0).rotateY(a))); { const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); }
  const me = new THREE.InstancedMesh(g, oneNormal(windy(new THREE.MeshStandardMaterial({ map: T.grassCard(), alphaTest: .4, side: THREE.DoubleSide, roughness: 1 }), .02)), n), m = new THREE.Matrix4(), c = new THREE.Color(); let i = 0;
  while (i < n) { const e = r() < .3, x = e ? 119 + r() * 41 : -30 + r() * 109, z = e ? -150 + r() * 300 : 51 + r() * 100; if (!e && (onPath(x, z) || clear.some(([a, b, q]) => Math.hypot(x - a, z - b) < q - 2))) continue; const s = .6 + r() * .7; m.makeRotationY(r() * 6).scale(new THREE.Vector3(s, s * (.7 + r() * .6), s)).setPosition(x, .04, z); me.setMatrixAt(i, m); me.setColorAt(i++, c.setHSL(.18 + r() * .06, .3, .7 + r() * .25)); }
  me.receiveShadow = true; me.computeBoundingSphere(); root.add(me); W.grass = me;
}
