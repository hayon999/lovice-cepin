// Sve teksture nastaju u kodu (canvas), pa nema tuđih slika ni licenci.
import * as THREE from "three";
import { rng } from "./config.js";

export function canvas(w, h = w) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d", { willReadFrequently: true })]; }
let ANISO = 8;
export const setAniso = n => { ANISO = n; };
export function tex(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO; return t;
}
const GREY = Array.from({ length: 256 }, (_, v) => `rgb(${v},${v},${v})`); // boja koja se ponavlja kao isti tekst crta se brže
function speckle(g, w, h, n, r, alpha, a = 0, b = 255) {
  for (let i = 0; i < n; i++) { g.fillStyle = GREY[a + r() * (b - a) | 0]; g.globalAlpha = alpha * r(); const s = 1 + r() * 2.5; g.fillRect(r() * w, r() * h, s, s); }
  g.globalAlpha = 1;
}
function blotch(g, w, h, n, r, cols, alpha) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = (.04 + r() * .16) * w;
    for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, s);
      gr.addColorStop(0, cols[r() * cols.length | 0]); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = alpha; g.fillStyle = gr; g.fillRect(x + ox - s, y + oy - s, 2 * s, 2 * s);
    }
  }
  g.globalAlpha = 1;
}
// visinska slika u normal mapu
export function normalFrom(c, strength = 2) {
  const w = c.width, h = c.height, s = c.getContext("2d").getImageData(0, 0, w, h).data, [o, g] = canvas(w, h), im = g.createImageData(w, h), d = im.data;
  const k = strength / 255;
  for (let y = 0; y < h; y++) { const o0 = y * w, up = (y + 1) % h * w, dn = (y + h - 1) % h * w; for (let x = 0; x < w; x++) {
    const dx = (s[(o0 + (x ? x - 1 : w - 1)) * 4] - s[(o0 + (x + 1 < w ? x + 1 : 0)) * 4]) * k, dy = (s[(up + x) * 4] - s[(dn + x) * 4]) * k, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), i = (o0 + x) * 4;
    d[i] = (dx * l * .5 + .5) * 255; d[i + 1] = (dy * l * .5 + .5) * 255; d[i + 2] = (l * .5 + .5) * 255; d[i + 3] = 255;
  } }
  g.putImageData(im, 0, 0); return o;
}

