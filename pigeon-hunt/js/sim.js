// Pravila igre, kretanje i botovi. Ništa odavde ne crta; domaćin sobe vodi cijelu partiju.
import { HALF, PIGEON_LIVES, ROUND_TIME, START_DELAY, HIT_SAFE, PICK_R, DROP_R, RUZA_R, TYPES, TYPE_IDS, SKILLS, SKILL_IDS, EVENT_IDS, ANIMALS, rng, clamp, lerp, damp, wrap } from "./config.js";
import * as W from "./world.js";

const HR = .36, HH = 1.78, STEP = .58, EDGE = HALF - 2;
export const EYE = 1.62;

// ---------------- lovac na zemlji ----------------
function hitBox(x, y, z, h = HH) { let r = null; W.near(x, z, HR, b => { if (!r && x + HR > b.x0 && x - HR < b.x1 && z + HR > b.z0 && z - HR < b.z1 && y < b.y1 - .001 && y + h > b.y0 + .001) r = b; }); return r; }
function floorAt(x, z, y) { let f = W.groundY(x, z); W.near(x, z, HR, b => { if (x + HR > b.x0 && x - HR < b.x1 && z + HR > b.z0 && z - HR < b.z1 && b.y1 <= y + .02 && b.y1 > f) f = b.y1; }); return f; }
export function stepHunter(p, inp, dt, ev = []) {
  const low = ev.includes("mjesec"), grav = low ? 6.5 : 22; p.stun = Math.max(0, (p.stun || 0) - dt);
  if (p.launch) { const l = p.launch; l.t += dt; const k = clamp(l.t / l.d, 0, 1), up = clamp(k / .62, 0, 1), ac = clamp((k - .5) / .5, 0, 1), top = l.y + 5; p.x = lerp(l.x0, l.x, ac * ac * (3 - 2 * ac)); p.z = lerp(l.z0, l.z, ac * ac * (3 - 2 * ac)); p.y = k < .62 ? lerp(l.y0, top, 1 - (1 - up) ** 2) : lerp(top, l.y, ((k - .62) / .38) ** 2); p.vx = p.vz = p.vy = 0; p.ground = false; if (k >= 1) { p.launch = null; p.y = l.y + .01; p.ground = true; } return; }
  const sp = (inp.sprint && inp.f > 0 && !inp.aim ? 8.7 : inp.aim ? 2.9 : 5.6) * (p.stun ? .25 : 1); let mx = inp.r || 0, mz = inp.f || 0; const L = Math.hypot(mx, mz); if (L > 1) { mx /= L; mz /= L; }
  const s = Math.sin(inp.yaw), c = Math.cos(inp.yaw), tx = (-s * mz + c * mx) * sp, tz = (-c * mz - s * mx) * sp, k = damp(p.ground ? 13 : p.knock ? .8 : 3.2, dt); p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;
  if (inp.jump && p.ground && !p.stun) { p.vy = low ? 9.5 : 7.6; p.ground = false; } p.vy -= grav * dt;
  for (const ax of ["x", "z"]) { const o = p[ax], d = p["v" + ax] * dt; if (!d) continue; p[ax] = clamp(o + d, -EDGE, EDGE); const b = hitBox(p.x, p.y + .02, p.z); if (b) { const rise = b.y1 - p.y; if (rise <= STEP && (p.ground || p.vy < 2) && !hitBox(p.x, b.y1 + .01, p.z)) { p.y = b.y1 + .005; p.vy = Math.max(0, p.vy); } else { p[ax] = o; p["v" + ax] = 0; } } }
  const ny = p.y + p.vy * dt, was = p.ground;
  if (p.vy > 0) { if (hitBox(p.x, ny, p.z)) p.vy = 0; else p.y = ny; p.ground = false; }
  else { const f = floorAt(p.x, p.z, p.y + .05); if (ny <= f || (was && p.y - f < STEP && p.vy > -3)) { if (!was) p.landed = -p.vy; p.y = f; p.vy = 0; p.ground = true; p.knock = false; } else { p.y = ny; p.ground = false; } }
  if (p.y < W.RIVER.water - .4) { p.wet = 1; const left = p.x < (W.RIVER.x0 + W.RIVER.x1) / 2; p.x = left ? W.RIVER.x0 - 2.5 : W.RIVER.x1 + 2.5; for (const z of [0, 2, -2, 4, -4, 7, -7]) if (!hitBox(p.x, .1, p.z + z)) { p.z += z; break; } p.y = .1; p.vx = p.vz = p.vy = 0; p.stun = 1.4; }
  if (p.ground) for (const v of W.vents) if (Math.hypot(p.x - v.x, p.z - v.z) < 1.5 && Math.abs(p.y - v.y) < .9 && !p.stun) { p.launch = { t: 0, d: 1.5 + v.to.y / 60, x0: p.x, y0: p.y, z0: p.z, x: v.to.x + 3 * Math.sin(p.x * 9), y: roofAt(v.to.x + 3 * Math.sin(p.x * 9), v.to.z, v.to.y), z: v.to.z }; p.whoosh = 1; }
}
function roofAt(x, z, y) { let f = y; W.near(x, z, HR, b => { if (x + HR > b.x0 && x - HR < b.x1 && z + HR > b.z0 && z - HR < b.z1 && b.y1 > f && b.y1 < y + 7) f = b.y1; }); return f; }

