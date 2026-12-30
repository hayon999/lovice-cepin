// QR kod za poveznicu: bajtovi, zaštita L, verzije 1 do 6 (do 134 znaka). qr(tekst) vraća kvadratnu tablicu 0/1, drawQr je nacrta na platno.
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0, V = [0, [19, 7, 1], [34, 10, 1], [55, 15, 1], [80, 20, 1], [108, 26, 1], [68, 18, 2]]; // podaci po bloku, zaštita po bloku, blokova
function rs(data, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const h = Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; h[j + 1] ^= mul(c, EXP[i]); }); g = h; }
  const r = [...data, ...Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) g.forEach((c, j) => { r[i + j] ^= mul(c, f); }); } return r.slice(data.length);
}
const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
function bad(M) { // što je manje, to se kod lakše čita
  const n = M.length; let s = 0, dark = 0; const at = [(i, j) => M[i][j], (i, j) => M[j][i]];
  for (const f of at) for (let i = 0; i < n; i++) { let run = 1; for (let j = 1; j <= n; j++) { if (j < n && f(i, j) === f(i, j - 1)) run++; else { if (run >= 5) s += run - 2; run = 1; } } for (let j = 0; j + 10 < n; j++) { let v = 0; for (let k = 0; k < 11; k++) v = v << 1 | f(i, j + k); if (v === 0b10111010000 || v === 0b00001011101) s += 40; } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += M[y][x]; if (x && y && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x] && M[y][x] === M[y - 1][x - 1]) s += 3; }
  return s + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
}
export function qr(text) {
  const B = [...new TextEncoder().encode(text)], v = V.findIndex((q, i) => i && B.length + 2 <= q[0] * q[2]); if (v < 1) return null; const [D, E, K] = V[v], n = 17 + 4 * v, cap = D * K;
  const bits = []; const put = (x, l) => { for (let i = l - 1; i >= 0; i--) bits.push(x >> i & 1); }; put(4, 4); put(B.length, 8); for (const b of B) put(b, 8); for (let i = 0; i < 4 && bits.length < cap * 8; i++) bits.push(0); while (bits.length % 8) bits.push(0);
  const W = []; for (let i = 0; i < bits.length; i += 8) W.push(parseInt(bits.slice(i, i + 8).join(""), 2)); for (let i = 0; W.length < cap; i++) W.push(i % 2 ? 0x11 : 0xec);
  const P = Array.from({ length: K }, (_, i) => W.slice(i * D, i * D + D)), C = P.map(p => rs(p, E)), all = []; for (let i = 0; i < D; i++) for (const p of P) all.push(p[i]); for (let i = 0; i < E; i++) for (const c of C) all.push(c[i]);
  const M = Array.from({ length: n }, () => Array(n).fill(0)), F = Array.from({ length: n }, () => Array(n).fill(0)), set = (x, y, d) => { if (x < 0 || y < 0 || x >= n || y >= n) return; M[y][x] = d ? 1 : 0; F[y][x] = 1; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  if (v > 1) { const c = 4 * v + 10; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(c + x, c + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }
  const form = m => { const d = 1 << 3 | m; let r = d; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; const f = (d << 10 | r) ^ 0x5412, b = i => f >> i & 1; for (let i = 0; i < 6; i++) set(8, i, b(i)); set(8, 7, b(6)); set(8, 8, b(7)); set(7, 8, b(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, b(i)); for (let i = 0; i < 8; i++) set(n - 1 - i, 8, b(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, b(i)); set(8, n - 8, 1); };
  form(0); let i = 0; for (let r = n - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let w = 0; w < n; w++) for (let j = 0; j < 2; j++) { const x = r - j, y = r + 1 & 2 ? w : n - 1 - w; if (!F[y][x] && i < all.length * 8) { M[y][x] = all[i >> 3] >> 7 - (i & 7) & 1; i++; } } }
  let best = null, top = 1e9; for (let m = 0; m < 8; m++) { form(m); const Q = M.map((r, y) => r.map((d, x) => F[y][x] ? d : d ^ (MASK[m](x, y) === 0 ? 1 : 0))), s = bad(Q); if (s < top) { top = s; best = Q; } } return best;
}
// kod u bijelom kvadratu stranice s; rub je dio kvadrata, bez njega ga kamera ne nađe
const memo = {}; export function drawQr(g, text, x, y, s, dark = "#0f2b23", light = "#ffffff") {
  const Q = memo[text] ??= qr(text); if (!Q) return false; const n = Q.length + 6, u = s / n; g.fillStyle = light; g.beginPath(); g.roundRect(x, y, s, s, s * .05); g.fill(); g.fillStyle = dark; Q.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i]) { let k = i; while (k + 1 < r.length && r[k + 1]) k++; const a = Math.round(x + (i + 3) * u), b = Math.round(x + (k + 4) * u), c = Math.round(y + (j + 3) * u), d = Math.round(y + (j + 4) * u); g.fillRect(a, c, b - a, d - c); i = k; } }); return true;
}
