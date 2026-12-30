// Kraj videa: golub ispusti pismo. U njemu je izazov, a poštanska marka je kod koji vodi ravno u igru.
import { drawQr } from "./qr.js";
const INK = "#0f2b23", PAPER = "#f6efdc", GREEN = "#1f7a4c", LEAF = "#57c785";
const ease = (a, b, k) => a + (b - a) * k;

// zupci marke: bijeli papir kojem rub izgrizu krugovi u boji pisma
function stamp(g, x, y, w, h) {
  g.fillStyle = "#fff"; g.fillRect(x, y, w, h); g.fillStyle = PAPER; const r = 6.5;
  for (const [n, f] of [[Math.round(w / 20), i => [x + (i + .5) * w / Math.round(w / 20), 0]], [Math.round(h / 20), i => [0, y + (i + .5) * h / Math.round(h / 20)]]]) for (let i = 0; i < n; i++) { const [a, b] = f(i); for (const [X, Y] of a ? [[a, y], [a, y + h]] : [[x, b], [x + w, b]]) { g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); } }
}
// rub zračne pošte
function edge(g, w, h, d) {
  g.save(); g.beginPath(); g.roundRect(0, 0, w, h, 14); g.roundRect(d, d, w - 2 * d, h - 2 * d, 6); g.clip("evenodd"); const s = 34;
  for (let i = -1; i * s < w + h + s * 2; i++) { g.fillStyle = [LEAF, PAPER, INK, PAPER][(i + 4) % 4]; g.beginPath(); const a = i * s, L = h; g.moveTo(a, 0); g.lineTo(a + s, 0); g.lineTo(a + s - L * .6, L); g.lineTo(a - L * .6, L); g.fill(); }
  g.restore();
}
export const LAND = .34; // toliko sekundi pismo pada
export function letter(g, { t, W, H, font, logo, to, by, lines, url, site }) {
  const F = (px, b = 800) => { g.font = `${b} ${px}px ${font}`; }, fit = (s, px, w, b) => { do F(px, b); while (g.measureText(s).width > w && (px -= 2) > 22); };
  const w = 652, n = lines.length, h = 352 + (n - 1) * 66 + 128, u = Math.min(1, t / LAND), k = u * u, q = Math.max(0, t - LAND), wob = q < .7 ? Math.sin(q * 21) * (.7 - q) * .05 : 0, cy = 784;
  g.save(); g.fillStyle = `rgba(15,43,35,${.34 * Math.min(1, t / .5)})`; g.fillRect(0, 0, W, H);
  g.translate(W / 2 + (1 - k) * 130, ease(-h * .7, cy, k)); g.rotate(-.055 + (1 - k) * .5 + wob); g.translate(-w / 2, -h / 2);
  g.shadowColor = "rgba(8,20,16,.5)"; g.shadowBlur = 34; g.shadowOffsetY = 16; g.fillStyle = PAPER; g.beginPath(); g.roundRect(0, 0, w, h, 14); g.fill(); g.shadowColor = "transparent"; g.shadowBlur = g.shadowOffsetY = 0; edge(g, w, h, 16);
  // marka i žig
  const S = 222, sx = w - 40 - S, sy = 36; stamp(g, sx, sy, S, S + 34); drawQr(g, url, sx + 13, sy + 11, S - 26, INK); F(27); g.fillStyle = INK; g.textAlign = "center"; g.fillText("SCAN TO PLAY", sx + S / 2, sy + S + 18);
  g.save(); g.translate(sx - 18, sy + S - 6); g.rotate(-.3); g.strokeStyle = "rgba(15,43,35,.42)"; g.lineWidth = 3.5; for (const r of [41, 30]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } for (let j = -1; j < 2; j++) { g.beginPath(); for (let i = 0; i <= 24; i++) g[i ? "lineTo" : "moveTo"](-46 - i * 4.4, j * 15 + Math.sin(i * .9) * 4); g.stroke(); } g.restore();
  // zaglavlje: znak igre i kome je pismo
  g.textAlign = "left"; const lw = 196; if (logo) g.drawImage(logo, 40, 38, lw, lw * logo.naturalHeight / logo.naturalWidth); const cw = sx - 62; g.fillStyle = GREEN;
  if (to) { fit(`${to},`, 62, cw); g.fillText(`${to},`, 40, 204); fit("your turn!", 62, cw); g.fillText("your turn!", 40, 262); } else { fit("Your turn!", 74, cw); g.fillText("Your turn!", 40, 244); }
  F(62); g.fillStyle = INK; lines.forEach((s, i) => g.fillText(s, 40, 352 + i * 66)); const y = 352 + (n - 1) * 66;
  g.textAlign = "right"; if (by) { fit(`Love, ${by}`, 44, 400, 700); g.fillStyle = GREEN; g.fillText(`Love, ${by}`, w - 42, y + 58); }
  g.textAlign = "left"; fit(site, 27, w - 84, 700); g.fillStyle = "rgba(15,43,35,.7)"; g.fillText(site, 40, y + 94); g.restore(); g.textAlign = "center";
}