// ---------------- golub u zraku ----------------
const BR = .42;
export function stepBird(p, inp, dt, ev = []) { for (let n = Math.ceil(dt / .02), i = 0; i < n; i++) birdSub(p, inp, dt / n, ev); }
function birdSub(p, inp, dt, ev) {
  p.en ??= 100; p.sp ??= 0; p.stun = Math.max(0, (p.stun || 0) - dt); const turbo = p.turbo > 0; if (turbo) p.turbo -= dt; p.flap = 0; p.dive = 0; p.brake = 0;
  if (p.stun) { p.vx = p.vy = p.vz = 0; p.sp = 0; return; }
  if (p.perched) {
    p.en = Math.min(100, p.en + dt * 24); p.yaw = inp.yaw; p.pitch = inp.pitch * .3; p.walk = 0; if (inp.up || (inp.boost && inp.fwd)) { p.perched = 0; p.vy = 7.5; p.sp = 5; p.y += .25; p.en -= 4; p.lift = .35; return; }
    if (p.perched === 1 && inp.fwd && !inp.brake) { const x = p.x - Math.sin(inp.yaw) * 2.6 * dt, z = p.z - Math.cos(inp.yaw) * 2.6 * dt; let bl = false; W.near(x, z, .3, b => { if (x > b.x0 - .3 && x < b.x1 + .3 && z > b.z0 - .3 && z < b.z1 + .3 && b.y1 > p.y - BR + .05 && b.y0 < p.y + .4) { if (b.y1 - (p.y - BR) < .45) p.y = b.y1 + BR; else bl = true; } }); if (!bl) { p.x = clamp(x, -EDGE, EDGE); p.z = clamp(z, -EDGE, EDGE); p.walk = 1; } const top = birdFloor(p); if (top < p.y - BR - .12) { p.perched = 0; p.sp = 5; p.vy = 0; } else p.y = top + BR; }
    p.vx = p.vy = p.vz = 0; p.bank = 0; return;
  }
  p.lift = Math.max(0, (p.lift || 0) - dt); const dy = wrap(inp.yaw - p.yaw); p.bank = lerp(p.bank || 0, clamp(dy * 2.4, -1.1, 1.1), damp(8, dt)); const ag = turbo ? 9 : 7; p.yaw = wrap(p.yaw + dy * damp(ag, dt)); p.pitch = lerp(p.pitch || 0, clamp(inp.pitch, -1.35, 1.2), damp(ag, dt));
  const tired = p.en < 2; let want = 11.5, acc = 1.1; const nose = -Math.sin(p.pitch); // >0 prema dolje
  if (inp.brake) { want = 2.2; acc = 2.6; p.brake = 1; p.en -= dt * 5; }
  else if (inp.boost && !tired) { want = 26; acc = 1.9; p.en -= dt * 21; p.flap = 1; }
  else if (inp.fwd && !tired) { want = 17; acc = 1.6; p.en -= dt * 5.2; p.flap = .75; }
  else p.en += dt * 4.5;
  if (nose > .15) { want += nose * 19; acc += nose * 1.1; p.dive = clamp((nose - .3) * 1.6, 0, 1); if (!inp.boost) p.en += dt * 4; } else if (nose < 0) { want += nose * (inp.fwd || inp.boost ? 4.5 : 13); if (nose < -.35) { p.en -= dt * 4; p.flap = Math.max(p.flap, .8); } }
  if (turbo) { want = Math.max(want, 23) * 1.62; acc = 4.5; p.flap = 1; } if (tired) want = Math.min(want, 9); p.sp += (Math.max(1.5, want) - p.sp) * damp(acc, dt);
  let up = 0; if (inp.up && !tired) { up = 7.2; p.en -= dt * 10; p.flap = 1; } p.vyu = lerp(p.vyu || 0, up + (p.lift > 0 ? 5 : 0), damp(6, dt)); const sink = tired ? 3.4 : inp.brake ? 1.5 : p.flap > .4 ? 0 : 1.1; p.en = clamp(p.en, 0, 100);
  const cp = Math.cos(p.pitch); p.vx = -Math.sin(p.yaw) * cp * p.sp; p.vz = -Math.cos(p.yaw) * cp * p.sp; p.vy = Math.sin(p.pitch) * p.sp + p.vyu - sink;
  if (ev.includes("oluja")) { const t = performance.now() / 1000; p.x += Math.sin(t * .31) * 3.4 * dt; p.z += Math.cos(t * .23) * 3.4 * dt; }
  p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y > 80) p.y = lerp(p.y, 80, damp(3, dt)); p.x = clamp(p.x, -EDGE, EDGE); p.z = clamp(p.z, -EDGE, EDGE);
  let land = 0; const g = W.groundY(p.x, p.z); if (g === 0) { if (p.y < BR) { p.y = BR; land = 1; } } else if (p.y < W.RIVER.water + BR + .15) { p.y = W.RIVER.water + BR + .15; p.splash = 1; }
  W.near(p.x, p.z, 1, b => { const cx = clamp(p.x, b.x0, b.x1), cy = clamp(p.y, b.y0, b.y1), cz = clamp(p.z, b.z0, b.z1); let dx = p.x - cx, dy2 = p.y - cy, dz = p.z - cz, d = Math.hypot(dx, dy2, dz); if (d >= BR) return; if (d < 1e-4) { const o = [[p.x - b.x0, -1, 0, 0], [b.x1 - p.x, 1, 0, 0], [b.y1 - p.y, 0, 1, 0], [p.z - b.z0, 0, 0, -1], [b.z1 - p.z, 0, 0, 1]].sort((a, c) => a[0] - c[0])[0]; dx = o[1]; dy2 = o[2]; dz = o[3]; p.x += dx * o[0]; p.y += dy2 * o[0]; p.z += dz * o[0]; d = 0; } else { dx /= d; dy2 /= d; dz /= d; } p.x += dx * (BR - d); p.y += dy2 * (BR - d); p.z += dz * (BR - d); const into = -(p.vx * dx + p.vy * dy2 + p.vz * dz); if (dy2 > .65) land = 1; else if (into > 9) { p.bonk = into; p.sp *= .55; } });
  if (land && (p.vy < 1.5) && !p.lift && !p.noland && (inp.brake || p.sp < 7.5 || p.pitch > -.5 && !inp.fwd && !inp.boost)) { p.perched = 1; p.sp = 0; p.landed = 1; } else if (land && p.pitch < 0) { p.pitch = lerp(p.pitch, .04, damp(12, dt)); }
  if (inp.brake && p.sp < 6.5 && !p.lift && W.inCrown(p.x, p.y, p.z, -.2)) { p.perched = 2; p.sp = 0; p.landed = 1; }
}
function birdFloor(p) { let f = W.groundY(p.x, p.z) === 0 ? 0 : -9; W.near(p.x, p.z, .1, b => { if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && b.y1 < p.y + .1 && b.y1 > f) f = b.y1; }); return f; }