// Pločica pročelja: 2 x 2 prozora na 6.4 x 6.4 m
export function facade(style, seed) {
  const S = 512, r = rng(seed), [c, g] = canvas(S), [ro, rg] = canvas(S), [he, hg] = canvas(S), [em, eg] = canvas(S);
  eg.fillStyle = "#000"; eg.fillRect(0, 0, S, S);
  g.fillStyle = "#efece6"; g.fillRect(0, 0, S, S); rg.fillStyle = "#0f0"; rg.fillStyle = "rgb(0,225,0)"; rg.fillRect(0, 0, S, S); hg.fillStyle = "#999"; hg.fillRect(0, 0, S, S);
  if (style === "cigla") {
    const bh = 12, bw = 32;
    g.fillStyle = "#d8d2c8"; g.fillRect(0, 0, S, S); hg.fillStyle = "#777"; hg.fillRect(0, 0, S, S);
    for (let y = 0; y * bh < S; y++) for (let x = -1; x * bw < S; x++) {
      const px = x * bw + (y % 2 ? bw / 2 : 0), v = 205 + r() * 50 | 0; g.fillStyle = `rgb(${v},${v - 10 - r() * 14 | 0},${v - 18 | 0})`; g.fillRect(px + 1, y * bh + 1, bw - 2, bh - 2);
      hg.fillStyle = `rgb(${150 + r() * 30 | 0},0,0)`; hg.fillRect(px + 1, y * bh + 1, bw - 2, bh - 2);
    }
  } else { blotch(g, S, S, 26, r, ["#cfc8bb", "#fffdf8", "#ddd3c2"], .35); speckle(g, S, S, 5000, r, .08); }
  if (style === "beton") for (let i = 0; i < 2; i++) { g.fillStyle = "rgba(90,88,84,.5)"; g.fillRect(0, i * 256 + 250, S, 3); g.fillRect(i * 256, 0, 2, S); hg.fillStyle = "#444"; hg.fillRect(0, i * 256 + 250, S, 3); hg.fillRect(i * 256, 0, 2, S); }
  for (let fy = 0; fy < 2; fy++) {
    if (style === "staklo") {
      for (let k = 0; k < 4; k++) win(k * 128 + 4, fy * 256 + 6, 120, 196, 1, false);
      g.fillStyle = "#8d949c"; g.fillRect(0, fy * 256 + 206, S, 46); hg.fillStyle = "#bbb"; hg.fillRect(0, fy * 256 + 206, S, 46); rg.fillStyle = "rgb(0,110,60)"; rg.fillRect(0, fy * 256 + 206, S, 46);
    } else for (let k = 0; k < 2; k++) {
      const wide = style === "beton" ? 168 : 112, x = k * 256 + 128 - wide / 2, y = fy * 256 + 52, h = 144;
      // okvir i klupčica
      if (style !== "beton") { g.fillStyle = "#fbf9f4"; g.fillRect(x - 13, y - 13, wide + 26, h + 24); hg.fillStyle = "#d0d0d0"; hg.fillRect(x - 13, y - 13, wide + 26, h + 24); g.fillStyle = "rgba(60,50,40,.25)"; g.fillRect(x - 13, y + h + 11, wide + 26, 7); }
      g.fillStyle = "#d9d4ca"; g.fillRect(x - 17, y + h + 2, wide + 34, 11); hg.fillStyle = "#f0f0f0"; hg.fillRect(x - 17, y + h + 2, wide + 34, 11);
      // tragovi kiše ispod klupčice
      const gr = g.createLinearGradient(0, y + h + 13, 0, y + h + 60); gr.addColorStop(0, "rgba(70,62,50,.22)"); gr.addColorStop(1, "rgba(70,62,50,0)"); g.fillStyle = gr; g.fillRect(x - 12, y + h + 13, wide + 24, 47);
      win(x, y, wide, h, style === "beton" ? 3 : 2, style === "zbuka" || style === "cigla");
      if (style === "zbuka" && r() < .6) for (const sx of [x - 13 - 40, x + wide + 13]) { // grilje
        g.fillStyle = "#5d7a6a"; g.fillRect(sx, y - 6, 40, h + 10); hg.fillStyle = "#ddd"; hg.fillRect(sx, y - 6, 40, h + 10);
        for (let q = 0; q < 17; q++) { g.fillStyle = "rgba(20,35,28,.5)"; g.fillRect(sx + 5, y + q * 9 - 2, 30, 3); hg.fillStyle = "#666"; hg.fillRect(sx + 5, y + q * 9 - 2, 30, 3); }
      }
    }
  }
  function win(x, y, w, h, panes, curtain) {
    const lit = r() < .5;
    const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, "#3c5468"); gr.addColorStop(.55, "#25323e"); gr.addColorStop(1, "#1b242c"); g.fillStyle = gr; g.fillRect(x, y, w, h);
    hg.fillStyle = "#333"; hg.fillRect(x, y, w, h); rg.fillStyle = "rgb(0,22,150)"; rg.fillRect(x, y, w, h);
    if (lit) { const e = eg.createLinearGradient(x, y, x, y + h); e.addColorStop(0, "#ffd089"); e.addColorStop(1, "#c87b34"); eg.fillStyle = e; eg.fillRect(x, y, w, h); }
    if (curtain) { const cw = w * (.16 + r() * .16), col = ["#b9aa90", "#9db0b5", "#b5938a", "#c9c3b2"][r() * 4 | 0]; g.globalAlpha = .75; g.fillStyle = col; g.fillRect(x, y, cw, h); g.fillRect(x + w - cw, y, cw, h); g.globalAlpha = 1; for (let q = 0; q < 5; q++) { g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(x + q * cw / 5, y, 2, h); g.fillRect(x + w - cw + q * cw / 5, y, 2, h); } }
    else if (r() < .5) { g.fillStyle = "rgba(200,198,188,.55)"; const bh = h * r() * .7; g.fillRect(x, y, w, bh); for (let q = 0; q < bh; q += 6) { g.fillStyle = "rgba(0,0,0,.15)"; g.fillRect(x, y + q, w, 2); } }
    // sjena uvučenog prozora
    const sh = g.createLinearGradient(0, y, 0, y + 22); sh.addColorStop(0, "rgba(0,0,0,.55)"); sh.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = sh; g.fillRect(x, y, w, 22);
    const fc = style === "staklo" ? "#5c646c" : style === "beton" ? "#4a4e52" : "#f4f1ea"; g.fillStyle = fc; const f = 6;
    const bars = [[x, y, w, f], [x, y + h - f, w, f], [x, y, f, h], [x + w - f, y, f, h]]; for (let p = 1; p < panes; p++) bars.push([x + w * p / panes - 3, y, 6, h]); if (style !== "staklo") bars.push([x, y + h * .3, w, 5]);
    for (const b of bars) { g.fillStyle = fc; g.fillRect(...b); hg.fillStyle = "#777"; hg.fillRect(...b); rg.fillStyle = "rgb(0,150,0)"; rg.fillRect(...b); if (lit) { eg.fillStyle = "#000"; eg.fillRect(...b); } }
  }
  return { map: tex(c), roughnessMap: tex(ro, { srgb: false }), metalnessMap: null, normalMap: tex(normalFrom(he, 3), { srgb: false }), emissiveMap: tex(em) };
}
// Prizemlje s izlozima: 6.4 x 4 m
export function shopfront(seed) {
  const W = 512, H = 320, r = rng(seed), [c, g] = canvas(W, H), [ro, rg] = canvas(W, H), [em, eg] = canvas(W, H);
  g.fillStyle = "#e6e0d5"; g.fillRect(0, 0, W, H); rg.fillStyle = "rgb(0,210,0)"; rg.fillRect(0, 0, W, H); eg.fillStyle = "#000"; eg.fillRect(0, 0, W, H);
  blotch(g, W, H, 12, r, ["#c9c0b0", "#fff"], .3); speckle(g, W, H, 2500, r, .08);
  g.fillStyle = "#77706a"; g.fillRect(0, H - 34, W, 34);
  const pane = (x, w, door) => {
    g.fillStyle = "#3b332c"; g.fillRect(x - 9, 74, w + 18, H - 74 - (door ? 4 : 34)); const y = 84, h = H - 84 - (door ? 8 : 48);
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, "#5d6a70"); gr.addColorStop(1, "#2a3034"); g.fillStyle = gr; g.fillRect(x, y, w, h); rg.fillStyle = "rgb(0,26,120)"; rg.fillRect(x, y, w, h);
    const e = eg.createLinearGradient(0, y, 0, y + h); e.addColorStop(0, "#ffdf9f"); e.addColorStop(1, "#8a5a2a"); eg.fillStyle = e; eg.fillRect(x, y, w, h);
    if (!door) { for (const q of [.42, .72]) { g.fillStyle = "#6e4f35"; g.fillRect(x, y + h * q, w, 5); for (let i = 0; i < 9; i++) { const s = 8 + r() * 12; g.fillStyle = `hsl(${r() * 60 + (r() < .3 ? 180 : 0)},${25 + r() * 25}%,${35 + r() * 35}%)`; g.fillRect(x + 4 + i * w / 9, y + h * q - s * 1.4, s, s * 1.4); } } g.fillStyle = "rgba(255,255,255,.07)"; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w * .5, y); g.lineTo(x + w * .75, y); g.lineTo(x + w * .25, y + h); g.fill(); }
    for (let i = 0; i < (door ? 0 : 6); i++) { const s = 14 + r() * 24; g.fillStyle = `hsl(${r() * 60},35%,${30 + r() * 30}%)`; g.fillRect(x + 6 + r() * (w - s - 12), y + h - s - r() * 40, s, s); }
    if (door) { g.fillStyle = "#3b332c"; g.fillRect(x, y + h * .55, w, 6); g.fillStyle = "#d9b25a"; g.fillRect(x + w - 14, y + h * .5, 6, 22); }
  };
  pane(28, 170); pane(226, 74, true); pane(328, 158);
  return { map: tex(c), roughnessMap: tex(ro, { srgb: false }), emissiveMap: tex(em) };
}
export function roofTiles() {
  const S = 512, r = rng(5), [c, g] = canvas(S), [he, hg] = canvas(S);
  g.fillStyle = "#8d4a34"; g.fillRect(0, 0, S, S); hg.fillStyle = "#222"; hg.fillRect(0, 0, S, S);
  const w = 32, h = 32;
  for (let y = -1; y < S / h; y++) for (let x = -1; x <= S / w; x++) {
    const px = x * w + (y & 1 ? w / 2 : 0), py = y * h, l = 40 + r() * 16; const gr = g.createLinearGradient(px, 0, px + w, 0);
    gr.addColorStop(0, `hsl(14,42%,${l - 14}%)`); gr.addColorStop(.45, `hsl(${14 + r() * 8},46%,${l}%)`); gr.addColorStop(1, `hsl(12,42%,${l - 16}%)`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(px, py); g.lineTo(px + w, py); g.lineTo(px + w, py + h * .9); g.arc(px + w / 2, py + h * .9, w / 2, 0, Math.PI); g.closePath(); g.fill();
    g.strokeStyle = "rgba(40,14,8,.6)"; g.lineWidth = 2; g.stroke();
    const hr = hg.createLinearGradient(0, py, 0, py + h * 1.4); hr.addColorStop(0, "#444"); hr.addColorStop(1, "#eee"); hg.fillStyle = hr; hg.beginPath(); hg.moveTo(px + 2, py); hg.lineTo(px + w - 2, py); hg.lineTo(px + w - 2, py + h * .9); hg.arc(px + w / 2, py + h * .9, w / 2 - 2, 0, Math.PI); hg.closePath(); hg.fill();
  }
  blotch(g, S, S, 14, r, ["#5b3a2a", "#6b6a3a", "#a86a4a"], .25);
  return { map: tex(c), normalMap: tex(normalFrom(he, 3), { srgb: false }) };
}
export function paving(kind) {
  const S = 512, r = rng(kind.length * 77), [c, g] = canvas(S), [he, hg] = canvas(S);
  if (kind === "asfalt") { g.fillStyle = "#77777a"; g.fillRect(0, 0, S, S); blotch(g, S, S, 24, r, ["#68686c", "#858483"], .4); speckle(g, S, S, 26000, r, .22); hg.fillStyle = "#888"; hg.fillRect(0, 0, S, S); speckle(hg, S, S, 26000, r, .5); }
  else if (kind === "trava") { g.fillStyle = "#5d833f"; g.fillRect(0, 0, S, S); blotch(g, S, S, 40, r, ["#699448", "#4c733a", "#7d9a4f"], .5); for (let i = 0; i < 15000; i++) { const l = 24 + r() * 26; g.strokeStyle = `hsla(${82 + r() * 26},${28 + r() * 18}%,${l}%,.55)`; const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 7, y - 4 - r() * 8); g.stroke(); } hg.fillStyle = "#888"; hg.fillRect(0, 0, S, S); speckle(hg, S, S, 20000, r, .5); }
  else { // kamene ploče
    const n = kind === "kocka" ? 16 : 4, q = S / n; g.fillStyle = "#7d766c"; g.fillRect(0, 0, S, S); hg.fillStyle = "#333"; hg.fillRect(0, 0, S, S);
    for (let y = 0; y < n; y++) for (let x = -1; x < n; x++) { const px = x * q + (y & 1 ? q / 2 : 0), v = 160 + r() * 46 | 0; g.fillStyle = `rgb(${v},${v - 8 - r() * 6 | 0},${v - 20 - r() * 8 | 0})`; const m = kind === "kocka" ? 2 : 2.5; rr(g, px + m, y * q + m, q - 2 * m, q - 2 * m, kind === "kocka" ? 7 : 4); hg.fillStyle = `rgb(${170 + r() * 60 | 0},0,0)`; rr(hg, px + m, y * q + m, q - 2 * m, q - 2 * m, kind === "kocka" ? 7 : 4); }
    blotch(g, S, S, 22, r, ["#8f8575", "#cfc6b4", "#756c5e"], .3); speckle(g, S, S, 9000, r, .14);
  }
  return { map: tex(c), normalMap: tex(normalFrom(he, kind === "asfalt" ? .8 : 2), { srgb: false }) };
}
function rr(g, x, y, w, h, q) { g.beginPath(); g.roundRect(x, y, w, h, q); g.fill(); }
export function wood() {
  const S = 256, r = rng(9), [c, g] = canvas(S); g.fillStyle = "#c9b79a"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 4; i++) { const v = 180 + r() * 40 | 0; g.fillStyle = `rgb(${v},${v - 16},${v - 38})`; g.fillRect(i * 64, 0, 62, S); for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(70,45,20,${r() * .3})`; g.beginPath(); const x = i * 64 + r() * 62; g.moveTo(x, 0); g.bezierCurveTo(x + r() * 6 - 3, 80, x + r() * 6 - 3, 170, x, S); g.stroke(); } g.fillStyle = "rgba(40,25,10,.8)"; g.fillRect(i * 64 + 62, 0, 2, S); }
  return tex(c);
}
export function leafCard(kind, seed) {
  const S = 256, r = rng(seed), [c, g] = canvas(S);
  const base = { lipa: [102, 44, 34], topola: [93, 41, 32], jesen: [26, 72, 46] }[kind];
  for (let i = 0; i < 95; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 104, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = 13 + r() * 11;
    g.save(); g.translate(x, y); g.rotate(a + (r() - .5) * 1.6 + 1.57);
    g.fillStyle = `hsl(${base[0] + (r() - .5) * 18},${base[1] + r() * 10}%,${base[2] + (r() - .45) * 22 + i * .08}%)`;
    g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * .72, -s * .2, 0, s); g.quadraticCurveTo(-s * .72, -s * .2, 0, -s); g.fill();
    g.strokeStyle = "rgba(255,255,200,.18)"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s); g.stroke(); g.restore();
  }
  // boja ispod prozirnog ruba, da nema bijelih obruba
  const im = g.getImageData(0, 0, S, S), d = im.data, [R, G, B] = kind === "jesen" ? [170, 95, 40] : [80, 110, 45]; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 10) { d[i] = R; d[i + 1] = G; d[i + 2] = B; }
  g.putImageData(im, 0, 0); const t = tex(c, { repeat: false }); t.premultiplyAlpha = false; return t;
}
export function grassCard() {
  const [c, g] = canvas(128, 64), r = rng(3);
  for (let i = 0; i < 46; i++) { const x = 10 + r() * 108, h = (16 + r() * 46) * (1 - Math.abs(x - 64) / 90); g.strokeStyle = `hsl(${86 + r() * 24},${44 + r() * 14}%,${26 + r() * 22}%)`; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + (r() - .5) * 8, 64 - h * .6, x + (r() - .5) * 22, 64 - h); g.stroke(); }
  return tex(c, { repeat: false });
}
export function farTree() {
  const [c, g] = canvas(256), r = rng(17); g.fillStyle = "#5a4636"; g.fillRect(122, 190, 12, 66);
  for (let i = 0; i < 900; i++) { const a = r() * 6.28, d = Math.sqrt(r()), x = 128 + Math.cos(a) * d * 100, y = 112 + Math.sin(a) * d * 96, l = 22 + (1 - y / 256) * 22 + (r() - .5) * 14; g.fillStyle = `hsl(${88 + r() * 20},32%,${l}%)`; g.beginPath(); g.ellipse(x, y, 6 + r() * 9, 4 + r() * 6, r() * 3, 0, 7); g.fill(); }
  const im = g.getImageData(0, 0, 256, 256), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 10) { d[i] = 60; d[i + 1] = 78; d[i + 2] = 42; } g.putImageData(im, 0, 0); return tex(c, { repeat: false });
}
export function waterNormal() {
  const S = 256, [c, g] = canvas(S), im = g.createImageData(S, S), d = im.data, r = rng(12), W = [];
  for (let i = 0; i < 26; i++) W.push([(r() * 13 | 0) - 6, (r() * 13 | 0) - 6, r() * 6.28, .4 + r()]);
  const v = new Float64Array(S * S), u = 6.2832 / S; // sin(a + b) iz dviju malih tablica umjesto 1,7 milijuna sinusa
  for (const [a, b, p, k] of W) { const sx = [], cx = []; for (let x = 0; x < S; x++) { sx.push(Math.sin(a * x * u + p)); cx.push(Math.cos(a * x * u + p)); } for (let y = 0; y < S; y++) { const sy = Math.sin(b * y * u) * k, cy = Math.cos(b * y * u) * k; for (let x = 0; x < S; x++) v[y * S + x] += sx[x] * cy + cx[x] * sy; } }
  for (let i = 0; i < S * S; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 128 + v[i] * 9; d[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return tex(normalFrom(c, 7), { srgb: false });
}
export function sign(text, bg, fg, w = 512, h = 160) {
  const [c, g] = canvas(w, h); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; let s = h * .5; do { g.font = `700 ${s}px Fredoka, "Trebuchet MS", sans-serif`; s -= 3; } while (g.measureText(text).width > w - 60); g.fillText(text, w / 2, h / 2 + 4);
  return tex(c, { repeat: false });
}
export function clockFace() {
  const [c, g] = canvas(256); g.fillStyle = "#f7f1df"; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.strokeStyle = "#4a3a28"; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.stroke();
  for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 6); g.fillStyle = "#33281c"; g.fillRect(-4, -108, 8, i % 3 ? 16 : 28); g.restore(); }
  g.save(); g.translate(128, 128); g.fillStyle = "#1e1712"; g.rotate(.9); g.fillRect(-6, -62, 12, 72); g.rotate(1.9); g.fillRect(-4, -96, 8, 108); g.restore(); return tex(c, { repeat: false });
}
export function dotTex() { const [c, g] = canvas(64), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, "#fff"); q.addColorStop(.4, "rgba(255,255,255,.55)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return tex(c, { repeat: false }); }
export function fabric() { const S = 128, [c, g] = canvas(S); for (let y = 0; y < S; y += 4) for (let x = 0; x < S; x += 4) { const v = ((x + y) / 4 & 1) ? 190 : 90; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 4, 4); } const t = tex(normalFrom(c, 1.1), { srgb: false }); t.repeat.set(26, 26); return t; }
