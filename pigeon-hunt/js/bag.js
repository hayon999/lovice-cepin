// Papirnata vrećica s nacrtanim licem: pobjednik crta, zadnji je nosi u idućem meču.
// Crtež je kratak tekst: za svaki potez znak boje (0 do 3), pa po dva znaka za točku na mreži 64 × 64, pa točka. Tako stane u stanje igre i u svaku sobu.
// Cijela stvar na glavi ima ključ "@tko je crtao|tko nosi:crtež", pa putuje istim putem kao i svaka kapa.
import * as THREE from "three";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js";
export const N = 64, MAX = 1200, INK = ["#1f1b18", "#d8402c", "#2b66b8", "#fffdf6"], RATIO = 6 / 7;
const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export const isBag = k => typeof k === "string" && k[0] === "@";
export const cleanD = d => typeof d === "string" && d.length <= MAX && /^(?:[0-3](?:[\w-]{2})+\.)*$/.test(d) ? d : "";
const nm = t => String(t || "").replace(/[|:@]/g, "").slice(0, 14);
export const bagKey = (by, who, d) => `@${nm(by)}|${nm(who)}:${cleanD(d)}`;
export const parseKey = k => { const i = k.lastIndexOf(":"), [by = "", who = ""] = k.slice(1, i).split("|"); return { by, who, d: k.slice(i + 1) }; };
export const packD = L => { let o = ""; for (const s of L) { const q = s.c + s.p.map(([x, y]) => A[x] + A[y]).join("") + "."; if (o.length + q.length > MAX) break; o += q; } return o; };
export const strokes = d => d.split(".").filter(Boolean).map(q => ({ c: +q[0], p: (q.slice(1).match(/../g) || []).map(v => [A.indexOf(v[0]), A.indexOf(v[1])]) }));
export const points = d => strokes(d).reduce((a, s) => a + s.p.length, 0);