// ---------------- životinje, jato i dvojnici: isti kod svih jer ovise samo o vremenu ----------------
export const FAUNA = []; { const r = rng(77); const add = (k, n, f) => { for (let i = 0; i < n; i++) FAUNA.push({ k, ...f(i), p: r() * 9 }); }; add("zec", 7, i => i < 4 ? { x: -20 + r() * 85, z: 60 + r() * 80, R: 7 } : { x: 124 + r() * 22, z: -40 + r() * 34, R: 8 }); add("patka", 4, i => i < 2 ? { x: 24, z: 104, R: 5.4 } : { x: 99, z: -110 + i * 55, R: 9 }); add("vrana", 5, i => ({ x: -70 + i * 38, z: -90 + r() * 170, R: 16 + r() * 10, y: 24 + r() * 26 })); add("fazan", 1, () => ({ x: 136, z: -108, R: 14 })); }
export function faunaAt(i, t, o = {}) {
  const a = FAUNA[i], k = a.k; if (k === "vrana") { const w = t * .42 + a.p; o.x = clamp(a.x + Math.cos(w) * a.R, -150, 150); o.z = a.z + Math.sin(w) * a.R; o.y = Math.max(a.y, 30) + 32 + Math.sin(t * .5 + a.p) * 3; o.yaw = -w + Math.PI; o.mv = 1; return o; }
  if (k === "patka") { const w = t * .12 + a.p; o.x = a.x + Math.cos(w) * a.R; o.z = a.z + Math.sin(w) * (a.x > 80 ? a.R * 2 : a.R); o.y = a.x > 80 ? W.RIVER.water : .12; o.yaw = -w + Math.PI; o.mv = .3; return o; }
  const cyc = k === "fazan" ? 3.2 : 4.6, q = t / cyc + a.p, n = Math.floor(q), f = q - n, pt = m => { const r = rng(m * 131 + i * 977), an = r() * 6.28, d = Math.sqrt(r()) * a.R; return [a.x + Math.cos(an) * d, a.z + Math.sin(an) * d]; }, A = pt(n), B = pt(n + 1), m = clamp(f / .55, 0, 1), hop = k === "zec" && m < 1 ? Math.abs(Math.sin(m * 22)) * .32 : 0; o.x = lerp(A[0], B[0], m); o.z = lerp(A[1], B[1], m); o.y = hop + .04; o.yaw = Math.atan2(-(B[0] - A[0]), -(B[1] - A[1])); o.mv = m < 1 ? 1 : 0; return o;
}
export const FLOCK_N = 60;
export function flockAt(i, t, o = {}) { const gr = i % 3, w = t * (.16 + gr * .03) + gr * 2.1, h = i * 2.399, d = 3 + Math.sqrt(i) * 1.9; const cx = Math.sin(w) * 95 + 8, cz = Math.sin(w * 1.37 + gr) * 105, dx = Math.cos(w) * 95 * .16, dz = Math.cos(w * 1.37 + gr) * 105 * .22; o.x = clamp(cx + Math.cos(h + t * .3) * d, -155, 155); o.z = clamp(cz + Math.sin(h + t * .3) * d, -155, 155); o.y = 38 + gr * 7 + Math.sin(t * .7 + i) * 3 + (cx < -30 ? 24 : 0); o.yaw = Math.atan2(-dx, -dz); return o; }
export function decoyAt(d, i, t, o = {}) { const s = t - d.t, a = d.yaw + (i - 1) * 1.25 + Math.sin(s * 1.3 + i) * .35 + (i === 1 ? Math.PI * .75 : 0), q = 14 * s; o.x = clamp(d.x - Math.sin(a) * q, -157, 157); o.z = clamp(d.z - Math.cos(a) * q, -157, 157); o.y = d.y + s * (3.2 + i) * (s < 5 ? 1 : 5 / s) + Math.sin(s * 2 + i) * .8; o.yaw = a; return o; }

