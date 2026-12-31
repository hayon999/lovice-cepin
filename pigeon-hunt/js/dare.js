// Izazov prijatelju: ono što je u isječku postaje zadatak. Piše na kraju videa, putuje u poveznici i QR kodu, a igra sama javi kad je izvedeno.
// vrsta: [tekstovi (prvi vrijedi za poveznicu, ostali da se kraj videa ne ponavlja), iznenađenje bez kojeg se ne može izvesti, način igre]
const KIND = {
  duel: [["Win a showdown. First at NOW!", "Be faster than your best friend.", "Stop a friend one step from winning."]],
  hat: [[n => `Sit on a friend's head for ${n} seconds.`]], dodge: [[n => `Dodge ${n} attacks in a row.`]], stay: [[n => `Stay the pigeon for ${n} seconds.`, "Take it back. If you can.", "Try to keep it longer."]],
  hands: [["Catch the pigeon with your bare hands.", "Jump at the pigeon. Don't miss.", "One jump. One pigeon. Go."], "ruke"], ladder: [["Use a friend as a ladder."]], boing: [["Catch a pigeon off a trampoline."]], land: [["Land on a friend."]], poop: [["Hit a friend from above."]], lap: [["Ruin somebody's victory lap."]],
  naked: [["Fly home with no feathers."], "goli"], home: [["Beat your friends to Aunt Rose."]], find: [["Find the pigeon before your friends do."]], quiet: [[n => `Hide for ${n} seconds. Don't laugh.`]], face: [["Eat right behind a friend's back."]], pretzel: [["Steal a friend's pretzel. Walk away.", "Steal your best friend's pretzel.", "Rob a friend. Look innocent."]],
  giant: [["Become a giant pigeon. Then fly for your life."], "div"], wrong: [["Shoot the wrong pigeon. Then run."]], slap: [["Get slapped by a pigeon."]], ride: [["Get carried away by the flock."]], clutch: [["Win in the last second."], "", "v"], late: [["Steal the win one second before the end.", "Steal the pigeon right before the win."]],
  dance: [["Dance the whole song. Don't trip.", "Dance with the pigeons. No mistakes."], "disko"], goal: [["Score a goal with your best friend."], "lopta"], ball: [["Be the ball. Make a friend miss."], "lopta"], egg: [["Be the last one on an egg."], "jaja"], statue: [["Push a friend when she turns around."], "kipovi"],
  last: [["Be the last human."], "zaraza"], hop: [[n => n > 1 ? `${n > 2 ? "Three" : "Two"} friends dive at you. One jump.` : "A friend dives at you. Jump."], "zaraza"], push: [["Push a friend to the pigeons. Stay friends."], "zaraza"], bomb: [["Pass the bomb in the last second."], "krumpir"], shove: [["Push a friend into the bomb. Stay friends."], "krumpir"],
};
const cnt = {}; // koliko je puta koja vrsta već bila na kraju videa
export const dareText = (k, n = 1, i = 0) => { const T = KIND[k]?.[0]; if (!T) return ""; const q = T[i % T.length]; return typeof q === "string" ? q : q(n); };
export const dareTw = k => KIND[k]?.[1] || "", dareGoal = k => KIND[k]?.[2] || (KIND[k]?.[1] ? "z" : "p");
// isječak -> [vrsta, broj]
export function dareFrom(c) {
  const m = c.meta, t = c.type;
  switch (t) {
    case "sesir": return ["hat", Math.max(3, Math.ceil(m.s - .05))]; case "niz": return ["dodge", m.n]; case "izmak": return ["dodge", 2]; case "krada": return ["stay", 15]; case "sek": return ["late", 1]; case "zamjena": return m.ld ? ["ladder", 1] : m.j ? ["hands", 1] : ["stay", 15];
    case "duel": return ["duel", 1]; case "kako": return ["hands", 1]; case "tram": return ["boing", 1]; case "skok": return [m.t0 || m.lap ? "land" : "hands", 1]; case "trbuh": return ["hands", 1]; case "gur": return [m.bm ? "shove" : "push", 1]; case "zaraza": case "zadnji": case "vrt": return ["last", 1]; case "hop": return ["hop", Math.min(3, m.n)];
    case "bomba": return ["bomb", 1]; case "skinut": return ["lap", 1]; case "nosi": return ["ride", 1]; case "perje": return ["naked", 1]; case "stigao": return [m.nk ? "naked" : "home", 1]; case "glas": case "kruli": case "stuc": return ["quiet", 15]; case "tdiv": return ["giant", 1];
    case "izmet": return ["poop", 1]; case "kriva": return ["wrong", 1]; case "pob": return ["clutch", 1]; case "gol": return ["goal", 1]; case "ole": return ["ball", 1]; case "jaj": return ["egg", 1]; case "kip": return ["statue", 1]; case "samar": return ["slap", 1]; case "disko": return ["dance", 1]; case "lice": return ["face", 1]; case "dzep": return ["pretzel", 1]; case "suzi": case "cink": case "pogodi": return ["find", 1];
  } return ["", 0];
}
export function dareOf(c) { const [k, n] = dareFrom(c); if (!k) return ""; c.dv ??= cnt[k] = (cnt[k] ?? -1) + 1; return dareText(k, n, c.dv); }
// tko je u ovom trenutku nešto izveo: [ime, vrsta, broj]; ovime se mjeri izazov
export function did(c) {
  const m = c.meta, n = c.names[m.id], b = c.birdName;
  switch (c.type) {
    case "duel": return [m.W, "duel", 1]; case "tram": return [m.hit ? m.who : "", "boing", 1]; case "sesir": return [b, "hat", m.s]; case "niz": return [b, "dodge", m.n]; case "izmak": return [b, "dodge", 1]; case "sek": return [m.thief, "late", 1]; case "zamjena": return [m.thief, m.ld ? "ladder" : m.j ? "hands" : "", 1]; case "skok": return [n, m.t0 || m.lap ? "land" : "", 1]; case "gur": return [n, m.bm ? "shove" : "push", 1];
    case "zadnji": return [m.win ? n : "", "last", 1]; case "vrt": return [n, "last", 1]; case "hop": return [n, "hop", m.n]; case "bomba": return [m.s < 3.5 ? m.was : "", "bomb", 1]; case "skinut": return [n, "lap", 1]; case "nosi": return [n, "ride", 1]; case "stigao": return [b, m.nk ? "naked" : "home", 1];
    case "izmet": return [m.who, "poop", 1]; case "kriva": return [n, "wrong", 1]; case "pob": return [b, "clutch", 1]; case "gol": return [n, "goal", 1]; case "ole": return [b, "ball", 1]; case "jaj": return [n, "egg", 1]; case "kip": return [m.by ? c.names[m.by] : "", "statue", 1]; case "tdiv": return [b, "giant", 1]; case "samar": return [n, "slap", 1]; case "lice": return [b, "face", 1]; case "dzep": return [b, "pretzel", 1];
  } return ["", "", 0];
}
export const same = (k, d) => k === d || k === "naked" && d === "home" || (k === "ladder" || k === "boing") && d === "hands"; // teža izvedba vrijedi i za lakši izazov
// poveznica: ?d=hat.4.Ana.Luka
const cl = s => String(s || "").replace(/[<>"&.]/g, "").replace(/\s+/g, " ").trim().slice(0, 14);
export const base = () => (typeof window !== "undefined" && window.__url) || `${location.origin}${location.pathname.replace(/index\.html$/, "")}`;
export const dareUrl = (k, n, a, f) => `${base()}?d=${[k, n, cl(a), cl(f)].map(encodeURIComponent).join(".").replace(/\.+$/, "")}`;
export function readDare(q) { const [k, n, a, f] = String(q || "").split("."); if (!KIND[k]) return null; return { k, n: Math.max(1, Math.min(99, parseInt(n) || 1)), a: cl(a), f: cl(f) }; }
