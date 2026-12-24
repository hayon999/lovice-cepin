// Pravila i podaci igre. Ovdje se najlakše mijenja balans.
export const HALF = 160;            // pola širine mape u metrima
export const PIGEON_LIVES = 3;
export const LETTERS = { min: 3, max: 7, def: 3 };
export const HUNTERS = { min: 2, max: 4, def: 3 };
export const ROUND_TIME = 120;      // nakon toga golub ogladni i lovci ga vide
export const START_DELAY = 6;       // prednost goluba na početku (s)
export const HIT_SAFE = 5.5;        // neranjivost nakon pogotka (s)
export const STARVE = 30;           // toliko sekundi nakon gladi golub gubi život, i tako redom
export const HIGH = 45;             // iznad ove visine lovci stalno vide goluba, a vjetar ga gura dolje
export const HINT_R = 15;           // radar i raketa za glumca pokažu samo krug ovog polumjera (m)
export const BOT_AIM = { 1: .3, 2: .4, 3: .8, 4: 1.2 }; // rasipanje botova po broju lovaca, više je lakše za goluba
export const botEase = need => 1 + (need - 3) * .45;    // više pisama, sporiji i neprecizniji botovi
export const COO = 12;              // svakih toliko sekundi glumac mora zagukati
export const BOLD_R = 6;            // gluma ovako blizu lovca puni snagu i skill
// golub zarađuje coine dok glumi, a lovac ga gleda i ne puca: coina u sekundi po lovcu
export const WATCH = [[6, 2], [12, 1], [30, .4]], WATCH_FOV = .5, POSE_BONUS = 1.5;
export const PRANKS = [
  { id: "dojava", name: "Lažna dojava", cost: 8, time: 9, desc: "Lovci dobiju krug na krivom mjestu." },
  { id: "kape", name: "Kape za sve", cost: 15, time: 12, desc: "Svi golubovi nose poštarsku kapu." },
  { id: "ruza", name: "Pozovi Ružu", cost: 20, range: 40, desc: "Teta Ruža opali torbicom najbližeg lovca." },
];
export const PICK_R = 4, DROP_R = 5, RUZA_R = 13;

export const TYPES = {
  strijelac: {
    name: "Brko", role: "Strijelac", color: "#4f8a3c",
    desc: "Precizna puška s nišanom. Signalna raketa na trenutak otkrije goluba.",
    weapon: { name: "Puška", mag: 5, reload: 2.4, gap: .95, speed: 230, spread: .0015, hip: .02, pellets: 1, range: 260, zoom: 22, kick: .05 },
    tools: [{ id: "raketa", name: "Signalna raketa", cd: 22 }],
  },
  zamkar: {
    name: "Zorka", role: "Zamkarica", color: "#c7702b",
    desc: "Sačmarica izbliza. Postavlja mreže, a krivo od dva pisma pretvara u zamku.",
    weapon: { name: "Sačmarica", mag: 2, reload: 1.9, gap: .4, speed: 130, spread: .045, hip: .055, pellets: 9, range: 55, zoom: 52, kick: .08 },
    tools: [{ id: "mreza", name: "Mreža", cd: 14, max: 3 }, { id: "mamac", name: "Lažno pismo", cd: 26 }],
  },
  tehnicar: {
    name: "Štef", role: "Tehničar", color: "#2f7fb8",
    desc: "Brzi pištolj. Radar otkriva goluba u blizini, a senzorna bomba eksplodira kad proleti.",
    weapon: { name: "Pištolj", mag: 12, reload: 1.5, gap: .17, speed: 170, spread: .008, hip: .02, pellets: 1, range: 110, zoom: 45, kick: .025 },
    tools: [{ id: "radar", name: "Radar", cd: 18, max: 2 }, { id: "bomba", name: "Senzorna bomba", cd: 20, max: 2 }],
  },
};
export const TYPE_IDS = Object.keys(TYPES);

export const SKILLS = {
  nevidljiv: { name: "Nevidljivost", time: 5, cd: 24, desc: "5 sekundi te lovci ne vide." },
  dvojnik: { name: "Dvojnici", time: 9, cd: 20, desc: "Tri lažna goluba odlete na razne strane." },
  turbo: { name: "Turbo let", time: 2.6, cd: 15, desc: "Nakratko letiš gotovo dvostruko brže." },
};
export const SKILL_IDS = Object.keys(SKILLS);

export const EVENTS = {
  magla: { name: "Gusta magla", desc: "Vidi se jedva dvije ulice daleko." },
  oluja: { name: "Oluja", desc: "Vjetar nosi goluba, a munje ga osvijetle." },
  jato: { name: "Jato", desc: "Gradom kruži 60 golubova. Koji je pravi?" },
  noc: { name: "Noć", desc: "Lovci pale svjetiljke." },
  mjesec: { name: "Slaba gravitacija", desc: "Lovci skaču po krovovima." },
  div: { name: "Divovski golub", desc: "Golub je tri puta veći. I ono što ispusti." },
};
export const EVENT_IDS = Object.keys(EVENTS);

// gluma: 1 = običan golub bez kape, 2 do 5 = poze
export const POSES = ["Kip", "Mrtav", "Šešir", "Pliš"];
export const FALLS = { mreza: "u mreži", izmet: "na izmetu", torba: "od torbice", bomba: "od bombe", visina: "s visine" };

export const ANIMALS = {
  zec: { name: "Zec", coins: 5, r: .45 },
  patka: { name: "Patka", coins: 8, r: .5 },
  vrana: { name: "Vrana", coins: 10, r: .5 },
  fazan: { name: "Zlatni fazan", coins: 25, r: .6 },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
export const damp = (k, dt) => 1 - Math.exp(-k * dt);
export const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