// ---------------- karta za kretanje botova ----------------
const CS = 2.5, CN = Math.ceil(HALF * 2 / CS); let nav = null; const ci = (x, z) => clamp((z + HALF) / CS | 0, 0, CN - 1) * CN + clamp((x + HALF) / CS | 0, 0, CN - 1);
function buildNav() { nav = new Uint8Array(CN * CN); for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { const x = (i + .5) * CS - HALF, z = (j + .5) * CS - HALF; let bad = W.groundY(x, z) < 0, br = false; W.near(x, z, .8, b => { if (x + .75 > b.x0 && x - .75 < b.x1 && z + .75 > b.z0 && z - .75 < b.z1) { if (b.tag === "most" && b.y1 < .6) br = true; else if (b.y1 > .62 && b.y0 < 1.8) bad = bad === true && W.groundY(x, z) < 0 ? true : 2; } }); if (br && bad !== 2) bad = false; for (const v of W.vents) if (Math.hypot(x - v.x, z - v.z) < 2.6) bad = true; nav[j * CN + i] = bad ? 1 : 0; } }
export function findPath(ax, az, bx, bz) {
  if (!nav) buildNav(); let s = ci(ax, az), e = ci(bx, bz); if (nav[e]) { let best = 1e9, be = e; for (let j = 0; j < CN * CN; j++) if (!nav[j]) { const d = (j % CN - e % CN) ** 2 + ((j / CN | 0) - (e / CN | 0)) ** 2; if (d < best) { best = d; be = j; } } e = be; }
  const g = new Float32Array(CN * CN).fill(1e9), from = new Int32Array(CN * CN).fill(-1), heap = [], H = i => Math.hypot(i % CN - e % CN, (i / CN | 0) - (e / CN | 0)); const push = (i, f) => { let k = heap.push([f, i]) - 1; while (k) { const q = k - 1 >> 1; if (heap[q][0] <= heap[k][0]) break;[heap[q], heap[k]] = [heap[k], heap[q]]; k = q; } }, pop = () => { const o = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (; ;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[k][0]) break;[heap[c], heap[k]] = [heap[k], heap[c]]; k = c; } } return o[1]; };
  g[s] = 0; push(s, H(s)); let n = 0; while (heap.length && n++ < 16000) { const c = pop(); if (c === e) break; const cx = c % CN, cy = c / CN | 0; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dy) continue; const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= CN || y >= CN) continue; const q = y * CN + x; if (nav[q] || (dx && dy && (nav[cy * CN + x] || nav[y * CN + cx]))) continue; const d = g[c] + (dx && dy ? 1.414 : 1); if (d < g[q]) { g[q] = d; from[q] = c; push(q, d + H(q)); } } }
  if (from[e] < 0) return []; const out = []; for (let c = e; c !== s && c >= 0; c = from[c]) out.push([(c % CN + .5) * CS - HALF, ((c / CN | 0) + .5) * CS - HALF]); out.reverse(); return out.filter((q, i) => i === out.length - 1 || i % 2 === 1);
}

