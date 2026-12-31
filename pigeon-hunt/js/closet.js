// Ormar: smiješne stvari za glavu koje se otključavaju podvizima. Nosi ih i lovac i golub, pa se vidi tko je tko.
// Po meču se otvara najviše jedna, da svaki meč ima svoju. Sve ostaje na uređaju igrača.
import { hatOf } from "./hats.js";
export const ITEMS = [ // ključ, ime, što treba napraviti, kako je dobiveno, brojač, koliko
  ["gnijezdo", "Bird's nest", "Sit on a hunter's head", "You sat on a hunter's head.", "sesir", 1],
  ["pizza", "Pizza", "Deliver 2 letters", "2 letters delivered. Here is your pizza.", "dost", 2],
  ["krafna", "Donut", "Eat 10 golden crumbs", "You ate 10 golden crumbs.", "njam", 10],
  ["cunj", "Traffic cone", "Get carried away by the flock", "The flock carried you away.", "let", 1],
  ["rola", "Toilet roll", "Poop on 5 people", "You pooped on 5 people.", "kaka", 5],
  ["gljiva", "Toadstool", "Steal the pigeon's body 5 times", "You stole 5 bodies.", "ukrao", 5],
  ["kaktus", "Cactus", "Deliver a letter without feathers", "You delivered a letter without feathers.", "golo", 1],
  ["propeler", "Propeller cap", "Steal the body right in front of Aunt Rose", "You stole the body right in front of Aunt Rose.", "blizu", 1],
  ["tava", "Frying pan", "Blow up as the bomb", "You blew up. Medium rare.", "puk", 1],
  ["riba", "Fish", "Land on your belly 5 times", "5 belly flops. You swim like a fish.", "ploc", 5],
  ["torta", "Birthday cake", "Win 5 matches", "5 wins. Blow out the candles!", "pob", 5],
  ["disko", "Disco ball", "Win 3 matches in a row", "3 wins in a row!", "niz", 3]
].map(([k, n, how, did, c, z], i) => ({ k, n, how, did, c, z, i }));
const by = k => ITEMS.find(q => q.k === k), ok = k => by(k) ? k : "";
export const worn = st => { const k = st.get("hat", ""); return st.get("hats", []).includes(k) ? k : ""; };
export const clean = ok, count = st => st.get("hats", []).length;
// nakon meča: zbroji podvige, otvori najviše jednu novu stvar i odmah je stavi na glavu
export function after(st, my, won, streak) {
  const c0 = st.get("cl", {}), c = { ...c0 }, own = [...st.get("hats", [])]; for (const k of new Set(ITEMS.map(q => q.c))) if (my[k] && k !== "pob" && k !== "niz") c[k] = (c[k] || 0) + my[k];
  if (won) { c.pob = (c.pob || 0) + 1; c.niz = Math.max(c.niz || 0, streak || 1); } st.set("cl", c);
  const has = q => (c[q.c] || 0) >= q.z, now = q => (c0[q.c] || 0) < q.z, wait = ITEMS.filter(q => !own.includes(q.k) && has(q)).sort((a, b) => now(b) - now(a) || a.i - b.i), n0 = wait.shift(), neu = n0 ? { ...n0, old: !now(n0) } : null; if (neu) { own.push(neu.k); st.set("hats", own); st.set("hat", neu.k); }
  const next = ITEMS.filter(q => !own.includes(q.k) && !has(q)).map(q => ({ ...q, v: c[q.c] || 0 })).sort((a, b) => b.v / b.z - a.v / a.z || a.i - b.i)[0] || null;
  return { neu, next, more: wait.length, n: own.length };
}
// tko što nosi: ljudi svoje, a botovi po imenu, uvijek isto i nikad isto kao netko drugi u meču
export function dress(ps, of, bots) {
  const used = new Set(); for (const p of ps) { p.hat = p.bot ? "" : ok(of(p.id)); if (p.hat) used.add(p.hat); } if (!bots) return ps;
  for (const p of ps) if (p.bot) { const h = [...p.name].reduce((a, q) => a * 31 + q.charCodeAt(0) >>> 0, 7 + (window.__hatn | 0)); if (h % 10 > 6) continue; for (let i = 0; i < ITEMS.length; i++) { const k = ITEMS[(h + i) % ITEMS.length].k; if (!used.has(k)) { p.hat = k; used.add(k); break; } } } return ps;
}
const low = t => t[0].toLowerCase() + t.slice(1);
const pic = (q, off) => `<i class="hi${off ? " off" : ""}" style="background-position:${q.i % 6 * 20}% ${q.i > 5 ? 100 : 0}%"></i>`, bar = q => q.z > 1 ? `<u><s style="width:${Math.min(100, q.v / q.z * 100)}%"></s></u><em>${Math.min(q.v, q.z)}/${q.z}</em>` : "";
// kućica na kraju meča: nova stvar ili ona kojoj je igrač najbliži
export function endCard(r) {
  if (r.neu) return `${pic(r.neu)}<span><b>New hat: ${r.neu.n}!</b>${r.neu.old ? "You earned it in an earlier match." : r.neu.did}<small>${r.more ? ["One more is waiting. Play again to open it.", "There is another one. It opens after the next match.", "The next one is already yours. Play again to see it."][r.neu.n.length % 3] : r.next ? `Next: ${low(r.next.how)}${r.next.z > 1 ? ` (${r.next.v}/${r.next.z})` : ""}` : "That's all of them!"}</small></span>`;
  return r.next ? `${pic(r.next, 1)}<span><b>Next hat: ${r.next.how}</b>${bar(r.next) || "Do it once and it's yours."}</span>` : "";
}
export function grid(st) { const c = st.get("cl", {}), own = st.get("hats", []), w = worn(st); return ITEMS.map(q => { const o = own.includes(q.k); q = { ...q, v: c[q.c] || 0 }; return `<button type="button" data-k="${o ? q.k : ""}" class="${o ? q.k === w ? "on" : "" : "no"}" ${o ? `aria-pressed="${q.k === w}"` : "disabled"}>${pic(q, !o)}<b>${o ? q.n : q.v >= q.z ? "Play one match to open it" : q.how}</b>${o ? "" : bar(q)}</button>`; }).join(""); }
export const icon = k => { const q = by(k); return q ? pic(q) : ""; };