// ---------------- crtanje ----------------
// n: koliko je točaka već povučeno (crtež koji nastaje pred očima); vraća gdje je vrh flomastera
export function sketch(x, d, X, Y, w, h, n = 1e9, z = 1) {
  let tip = null; x.save(); x.lineCap = x.lineJoin = "round"; const P = q => [X + (q[0] + .5) / N * w, Y + (q[1] + .5) / N * h];
  for (const s of strokes(d)) { if (n <= 0) break; const L = s.p.slice(0, Math.max(1, Math.ceil(n))).map(P), Z = L[L.length - 1]; n -= s.p.length; x.strokeStyle = x.fillStyle = INK[s.c]; x.lineWidth = w * .05 * z; x.beginPath(); x.moveTo(...L[0]);
    if (L.length < 2) x.lineTo(L[0][0] + .1, L[0][1]); else { for (let i = 1; i < L.length - 1; i++) x.quadraticCurveTo(L[i][0], L[i][1], (L[i][0] + L[i + 1][0]) / 2, (L[i][1] + L[i + 1][1]) / 2); x.lineTo(...Z); } x.stroke(); tip = { x: Z[0], y: Z[1], c: s.c }; }
  x.restore(); return tip;
}
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// smeđi papir s naborima; k: 0 lice, 1 leđa, 2 bok
export function paper(x, X, Y, w, h, k = 0) {
  const R = rnd(11 + k * 7); x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.fillStyle = k === 2 ? "#b98f58" : "#cda468"; x.fillRect(X, Y, w, h);
  for (let i = 0; i < 26; i++) { const a = X + R() * w, b = Y + R() * h, r = (.12 + R() * .3) * w, g = x.createRadialGradient(a, b, 0, a, b, r), c = R() < .5 ? "255,226,170" : "96,62,24"; g.addColorStop(0, `rgba(${c},.13)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(X, Y, w, h); }
  x.lineWidth = w * .006; for (let i = 0; i < 15; i++) { const a = X + R() * w, b = Y + R() * h, u = (R() - .5) * w * .5, v = (R() - .5) * h * .26; x.strokeStyle = `rgba(92,58,22,${.1 + R() * .16})`; x.beginPath(); x.moveTo(a, b); x.lineTo(a + u, b + v); x.stroke(); x.strokeStyle = "rgba(255,232,184,.2)"; x.beginPath(); x.moveTo(a, b + w * .008); x.lineTo(a + u, b + v + w * .008); x.stroke(); }
  if (k === 2) { x.strokeStyle = "rgba(70,42,14,.5)"; x.lineWidth = w * .02; x.beginPath(); x.moveTo(X + w / 2, Y); x.lineTo(X + w / 2, Y + h); x.stroke(); }
  const e = x.createLinearGradient(X, 0, X + w, 0); e.addColorStop(0, "rgba(80,48,16,.4)"); e.addColorStop(.07, "rgba(80,48,16,0)"); e.addColorStop(.93, "rgba(80,48,16,0)"); e.addColorStop(1, "rgba(80,48,16,.4)"); x.fillStyle = e; x.fillRect(X, Y, w, h); x.restore();
}
const W = 288, H = 336, MX = .06, MW = .88, MY = .06, MH = .84; // jedna strana slike i dio po kojem se crta
let blank = null; const base = () => { if (!blank) { blank = document.createElement("canvas"); blank.width = W * 3; blank.height = H; const x = blank.getContext("2d"); for (const k of [0, 1, 2]) paper(x, W * k, 0, W, H, k); } return blank; };
function print(c, k, n = 1e9) {
  const { by, who, d } = parseKey(k), x = c.getContext("2d"); x.drawImage(base(), 0, 0); const tip = sketch(x, d, W * MX, H * MY, W * MW, H * MH, n);
  x.save(); x.translate(W * 1.5, H * .5); x.rotate(-.07); x.textAlign = "center"; x.fillStyle = INK[0]; const T = (t, s, y) => { let z = s; do { x.font = `800 ${z}px "Barlow Condensed","Arial Narrow",sans-serif`; z -= 4; } while (z > 18 && x.measureText(t).width > W * .84); x.fillText(t, 0, y); }; if (who) T(who.toUpperCase(), 92, 12); if (by) T(`drawn by ${by}`, 44, 64); x.restore(); return tip && { x: (tip.x / W - MX) / MW * N - .5, y: (tip.y / H - MY) / MH * N - .5, c: tip.c };
}
const tex = new Map(), mats = new Map();
export function bagTex(k) { let o = tex.get(k); if (!o) { const c = document.createElement("canvas"); c.width = W * 3; c.height = H; print(c, k); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex.set(k, o = { c, t }); } return o.t; }
// w: "h" lovac (postane proziran pred nišanom), "p" golub
export function bagMat(k, w = "p") { const q = w + k; let m = mats.get(q); if (!m) mats.set(q, m = new THREE.MeshStandardMaterial({ map: bagTex(k), roughness: .94, side: THREE.DoubleSide })); return m; }
// crtež koji upravo nastaje: isti ključ, a slika se mijenja
export const LIVE = "@live|:"; export function live(by, who, d, n) { bagTex(LIVE); const o = tex.get(LIVE), t = print(o.c, bagKey(by, who, d), n); o.t.needsUpdate = true; return t; }
const pics = new Map();
export function icon(k) { let u = pics.get(k); if (!u) { const c = document.createElement("canvas"), x = c.getContext("2d"), w = c.width = 60, h = c.height = 70; x.drawImage(base(), 0, 0, W, H, 0, 0, w, h); sketch(x, parseKey(k).d, w * MX, h * MY, w * MW, h * MH, 1e9, 1.5); pics.set(k, u = c.toDataURL()); } return u; }
// stari crteži se bacaju, ostaju samo oni koji se još nose
export function keep(L) { for (const [k, o] of tex) if (k !== LIVE && !L.includes(k)) { o.t.dispose(); tex.delete(k); for (const w of ["h", "p"]) { mats.get(w + k)?.dispose(); mats.delete(w + k); } } }

// ---------------- oblik ----------------
// prostor je kost glave: 0 je vrh vrata, z naprijed. Pokrije glavu zajedno sa šeširom koji je ispod.
export const TOP = .315; let geo = null;
export function bagGeo() {
  if (geo) return geo; const B = -.125, hw = t => .186 - .012 * t, hd = t => .2 - .012 * t, cr = (x, y, z) => .0085 * (Math.sin(x * 41 + y * 23 + 1) * Math.cos(z * 33 - y * 19) + .6 * Math.sin(y * 47 + x * 17 - z * 29)), G = [];
  const grid = (nx, ny, f, u0, u1) => { const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = p.getX(i) + .5, b = p.getY(i) + .5; let [x, y, z] = f(a, b); const c = cr(x, y, z), l = Math.hypot(x, z) || 1; p.setXYZ(i, x + x / l * c, y + c * .5, z + z / l * c); uv.setXY(i, u0 + (u1 - u0) * a, b); } G.push(g.toNonIndexed()); };
  const zig = (a, b) => b < .001 ? (Math.round(a * 12) % 2 ? .014 : -.004) : 0, y = (a, b) => B + (TOP - B) * b + zig(a, b), k = 1 / 3, e = .004;
  grid(12, 7, (a, b) => [(a * 2 - 1) * hw(b), y(a, b), hd(b)], e, k - e); grid(12, 7, (a, b) => [(1 - a * 2) * hw(b), y(a, b), -hd(b)], k + e, 2 * k - e);
  grid(12, 7, (a, b) => [hw(b), y(a, b), (1 - a * 2) * hd(b)], 2 * k + e, 1 - e); grid(12, 7, (a, b) => [-hw(b), y(a, b), (a * 2 - 1) * hd(b)], 2 * k + e, 1 - e); grid(6, 6, (a, b) => [(a * 2 - 1) * hw(1), TOP, (1 - b * 2) * hd(1)], 2 * k + e, 1 - e);
  geo = mergeGeometries(G); geo.computeVertexNormals(); return geo;
}

// prednja strana: točka mreže u prostor glave (dz: koliko ispred papira) i zraka u prostoru glave u točku mreže
const B0 = -.125, HW = b => .186 - .012 * b, HZ = b => .2 - .012 * b;
export function spot(gx, gy, dz = 0, o = new THREE.Vector3()) { const a = MX + (gx + .5) / N * MW, b = 1 - MY - (gy + .5) / N * MH; return o.set((a * 2 - 1) * HW(b), B0 + (TOP - B0) * b, HZ(b) + dz); }
export function gridAt(o, d) { const q = .012 / (TOP - B0), k = d.z + q * d.y; if (k > -1e-4) return null; const t = (.2 - q * (o.y - B0) - o.z) / k, y = o.y + d.y * t, b = (y - B0) / (TOP - B0), a = ((o.x + d.x * t) / HW(clamp01(b)) + 1) / 2; return [(a - MX) / MW * N - .5, (1 - b - MY) / MH * N - .5]; }
const clamp01 = v => Math.max(0, Math.min(1, v));

// ---------------- čime računalo šara po gubitniku ----------------
const cir = (x, y, r, a0 = 0, a1 = 6.6, ry = r, n = Math.max(6, Math.round(r * 1.6))) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * r, y + Math.sin(a) * ry]; });
const dot = (x, y, r = 1.3) => cir(x, y, r, 0, 6.6, r, 5), mir = L => L.map(([x, y]) => [64 - x, y]), scr = (x, y, w, h, n = 6) => Array.from({ length: n * 2 }, (_, i) => [x + (i % 2 ? w : 0), y + h * i / (n * 2 - 1)]);
const both = (c, L) => [[c, L], [c, mir(L)]];
const DO = [
  // zbunjeni: jedno oko veće, jezik vani
  () => [[0, cir(20, 24, 10)], [0, dot(24, 28, 1.8)], [0, cir(46, 22, 6)], [0, dot(43, 19)], [0, [[14, 45], [24, 49], [36, 50], [50, 43]]], [1, [[31, 50], [31, 57], [36, 61], [42, 57], [42, 48]]], [0, [[30, 9], [27, 1]]], [0, [[34, 8], [35, 0]]], [0, [[38, 9], [43, 3]]]],
  // jedna obrva
  () => [[0, [[7, 17], [20, 22], [32, 27], [44, 22], [57, 17]]], [0, [[8, 13], [20, 18], [32, 23], [44, 18], [56, 13]]], [0, dot(20, 31, 2)], [0, dot(44, 31, 2)], [0, [[32, 30], [26, 43], [36, 44]]], [0, cir(32, 62, 14, 3.7, 5.75)], [0, [[14, 47]]], [0, [[18, 52]]], [0, [[12, 53]]], [0, [[50, 47]]], [0, [[46, 52]]], [0, [[52, 53]]]],
  // gospodin s monoklom
  () => [[0, cir(44, 23, 9)], [0, dot(44, 24, 1.8)], [0, [[52, 28], [56, 40], [52, 53]]], [0, dot(19, 25, 2)], [0, [[11, 15], [18, 10], [27, 13]]], ...both(0, [[32, 41], [26, 38], [18, 42], [10, 41], [6, 35], [10, 31], [14, 35]]), [0, [[27, 51], [37, 51]]]],
  // vampir
  () => [[0, [[3, 17], [14, 5], [32, 19], [50, 5], [61, 17]]], ...both(0, [[10, 23], [25, 29]]), [1, dot(18, 34, 2.2)], [1, dot(46, 34, 2.2)], [0, [[11, 46], [22, 50], [32, 52], [42, 50], [53, 46]]], ...both(0, [[20, 50], [23, 59], [27, 52]])],
  // jedno oko
  () => [[0, cir(32, 27, 16)], [2, cir(32, 29, 5)], [0, dot(32, 29, 1.6)], [0, [[32, 11], [32, 3]]], ...both(0, [[22, 14], [17, 7]]), ...both(0, [[15, 21], [8, 16]]), [0, [[22, 52], [28, 56], [36, 56], [42, 52]]]],
  // zavodnica
  () => [...both(0, cir(17, 22, 8, .15, 3)), ...both(0, [[11, 28], [8, 33]]), ...both(0, [[17, 30], [17, 36]]), ...both(0, [[23, 28], [26, 33]]), [1, [[20, 47], [26, 42], [32, 46], [38, 42], [44, 47], [38, 53], [32, 55], [26, 53], [20, 47], [32, 49], [44, 47]]], [1, cir(8, 43, 3)], [1, cir(56, 43, 3)], [0, dot(49, 55, .8)]],
  // gusar
  () => [[0, scr(36, 17, 17, 14, 6)], [0, [[3, 8], [20, 14], [37, 18]]], [0, [[53, 18], [62, 13]]], [0, cir(18, 25, 6.5)], [0, dot(20, 26, 1.5)], [0, [[12, 44], [26, 50], [42, 48], [52, 42]]], [0, [[27, 50], [27, 56], [33, 56], [33, 49]]], [1, [[7, 33], [13, 45]]], [1, [[6, 41], [13, 36]]]],
  // plače
  () => [...both(0, cir(17, 26, 8, 3.4, 6)), ...both(2, [[12, 28], [11, 38], [13, 47], [11, 58]]), ...both(2, [[20, 28], [21, 38], [19, 47], [20, 57]]), [0, cir(32, 47, 9, 0, 6.6, 9)], [1, [[27, 52], [32, 49], [37, 52]]], ...both(0, [[8, 17], [22, 12]])],
  // robot
  () => [[0, [[12, 17], [26, 17], [26, 31], [12, 31], [12, 17]]], [0, [[38, 17], [52, 17], [52, 31], [38, 31], [38, 17]]], [1, dot(19, 24, 2)], [1, dot(45, 24, 2)], [0, [[14, 43], [50, 43], [50, 55], [14, 55], [14, 43]]], [0, [[23, 43], [23, 55]]], [0, [[32, 43], [32, 55]]], [0, [[41, 43], [41, 55]]], [0, [[32, 12], [32, 4]]], [1, dot(32, 3, 1.6)]],
  // mačka
  () => [...both(0, [[5, 17], [9, 2], [22, 10]]), ...both(0, cir(18, 27, 7)), ...both(0, [[18, 23], [18, 31]]), [1, [[28, 38], [36, 38], [32, 43], [28, 38]]], [0, [[20, 47], [26, 51], [32, 44], [38, 51], [44, 47]]], ...both(0, [[2, 38], [15, 41]]), ...both(0, [[2, 47], [15, 46]])],
  // sunčane naočale
  () => [...both(0, scr(8, 20, 19, 13, 7)), [0, [[4, 19], [32, 22], [60, 19]]], [0, [[22, 49], [34, 52], [48, 44]]], [0, [[48, 41], [51, 47]]], [0, [[30, 59], [34, 59]]]],
  // golub
  () => [...both(1, cir(16, 24, 8)), [0, dot(18, 24, 1.8)], [0, dot(46, 24, 1.8)], [0, [[23, 37], [32, 33], [41, 37], [32, 54], [23, 37]]], [0, [[23, 37], [32, 41], [41, 37]]], [3, dot(29, 35, 1)], [3, dot(35, 35, 1)]],
  // preveliki osmijeh
  () => [...both(0, cir(17, 25, 7, 3.3, 6.1)), [0, [[8, 39], [32, 44], [56, 39], [50, 53], [32, 60], [14, 53], [8, 39]]], [0, [[20, 42], [21, 57]]], [0, [[32, 44], [32, 60]]], [0, [[44, 42], [43, 57]]], ...both(1, dot(6, 34, 1.6))],
  // bez riječi
  () => [[0, dot(19, 26, 2)], [0, dot(45, 26, 2)], [0, [[19, 47], [32, 47], [46, 46]]]]
];
export const DOODLES = DO.length;
export function doodle(i, seed = i * 7 + 3) { const R = rnd(seed + 5), J = () => (R() - .5) * 1.7; return packD(DO[(i % DO.length + DO.length) % DO.length]().map(([c, p]) => ({ c, p: p.map(([x, y]) => [Math.round(Math.max(0, Math.min(63, x + J()))), Math.round(Math.max(0, Math.min(63, y + J())))]) }))); }