// ---------------- partija (računa je domaćin) ----------------
export class Game {
  constructor(players, opt, emit) { // players: [{id,name,role,bot}]
    this.emit = emit; this.R = rng(opt.seed); this.P = {}; this.poops = []; this.br = {}; const S = this.S = { seed: opt.seed, t: 0, need: opt.letters, done: 0, lives: PIGEON_LIVES, carry: 0, round: 1, roundT: 0, zones: [], letter: 0, ruza: 0, drop: null, ev: [], gad: [], dead: {}, dec: null, inv: 0, reveal: 0, safe: 0, wait: START_DELAY, skill: opt.skill || SKILL_IDS[this.R() * SKILL_IDS.length | 0], skillAt: 0, players: {}, end: null, gid: 1 };
    let h = 0; for (const p of players) { S.players[p.id] = { name: p.name, role: p.role, bot: !!p.bot, coins: 0, hits: 0, poop: 0, cd: {} }; if (p.role === "golub") { this.pid = p.id; this.P[p.id] = { x: 118, y: 24, z: 126, yaw: .75, pitch: 0, vx: 0, vy: 0, vz: 0, sp: 10, en: 100 }; } else { const [x, z] = W.hunterSpawns[h++ % 4]; this.P[p.id] = { x, y: .15, z, yaw: Math.PI * .8, pitch: 0, vx: 0, vy: 0, vz: 0, ground: true }; } if (p.bot) this.br[p.id] = { n: 0, path: [], next: 0, see: 0, mag: 99, cool: 0, ax: 0, ay: 0, cds: {} }; }
    this.pickLetter(); this.pickRuza();
  }
  bird() { return this.P[this.pid]; }
  pickLetter() { const S = this.S, n = W.letterSpots.length, b = this.bird(); let a; do a = this.R() * n | 0; while (a === S.letter || Math.hypot(W.letterSpots[a].x - b.x, W.letterSpots[a].z - b.z) < 45); S.letter = a; let c; do c = this.R() * n | 0; while (c === a || Math.hypot(W.letterSpots[a].x - W.letterSpots[c].x, W.letterSpots[a].z - W.letterSpots[c].z) < 40); S.zones = this.R() < .5 ? [a, c] : [c, a]; }
  pickRuza() { const S = this.S, l = W.letterSpots[S.letter]; let c, n = 0; do c = this.R() * W.ruzaSpots.length | 0; while (n++ < 30 && (c === S.ruza || Math.hypot(W.ruzaSpots[c].x - l.x, W.ruzaSpots[c].z - l.z) < 50)); S.ruza = c; }
  target() { const S = this.S; return S.carry ? W.ruzaSpots[S.ruza] : S.drop || W.letterSpots[S.letter]; }
  update(dt) {
    const S = this.S; if (S.end) { S.t += dt; return; } S.t += dt; S.wait = Math.max(0, S.wait - dt); if (!S.wait) S.roundT += dt; const b = this.bird(), t = S.t;
    for (const id in this.br) id === this.pid ? this.botBird(id, dt) : this.botHunter(id, dt);
    // pisma i dostava
    if (!S.carry) { const l = this.target(); if (Math.hypot(b.x - l.x, b.y - l.y - .6, b.z - l.z) < PICK_R && !b.stun && t > (S.noPick || 0)) { S.carry = 1; S.drop = null; this.emit({ k: "uzeo", x: l.x, y: l.y, z: l.z }); } }
    else { const r = W.ruzaSpots[S.ruza]; if (Math.hypot(b.x - r.x, b.y - r.y - 1.2, b.z - r.z) < DROP_R && !b.stun) this.deliver(); }
    if (S.end) return;
    // glad: kad runda predugo traje, golub je stalno vidljiv
    if (S.roundT > ROUND_TIME) { if (!S.hungry) { S.hungry = 1; this.emit({ k: "gladan" }); } S.reveal = Math.max(S.reveal, t + .5); }
    if (S.ev.includes("oluja")) { this.bolt = (this.bolt ?? 5) - dt; if (this.bolt < 0) { this.bolt = 6 + this.R() * 5; S.reveal = Math.max(S.reveal, t + 1); this.emit({ k: "munja" }); } }
    // oprema
    for (const g of [...S.gad]) {
      const d = Math.hypot(b.x - g.x, b.y - g.y - .6, b.z - g.z), hid = t < S.inv;
      if (g.k === "radar") { if (t > (g.n || 0)) { g.n = t + 4; const see = d < 62 && !hid; this.emit({ k: "ping", x: g.x, y: g.y, z: g.z, see }); if (see) S.reveal = Math.max(S.reveal, t + 1.3); } if (t > g.t + 50) this.rm(g); }
      else if (g.k === "mreza" && d < 3.3 && t > g.t + 1 && t > S.safe) { this.rm(g); this.tangle(b, 2.5, g); }
      else if (g.k === "mamac" && d < 3 && t > g.t + 1) { this.rm(g); this.tangle(b, 3, g); }
      else if (g.k === "bomba") { if (!g.a && d < 6 && t > g.t + 1.5) { g.a = t; this.emit({ k: "bip", x: g.x, y: g.y, z: g.z }); } if (g.a && t > g.a + .9) { this.rm(g); this.emit({ k: "bum", x: g.x, y: g.y, z: g.z }); if (d < 7.5) this.hurt(g.o, "bomba"); if (S.end) return; for (const id in this.P) if (id !== this.pid) { const h = this.P[id], dd = Math.hypot(h.x - g.x, h.z - g.z); if (dd < 7) this.push(id, h.x - g.x, h.z - g.z, 8); } } }
    }
    // izmet
    const big = S.ev.includes("div") ? 2.6 : 1; for (const q of [...this.poops]) { q.vy -= 18 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; let hit = null; for (const id in this.P) if (id !== this.pid) { const h = this.P[id]; if (Math.hypot(h.x - q.x, h.z - q.z) < 1.25 * big && q.y < h.y + 2.1 && q.y > h.y - .5) hit = id; } const fl = W.groundY(q.x, q.z); let sol = q.y <= Math.max(fl, W.RIVER.water); W.near(q.x, q.z, .1, c => { if (q.x > c.x0 && q.x < c.x1 && q.z > c.z0 && q.z < c.z1 && q.y < c.y1 && q.y > c.y0) sol = true; }); if (hit || sol) { this.poops.splice(this.poops.indexOf(q), 1); for (const g of [...S.gad]) if (Math.hypot(g.x - q.x, g.y - q.y, g.z - q.z) < 2.8 * big) { this.rm(g); this.emit({ k: "kvar", x: g.x, y: g.y, z: g.z, w: g.k }); } if (hit) { S.players[hit].poop++; S.players[this.pid].hits++; if (this.br[hit]) this.br[hit].blind = t + 4; } this.emit({ k: "pljas", x: q.x, y: q.y, z: q.z, id: hit, big }); } }
    // teta Ruža tjera one koji čekaju kraj nje
    const rz = W.ruzaSpots[S.ruza]; this.camp ??= {}; for (const id in this.P) if (id !== this.pid) { const h = this.P[id], d = Math.hypot(h.x - rz.x, h.z - rz.z); if (d < RUZA_R && Math.abs(h.y - rz.y) < 4) { this.camp[id] = (this.camp[id] || 0) + dt * (d < 5 ? 3 : 1); if (this.camp[id] > 3) { this.camp[id] = 0; this.push(id, h.x - rz.x, h.z - rz.z, 15); this.emit({ k: "torba", id, x: h.x, y: h.y, z: h.z }); } } else this.camp[id] = Math.max(0, (this.camp[id] || 0) - dt); }
    for (const i in S.dead) if (t > S.dead[i]) delete S.dead[i];
  }
  push(id, dx, dz, f) { const l = Math.hypot(dx, dz) || 1, a = { k: "guraj", id, vx: dx / l * f, vy: 7, vz: dz / l * f }; if (this.br[id]) applyPush(this.P[id], a); else this.emit(a); }
  tangle(b, s, g) { const S = this.S; S.reveal = Math.max(S.reveal, S.t + s + .5); this.emit({ k: "mreza", x: b.x, y: b.y, z: b.z, s, w: g.k }); S.net = S.t + s; if (this.br[this.pid]) b.stun = s; }
  rm(g) { const a = this.S.gad; a.splice(a.indexOf(g), 1); }
  hurt(by, how) { const S = this.S, b = this.bird(); if (S.end || S.t < S.safe) return false; S.lives--; S.safe = S.t + HIT_SAFE; if (S.players[by]) S.players[by].hits++; this.emit({ k: "pogodak", x: b.x, y: b.y, z: b.z, by, how, lives: S.lives }); if (S.carry) { S.carry = 0; let y = birdFloor({ x: b.x, y: b.y, z: b.z }); if (y < -1) y = W.RIVER.water; S.drop = { x: b.x, y: y + .3, z: b.z }; S.noPick = S.t + 2; } b.stun = 0; if (S.lives <= 0) this.finish("lovci", by); return true; }
  finish(win, by) { const S = this.S; S.end = { win, by, v: this.R() * 2 | 0, t: S.t }; this.emit({ k: "kraj", win, by }); }
  deliver() {
    const S = this.S; S.carry = 0; S.done++; const r = W.ruzaSpots[S.ruza]; this.emit({ k: "dostava", n: S.done, x: r.x, y: r.y, z: r.z }); if (S.done >= S.need) return this.finish("golub", this.pid);
    S.round++; S.roundT = 0; S.hungry = 0; S.reveal = 0; const pool = EVENT_IDS.filter(e => !S.ev.includes(e) && !(this.used ??= []).includes(e)); if (pool.length < 2) this.used = []; const n = S.round >= 4 ? 2 : 1, src = pool.length >= n ? pool : EVENT_IDS.filter(e => !S.ev.includes(e)); S.ev = []; for (let i = 0; i < n; i++) S.ev.push(src.splice(this.R() * src.length | 0, 1)[0]); this.used.push(...S.ev); this.pickLetter(); this.pickRuza(); S.safe = Math.max(S.safe, S.t + 2); this.emit({ k: "runda", n: S.round, ev: S.ev });
  }
  // radnje igrača
  act(id, a) {
    const S = this.S, me = S.players[id]; if (!me || S.end) return; const t = S.t;
    if (a.a === "pucanj") return this.emit({ k: "pucanj", id, w: me.role, o: a.o, d: a.d }, id);
    if (a.a === "pogodi" && me.role !== "golub") { const p = this.P[id], b = this.bird(); if (a.w === "golub") { if (Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z) < TYPES[me.role].weapon.range + 25) this.hurt(id, "metak"); } else if (a.w === "dvojnik" && S.dec && !S.dec.pop.includes(a.i)) { S.dec.pop.push(a.i); this.emit({ k: "lazni", id, x: a.x, y: a.y, z: a.z }); } else if (a.w === "jato") this.emit({ k: "lazni", id, x: a.x, y: a.y, z: a.z, j: 1 }); else if (a.w === "zivotinja" && !S.dead[a.i] && FAUNA[a.i]) { S.dead[a.i] = t + 30; const c = ANIMALS[FAUNA[a.i].k].coins; me.coins += c; this.emit({ k: "lovina", id, i: a.i, x: a.x, y: a.y, z: a.z, c }); } return; }
    if (a.a === "alat" && me.role !== "golub") { const T = TYPES[me.role].tools.find(q => q.id === a.id); if (!T || t < (me.cd[T.id] || 0) - .4 || S.wait > 0 && 0) return; me.cd[T.id] = t + T.cd; if (T.id === "raketa") { S.reveal = Math.max(S.reveal, t < S.inv ? 0 : t + 3); return this.emit({ k: "raketa", id, x: a.x, y: a.y, z: a.z }); } const own = S.gad.filter(g => g.o === id && g.k === T.id); if (own.length >= T.max) this.rm(own[0]); S.gad.push({ g: S.gid++, k: T.id, x: a.x, y: a.y, z: a.z, o: id, t }); return this.emit({ k: "postavio", id, w: T.id, x: a.x, y: a.y, z: a.z }); }
    if (id !== this.pid) return;
    if (a.a === "skill" && t >= S.skillAt) { const k = SKILLS[S.skill], b = this.bird(); S.skillAt = t + k.cd + k.time; if (S.skill === "nevidljiv") { S.inv = t + k.time; S.reveal = Math.min(S.reveal, t); } else if (S.skill === "dvojnik") S.dec = { t, x: b.x, y: b.y, z: b.z, yaw: b.yaw, pop: [], u: t + k.time }; else if (this.br[id]) b.turbo = k.time; this.emit({ k: "skill", s: S.skill, x: b.x, y: b.y, z: b.z }); }
    if (a.a === "izmet" && t > (this.pt || 0)) { this.pt = t + 1; const q = { x: a.x, y: a.y, z: a.z, vx: a.vx, vy: a.vy, vz: a.vz }; this.poops.push(q); this.emit({ k: "izmet", ...q }); }
  }
  // ---------------- bot lovac ----------------
  botHunter(id, dt) {
    const S = this.S, p = this.P[id], B = this.br[id], T = TYPES[S.players[id].role], w = T.weapon, b = this.bird(), t = S.t, R = Math.random; B.dl ??= .1 * R(); const eye = { x: p.x, y: p.y + EYE, z: p.z }, blind = t < (B.blind || 0);
    if (S.wait) { stepHunter(p, { f: 0, r: 0, yaw: p.yaw }, dt, S.ev); return; }
    if ((B.dl -= dt) < 0) { B.dl = .16; const D = Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z), lim = S.ev.includes("magla") ? 65 : S.ev.includes("noc") ? 90 : 135, sm = b.perched ? .45 : 1; const fov = Math.abs(wrap(Math.atan2(-(b.x - eye.x), -(b.z - eye.z)) - p.yaw)) < 1.05 || D < 18 || B.vis || t < S.reveal; B.vis = fov && !blind && t > S.inv && D < (b.perched === 2 ? 20 : lim * sm) && W.sees(eye, b); if (!B.vis && S.dec && t < S.dec.u) { const q = decoyAt(S.dec, 0, t); if (!S.dec.pop.includes(0) && W.sees(eye, q)) { B.vis = true; B.fake = q; } } else B.fake = null; if (B.vis) { B.see += .16; B.last = { x: b.x, z: b.z, t }; } else B.see = Math.max(0, B.see - .1); if (t < S.reveal) B.last = { x: b.x, z: b.z, t }; }
    // kamo ide
    if (t > B.next || !B.path.length && t > (B.idle || 0)) { B.next = t + 6 + R() * 5; const nums = Object.keys(this.br).indexOf(id); let g; if (B.last && t - B.last.t < 7) g = B.last; else if (S.carry || S.drop && R() < .6) { const z = S.carry ? W.ruzaSpots[S.ruza] : S.drop, a = R() * 6.28, d = 17 + R() * 14; g = { x: z.x + Math.cos(a) * d, z: z.z + Math.sin(a) * d }; } else { const z = W.letterSpots[S.zones[(nums + (R() < .25 ? 1 : 0)) % 2]], a = R() * 6.28, d = 8 + R() * 16; g = { x: z.x + Math.cos(a) * d, z: z.z + Math.sin(a) * d }; } B.path = findPath(p.x, p.z, clamp(g.x, -150, 150), clamp(g.z, -150, 150)); B.idle = t + 2; }
    const tgt = B.fake || b, D = Math.hypot(tgt.x - eye.x, tgt.y - eye.y, tgt.z - eye.z), can = B.vis && B.see > .75 && D < w.range * (S.players[id].role === "strijelac" ? .6 : .85); let f = 0, yaw = p.yaw, pitch = 0, r = 0;
    if (B.path.length) { const [x, z] = B.path[0]; if (Math.hypot(x - p.x, z - p.z) < 1.5) B.path.shift(); yaw = Math.atan2(-(x - p.x), -(z - p.z)); f = 1; }
    const mv = yaw; B.aim = 0; if (B.vis) { const tt = D / w.speed, lx = tgt.x + (tgt.vx || 0) * tt, ly = tgt.y + (tgt.vy || 0) * tt, lz = tgt.z + (tgt.vz || 0) * tt; yaw = Math.atan2(-(lx - eye.x), -(lz - eye.z)); pitch = Math.atan2(ly - eye.y, Math.hypot(lx - eye.x, lz - eye.z)); if (can) B.aim = 1; }
    p.yaw = wrap(p.yaw + wrap(yaw - p.yaw) * damp(7, dt)); p.pitch = lerp(p.pitch, pitch, damp(7, dt)); const df = wrap(mv - p.yaw); const inp = { yaw: p.yaw, f: f * Math.cos(df), r: -f * Math.sin(df), sprint: !B.aim, aim: B.aim, jump: false }; const x0 = p.x, z0 = p.z; if (B.jump > 0) { B.jump -= dt; inp.jump = true; inp.r = B.side; } stepHunter(p, inp, dt, S.ev); if (f && !p.launch && !p.stun) { B.st = (B.st || 0) + (Math.hypot(p.x - x0, p.z - z0) < 1.2 * dt ? dt : -dt * 2); if (B.st < 0) B.st = 0; if (B.st > .5) { B.st = 0; B.jump = .4; B.side = R() < .5 ? 1 : -1; if ((B.stk = (B.stk || 0) + 1) % 3 === 0) B.next = 0; } }
    p.aim = B.aim; B.cool -= dt; B.rel = Math.max(0, (B.rel || 0) - dt); p.rel = B.rel ? 1 - B.rel / w.reload : 0; if (B.mag === 99) B.mag = w.mag;
    if (can && !B.rel && B.cool <= 0 && Math.abs(wrap(yaw - p.yaw)) < .08 && t > S.safe - .8) {
      B.cool = w.gap * (1.4 + R() * 1.4) + .35; if (--B.mag <= 0) { B.mag = w.mag; B.rel = w.reload * 1.15; } const nh = Object.keys(S.players).length - 1, gs = () => (R() + R() + R() - 1.5) * 1.15, V = Math.hypot(b.vx, b.vy, b.vz), sg = (.036 + V * .0034 + (Math.hypot(p.vx, p.vz) > 3 ? .02 : 0)) * (1 + 1.2 / (B.see + .3)) * (-.2 + nh * .85) * ({ strijelac: .85, zamkar: 1.2, tehnicar: 2.1 })[S.players[id].role], ey = gs() * sg, ep = gs() * sg, yy = yaw + ey, pp = pitch + ep, d = [-Math.sin(yy) * Math.cos(pp), Math.sin(pp), -Math.cos(yy) * Math.cos(pp)]; this.emit({ k: "pucanj", id, w: S.players[id].role, o: [eye.x + d[0] * .7, eye.y - .1, eye.z + d[2] * .7], d }); this.shots = (this.shots || 0) + 1; B.near = t;
      const off = Math.hypot(ey * Math.cos(pitch) * D, ep * D, gs() * (.8 + V * .12)), rad = (S.ev.includes("div") ? 1.7 : .62) + (w.pellets > 1 ? D * .008 : 0); if (off < rad && (w.pellets < 2 || R() < clamp(1.35 - D / 45, .1, 1))) setTimeout2(this, D / w.speed, () => { if (S.end) return; if (B.fake) { if (S.dec && !S.dec.pop.includes(0)) { S.dec.pop.push(0); this.emit({ k: "lazni", id, x: tgt.x, y: tgt.y, z: tgt.z }); } } else this.hurt(id, "metak"); }); else if (!B.fake) b.scare = t;
    }
    // oprema
    B.tool = (B.tool ?? 3 + R() * 5) - dt; if (B.tool < 0) { B.tool = 2.5 + R() * 4; const me = S.players[id], ready = T.tools.filter(q => t > (me.cd[q.id] || 0)); if (ready.length) { const q = ready[R() * ready.length | 0], L = S.zones.map(z => W.letterSpots[z]).concat(S.carry ? [W.ruzaSpots[S.ruza]] : []).filter(l => Math.hypot(l.x - p.x, l.z - p.z) < 26 && Math.abs(l.y - p.y) < 6); if (q.id === "raketa") { if (!B.last || t - B.last.t > 8) this.act(id, { a: "alat", id: q.id, x: p.x, y: p.y + 2, z: p.z }); } else if (L.length || q.id === "radar" || R() < .12) { const l = L[0], a = R() * 6.28, d = q.id === "radar" ? 0 : 2 + R() * 3.5, x = l && q.id !== "radar" ? l.x + Math.cos(a) * d : p.x, z = l && q.id !== "radar" ? l.z + Math.sin(a) * d : p.z; let y = birdFloor({ x, y: (l ? l.y : p.y) + 1, z }); if (y > -1) this.act(id, { a: "alat", id: q.id, x, y, z }); } } }
  }
  // ---------------- bot golub ----------------
  botBird(id, dt) {
    const S = this.S, p = this.P[id], B = this.br[id], t = S.t, R = Math.random, g = this.target(), ty = g.y + (S.carry ? 1.6 : .8); let dx = g.x - p.x, dz = g.z - p.z; const d = Math.hypot(dx, dz), dy = ty - p.y; B.dl ??= 0; B.in ??= { yaw: p.yaw, pitch: 0 }; const I = B.in; let foe = 99, fh = null; for (const h in this.P) if (h !== id) { const q = this.P[h], e = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); if (e < foe) { foe = e; fh = q; } }
    I.up = false; const hot = t - (p.scare ?? -9) < 2.5 || t < S.safe;
    if (p.perched) { I.brake = false; I.fwd = false; if (B.wait === undefined) B.wait = t + 1.5 + R() * 2; I.yaw = p.yaw + Math.sin(t) * .4 * dt; if (p.en > 88 && t > B.wait || hot && p.en > 25 || foe < 14 && p.en > 20) { B.rest = null; B.wait = undefined; I.up = true; I.yaw = Math.atan2(-dx, -dz); } stepBird(p, I, dt, S.ev); return; } B.wait = undefined;
    if ((B.dl -= dt) < 0) {
      B.dl = .11; let gx = g.x, gy = ty, gz = g.z, near = d;
      if (p.en < 30 && !B.rest && !(d < 35)) { let best = 1e9; for (const c of W.crowns) { const e = Math.hypot(c.x - p.x, c.z - p.z) + (foe < 40 && fh ? 30 / (1 + Math.hypot(c.x - fh.x, c.z - fh.z)) : 0); if (e < best) { best = e; B.rest = c; } } for (const q of W.W.tops) { const x = (q[0] + q[2]) / 2, z = (q[1] + q[3]) / 2, e = Math.hypot(x - p.x, z - p.z) + Math.max(0, q[4] - p.y) * 2; if (e < best) { best = e; B.rest = { x, y: q[4] + .5, z, r: 0 }; } } } if (B.rest) { gx = B.rest.x; gy = B.rest.y; gz = B.rest.z; near = Math.hypot(gx - p.x, gz - p.z); }
      const far = near > 34, cr = far ? Math.max(gy + 6, p.x < -25 || gx < -40 ? 46 : 27) : gy; let yaw = Math.atan2(-(gx - p.x), -(gz - p.z)) + Math.sin(t * 1.7) * (hot ? .55 : .12) * (near > 14 ? 1 : 0), pitch = far ? clamp((cr - p.y) * .05, -.5, .42) : Math.atan2(gy - p.y, Math.max(near, .5)); if (near < 25 && Math.abs(gy - p.y) > near * 1.3) yaw += 1.1; let best = -1e9, bY = yaw, bP = pitch; const look = 8 + p.sp * 1.1;
      for (const oy of [0, .35, -.35, .8, -.8, 1.4, -1.4]) for (const op of [0, .45, .95, -.4]) { const y = yaw + oy, q = clamp(pitch + op, -1.2, 1.15), c = Math.cos(q), vx = -Math.sin(y) * c, vy = Math.sin(q), vz = -Math.cos(y) * c; let e = Math.min(W.ray(p.x, p.y, p.z, vx, vy, vz, look), W.ray(p.x + vz * .7, p.y, p.z - vx * .7, vx, vy, vz, look), W.ray(p.x - vz * .7, p.y, p.z + vx * .7, vx, vy, vz, look)); if (e >= Math.min(look, near) - .8) e = look; const s = e / look * 6 - Math.abs(oy) * 1.5 - Math.abs(op) * 1.4 - Math.abs(wrap(y - p.yaw)) * .3; if (s > best) { best = s; bY = y; bP = q; } if (!oy && !op && e === look) break; }
      I.yaw = bY; I.pitch = bP; I.near = near; I.brake = near < 7 && p.sp > 16 || !!B.rest && near < 9 && Math.abs(gy - p.y) < 5; I.boost = (hot || foe < 34 || near < 40) && p.en > (near < 40 ? 15 : 48) && !I.brake; I.fwd = !I.brake; if (B.lx !== undefined && Math.hypot(p.x - B.lx, p.y - B.ly, p.z - B.lz) < .25) { if ((B.sk = (B.sk || 0) + 1) > 6) { B.esc = t + 1.2; B.sk = 0; B.ey = R() * 6.28; } } else B.sk = 0; B.lx = p.x; B.ly = p.y; B.lz = p.z; if (B.g !== gx + gz) { B.g = gx + gz; B.mn = 1e9; } { const e = Math.hypot(near, gy - p.y); if (e < B.mn - 2) { B.mn = e; B.mt = t; } else if (t - B.mt > 9) { B.esc = t + 1.6; B.ey = R() * 6.28; B.mt = t; B.mn = 1e9; if (B.rest) B.rest = null; } } if (t < (B.esc || 0)) { I.yaw = B.ey; I.pitch = .9; I.boost = I.fwd = true; I.brake = false; }
      if (t >= S.skillAt && (hot && foe < 75 || foe < 30 && R() < .1)) this.act(id, { a: "skill" }); if (fh && t > (B.poop || 0)) { const hd = Math.hypot(fh.x - p.x, fh.z - p.z), fall = Math.sqrt(2 * Math.max(1, p.y - fh.y) / 18), px = p.x + p.vx * .8 * fall, pz = p.z + p.vz * .8 * fall; if (Math.hypot(px - fh.x, pz - fh.z) < 3.5) { B.poop = t + 4.5; this.act(id, { a: "izmet", x: p.x, y: p.y - .4, z: p.z, vx: p.vx * .8, vy: Math.min(0, p.vy) - 1, vz: p.vz * .8 }); } }
    }
    p.noland = !B.rest; stepBird(p, I, dt, S.ev);
  }
}
// odgoda u vremenu igre, da radi i kad je igra pauzirana
function setTimeout2(g, d, f) { (g.q ??= []).push([g.S.t + d, f]); if (!g.wrapped) { g.wrapped = 1; const u = g.update.bind(g); g.update = dt => { u(dt); g.q = g.q.filter(([t, f]) => t > g.S.t || (f(), false)); }; } }
export function applyPush(p, a) { p.vx = a.vx; p.vy = a.vy; p.vz = a.vz; p.ground = false; p.knock = true; p.stun = .5; }
