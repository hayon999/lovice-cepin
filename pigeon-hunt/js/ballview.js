// Slika runde „Pigeon football”: okrugli teren s golovima i natpisima, ograda oko njega i golub pretvoren u loptu s glavom svog igrača.
import * as THREE from "three";
import { BALL, clamp, lerp, damp } from "./config.js";
import { isBall, goalAt, aim, up } from "./ball.js";
import { BR } from "./sim.js";
import { play } from "./audio.js";

const TAU = 6.2832, R = BALL.R, D0 = R + .55, Y = new THREE.Vector3(0, 1, 0), GREEN = "#57c785", DARK = "#0f2b23", CREAM = "#f6efdc", RED = "#e5533d", PAL = ["#8fc7ff", "#e3b3ff", "#ffbd8f", "#b8f0d0"];
let sc = null, T = null, B = null; export const initBall = s => { sc = s; };
const see = { me: null, bird: false }; // čijim očima se gleda: moje tijelo (u isječku nitko)
export const ballSee = (me, bird) => { see.me = me; see.bird = bird; };
const cvs = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }, tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// koža lopte: svijetli šesterokuti i tamni peterokuti, kao na pravoj lopti
function skin() {
  const f = (1 + Math.sqrt(5)) / 2, g = 1 / f, Q = [], add = (x, y, z, h) => { const l = Math.hypot(x, y, z) * h; Q.push([x / l, y / l, z / l]); }; for (const a of [-1, 1]) for (const b of [-f, f]) { add(0, a, b, 2.32744); add(a, b, 0, 2.32744); add(b, 0, a, 2.32744); } const n5 = Q.length;
  for (const a of [-1, 1]) for (const b of [-1, 1]) { add(a * g, 0, b * f, 2.26728); add(0, b * f, a * g, 2.26728); add(b * f, a * g, 0, 2.26728); for (const c of [-1, 1]) add(a, b, c, 2.26728); }
  const W = 640, H = 320, [c, x] = cvs(W, H), I = x.createImageData(W, H), P = I.data; for (let j = 0; j < H; j++) { const v = (j + .5) / H * Math.PI, sv = Math.sin(v), py = Math.cos(v); for (let i = 0; i < W; i++) { const u = (i + .5) / W * TAU, px = -Math.cos(u) * sv, pz = Math.sin(u) * sv; let a = -9, b = -9, k = 0; for (let q = 0; q < Q.length; q++) { const d = px * Q[q][0] + py * Q[q][1] + pz * Q[q][2]; if (d > a) { b = a; a = d; k = q; } else if (d > b) b = d; }
    const s = clamp((a - b) / .0085, 0, 1), n = (Math.sin(i * .9 + j * .31) + Math.sin(j * 1.7 - i * .23)) * 2.5, C = k < n5 ? [46, 58, 70] : [238, 239, 234], o = (j * W + i) * 4; for (let q = 0; q < 3; q++) P[o + q] = lerp([118, 126, 130][q], C[q] + n, s); P[o + 3] = 255; } } x.putImageData(I, 0, 0); return tex(c);
}
// travnjak: pokošeni krugovi, bijele crte, sredina i prostor pred svakim golom
const lawns = {}; function lawn(n) {
  if (lawns[n]) return lawns[n]; const N = 1024, [c, x] = cvs(N, N), k = N / 2 / D0, m = N / 2; for (let i = 0, w = D0 / 8; i < 8; i++) { x.fillStyle = i % 2 ? "#5c9a55" : "#4f8b4a"; x.beginPath(); x.arc(m, m, (D0 - i * w) * k, 0, 7); x.fill(); } for (let i = 0; i < 9000; i++) { x.fillStyle = i % 2 ? "rgba(20,60,24,.13)" : "rgba(220,240,180,.09)"; x.fillRect(Math.random() * N, Math.random() * N, 2, 5); }
  x.strokeStyle = "#f3f5ea"; x.lineWidth = .13 * k; const ring = (X, Z, r) => { x.beginPath(); x.arc(m + X * k, m + Z * k, r * k, 0, 7); x.stroke(); }; ring(0, 0, R); ring(0, 0, 1.55); x.fillStyle = "#f3f5ea"; x.beginPath(); x.arc(m, m, .17 * k, 0, 7); x.fill();
  x.save(); x.beginPath(); x.arc(m, m, R * k, 0, 7); x.clip(); for (let i = 0; i < n; i++) { const a = local(i, n); ring(Math.cos(a) * R, Math.sin(a) * R, 2.45); } x.restore(); return lawns[n] = tex(c);
}
const local = (i, n) => -Math.PI / 2 + (n === 2 ? .5 : n === 4 ? i / n + .125 : i / n) * TAU + (n === 2 ? i * Math.PI : 0); // kut gola na terenu; gore je dalje od kamere
// niska ograda od gola do gola; na njoj piše kako se igra zove
let boardT = null; function boards(n) {
  if (!boardT) { const [c, x] = cvs(1024, 64); x.fillStyle = DARK; x.fillRect(0, 0, 1024, 64); x.font = '800 50px "Barlow Condensed","Arial Narrow",Arial'; x.textBaseline = "middle"; x.fillStyle = CREAM; let X = 26; for (const [t, f] of [["PIGEON HUNT", CREAM], ["COO!", "#f7c42e"], ["PIGEON HUNT", CREAM], ["NO BREAD ON THE PITCH", GREEN]]) { x.fillStyle = f; x.fillText(t, X, 35); X += x.measureText(t).width + 46; } boardT = tex(c); boardT.wrapS = THREE.RepeatWrapping; }
  const P = [], U = [], I = [], g0 = Math.asin((BALL.gw + .14) / R), h = .5; for (let i = 0; i < n; i++) { const a = local(i, n) + g0, b = local(i, n) + TAU / n - g0, m = 26; for (let q = 0; q <= m; q++) { const w = a + (b - a) * q / m, x = Math.cos(w) * (R + .06), z = Math.sin(w) * (R + .06), u = (w - a) * R / 7.2, o = P.length / 3; P.push(x, 0, z, x, h, z); U.push(u, 0, u, 1); if (q) I.push(o - 2, o, o - 1, o - 1, o, o + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const net = () => { const [c, x] = cvs(64, 64); x.strokeStyle = "#ffffff"; x.lineWidth = 5; x.strokeRect(0, 0, 64, 64); const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, alphaMap: t, transparent: true, alphaTest: .3, side: THREE.DoubleSide, roughness: .8, opacity: .85 }); };
function goal(nm) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: CREAM, roughness: .35, emissive: CREAM, emissiveIntensity: .12 }), w = BALL.gw + .07, h = BALL.gh, d = BALL.gd, bar = (l, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, l, 14), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); }; bar(h, 0, h / 2, w); bar(h, 0, h / 2, -w); bar(w * 2 + .15, 0, h, 0, Math.PI / 2);
  const P = [0, h, -w, 0, h, w, d, .02, -w, d, .02, w, /* bokovi */ 0, h, w, 0, 0, w, d, .02, w, 0, h, -w, 0, 0, -w, d, .02, -w], U = [0, 0, 9, 0, 0, 7, 9, 7, 0, 6, 0, 0, 4, 0, 0, 6, 0, 0, 4, 0], q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); q.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); q.setIndex([0, 2, 1, 1, 2, 3, 4, 6, 5, 7, 8, 9]); q.computeVertexNormals(); g.n = new THREE.Mesh(q, nm); g.add(g.n);
  Object.assign(g, tag()); g.m = m; return g;
}
const tag = () => { const [c, x] = cvs(512, 128), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c), transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false })); s.renderOrder = 5; s.visible = false; sc.add(s); return { x, s }; };
function label(g, t, bg, fg) { const k = t + bg; if (g.k === k) return; g.k = k; const x = g.x; x.clearRect(0, 0, 512, 128); x.font = '800 92px "Barlow Condensed","Arial Narrow",Arial'; const w = Math.min(492, x.measureText(t).width + 56); x.fillStyle = bg; x.beginPath(); x.roundRect(256 - w / 2, 8, w, 112, 26); x.fill(); x.lineWidth = 7; x.strokeStyle = fg; x.stroke(); x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, 256, 69, w - 34); g.s.material.map.needsUpdate = true; }
// strelica na travi: kamo bi lopta otišla da sad udarim
function arrowG() { const s = new THREE.Shape(); s.moveTo(.75, -.17); s.lineTo(2.1, -.17); s.lineTo(2.1, -.46); s.lineTo(3, 0); s.lineTo(2.1, .46); s.lineTo(2.1, .17); s.lineTo(.75, .17); s.closePath(); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); }
function make() {
  T = new THREE.Group(); const nm = net(), flat = (g, m, y) => { const o = new THREE.Mesh(g, m); o.position.y = y; T.add(o); return o; }; T.d = flat(new THREE.CircleGeometry(D0, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: .95, polygonOffset: true, polygonOffsetFactor: -3 }), .035); T.d.receiveShadow = true;
  T.b = flat(new THREE.BufferGeometry(), null, 0); T.b.castShadow = true; T.g = [0, 1, 2, 3].map(() => { const g = goal(nm); T.add(g); return g; }); T.l = [0, 1, 2, 3].map(tag); const G = (c, o = .95) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6 });
  T.r = new THREE.Group(); T.q = [0, 1, 2, 3].map(() => { const o = new THREE.Mesh(new THREE.RingGeometry(.5, .68, 40).rotateX(-Math.PI / 2), G(GREEN)); T.r.add(o); return o; }); T.a = new THREE.Mesh(arrowG(), G(GREEN, .9)); sc.add(T, T.r, T.a);
}
const colOf = (S, i) => { const G = S.hot.g; if (see.bird && !S.clip) return RED; if (!S.clip && G[i].id === see.me) return GREEN; let j = 0; for (let q = 0; q < i; q++) if (S.clip || G[q].id !== see.me) j++; return PAL[j % 4]; };
const hide = () => { if (!T) return; T.visible = T.r.visible = T.a.visible = false; for (const g of [...T.g, ...T.l]) g.s.visible = false; };
const grow = s => s <= 0 ? 0 : 1 - Math.exp(-s * 5) * Math.cos(s * 11);
// cam: kamera; P: tijela lovaca { id: { x, y, z, yaw } }; b: lopta
export function ballView(t, S, cam, P, b) {
  const A = isBall(S) && !S.scene ? S.ln : null; if (!A) return hide(); if (!T) make(); const Q = S.hot, n = Q.g.length, k = grow(S.t - Q.t0 - .15); T.visible = k > .01; T.position.set(A.x, A.y, A.z); T.rotation.y = A.a; T.scale.set(Math.max(.01, k), 1, Math.max(.01, k)); if (T.n !== n) { T.n = n; T.d.material.map = lawn(n); T.d.material.needsUpdate = true; T.b.geometry.dispose(); T.b.geometry = boards(n); T.b.material ??= new THREE.MeshStandardMaterial({ map: boardT, side: THREE.DoubleSide, roughness: .7 }); if (!T.b.material.map) T.b.material = new THREE.MeshStandardMaterial({ map: boardT, side: THREE.DoubleSide, roughness: .7 }); }
  T.g.forEach((g, i) => { const q = Q.g[i]; g.visible = !!q; g.s.visible = !!q && k > .6; if (!q) return; const a = local(i, n), mine = q.id === see.me && !S.clip, hit = Q.end && Q.w === q.id, e = hit ? S.t - Q.u : 0, wob = hit ? Math.exp(-e * 2.6) * Math.sin(e * 26) : 0; g.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); g.rotation.y = -a; const c = colOf(S, i); if (g.kc !== c) { g.kc = c; g.m.color.set(c); g.m.emissive.set(c); g.m.emissiveIntensity = .4; } g.n.scale.x = 1 + wob * .35;
    label(g, mine ? "YOUR GOAL" : see.bird && !S.clip ? "KEEP OUT" : q.n.slice(0, 11).toUpperCase(), c, DARK); const w = goalAt(S, q, R + .25), d = Math.hypot(cam.x - w.x, cam.y - A.y - 2.6, cam.z - w.z), z = clamp(d * .045, .5, 1.5) * (hit ? 1 + .35 * Math.exp(-e * 3) + Math.sin(t * 14) * .06 : mine ? 1 + Math.sin(t * 4) * .035 : 1); g.s.position.set(w.x, A.y + BALL.gh + .3 + z * .55, w.z); g.s.scale.set(z * 4, z, 1); if (S.clip && d < 7) g.s.visible = false; });
  T.r.visible = k > .6; T.q.forEach((r, i) => { const q = Q.g[i], h = q && P[q.id], l = T.l[i], mine = q && q.id === see.me && !S.clip; r.visible = l.s.visible = !!h && k > .6; if (!h) return; const c = colOf(S, i), s = mine ? 1.12 + Math.sin(t * 6) * .07 : .85; r.material.color.set(c); r.position.set(h.x, A.y + .07, h.z); r.scale.set(s, 1, s); label(l, mine ? "YOU" : q.n.slice(0, 11).toUpperCase(), c, DARK); const d = Math.hypot(cam.x - h.x, cam.y - h.y - 2.4, cam.z - h.z), z = clamp(d * .027, .3, .85) * (mine ? 1.12 : 1); l.s.position.set(h.x, h.y + 2.2 + z * .4, h.z); l.s.scale.set(z * 4, z, 1); });
  const p = !S.clip && see.me && !see.bird ? P[see.me] : null, on = p && !Q.end, w = on && Q.f === 1 && b ? aim(S, p, b, see.me) : null; T.a.visible = !!w; if (w) { T.a.position.set(b.x, A.y + .08, b.z); T.a.rotation.y = -w.a; T.a.material.color.set(w.own ? GREEN : "#ffffff"); T.a.scale.setScalar(1 + Math.sin(t * 12) * .06); }
}
// lopta: tijelo je golublje (rep, krila i noge), a gore viri glava igrača. Kotrlja se koliko se i pomakne, a kad stane, uspravi se i pogleda u kameru
const FE = .78, F0 = new THREE.Vector3(0, Math.sin(FE), Math.cos(FE)), AX = new THREE.Vector3(), DQ = new THREE.Quaternion(), TQ = new THREE.Quaternion(), UP = new THREE.Vector3();
function makeB(geo, mats) {
  B = new THREE.Group(); B.o = new THREE.Group(); B.add(B.o); B.q = new THREE.Quaternion(); const M = (g, m, p = B.o) => { const o = new THREE.Mesh(g, m); o.castShadow = true; p.add(o); return o; }, r = BALL.r; M(new THREE.SphereGeometry(r, 44, 30), new THREE.MeshStandardMaterial({ map: skin(), roughness: .48 })).receiveShadow = true;
  const tail = new THREE.Group(); tail.position.set(0, .1, -r * .93); tail.rotation.x = .5; tail.scale.setScalar(2.5); M(geo.tail, mats.feat, tail); B.o.add(tail); B.w = [1, -1].map(s => { const w = new THREE.Group(); w.position.set(s * r * .9, .12, -.05); w.scale.setScalar(1.55); M(s > 0 ? geo.inner : geo.innerL, mats.feat, w); const o = new THREE.Group(); o.position.set(s * .285, .004, .01); M(s > 0 ? geo.outer : geo.outerL, mats.feat, o); w.add(o); w.o = o; w.s = s; B.o.add(w); return w; });
  for (const s of [1, -1]) { const l = new THREE.Group(); l.position.set(s * .24, -r * .78, .34); l.rotation.x = -.55; l.scale.setScalar(3); M(geo.leg, mats.bits, l); B.o.add(l); } B.h = new THREE.Group(); B.h.position.copy(F0).multiplyScalar(r - .1); B.h.rotation.x = -FE; B.o.add(B.h); B.hk = ""; sc.add(B);
}
export const ballOff = () => { if (B) { B.visible = false; B.on = 0; } };
export const ballTop = v => B && B.visible ? v.copy(F0).multiplyScalar(BALL.r + .35).applyQuaternion(B.o.quaternion).add(B.position) : null;
// v: gdje se vidi; hk: ključ glave, head: napravi je; q: položaj iz isječka. Vraća kut za snimku
export function ballBody(dt, t, S, v, bird, hk, head, q, alpha = 1) {
  if (!B) makeB(bird.geo(), bird.mats); const A = S.ln, r = BALL.r; if (B.hk !== hk) { B.hk = hk; B.h.clear(); const h = head(); if (h) { h.scale.setScalar(4.5); h.position.y = -.135 * 4.5; B.h.add(h); } }
  const y0 = v.y - BR, dx = v.x - (B.lx ?? v.x), dz = v.z - (B.lz ?? v.z), d = Math.hypot(dx, dz), k = grow((S.t - S.hot.t0 - .75) * 1.5), h = Math.max(0, y0 - A.y); if (q) B.q.fromArray(q); else if (!B.on || d > 2.5) B.q.setFromAxisAngle(Y, A.a); else { if (d > 1e-5) B.q.premultiply(DQ.setFromAxisAngle(AX.set(dz / d, 0, -dx / d), d / r)); const s = d / Math.max(dt, .001); if (s < 2.2) B.q.slerp(TQ.setFromAxisAngle(Y, A.a), damp(6.5 * (1 - s / 2.2), dt)); } B.lx = v.x; B.lz = v.z; B.on = 1; B.visible = k > .02;
  UP.copy(F0).applyQuaternion(B.q); const dn = clamp((-UP.y - .3) / .7, 0, 1), lift = dn * .3 * (1 - clamp(h / .5, 0, 1)); B.sv = (B.sv || 0) + (-420 * (B.sq || 0) - 17 * (B.sv || 0)) * Math.min(dt, .03); B.sq = clamp((B.sq || 0) + B.sv * Math.min(dt, .03), -.38, .3); if (h < .02 && B.lh > .12) B.sv -= 5; B.lh = h; B.position.set(v.x, y0 + r * Math.max(.05, k) * (1 + Math.min(0, B.sq)) + lift, v.z); B.scale.set(k * (1 - B.sq * .5), k * (1 + B.sq), k * (1 - B.sq * .5)); B.o.quaternion.copy(B.q); B.h.scale.set(1 + dn * .18, 1 + dn * .18, 1 - dn * .5);
  const f = h > .15 ? 1 : clamp(d / Math.max(dt, .001) / 9, .12, .8); B.fl = (B.fl || 0) + dt * (9 + f * 26); for (const w of B.w) { w.rotation.z = w.s * (.25 + Math.sin(B.fl) * .75 * f); w.o.rotation.z = w.s * Math.sin(B.fl - .8) * .7 * f; } if (alpha < 1) B.visible = false; return [B.q.x, B.q.y, B.q.z, B.q.w].map(a => Math.round(a * 1000) / 1000);
}
export const ballHit = p => { if (B) { B.sv = -9 * p; } };
