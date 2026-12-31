// Likovi govore: kratka šala u oblačiću iznad glave, uz brbljanje bez pravih riječi. To nikad nije uputa.
// Na ekranu su najviše dva oblačića, a isti redak se ne ponovi dok se ostali ne izredaju. Isto radi u partiji i u isječku.
import * as THREE from "three";
import { clamp, KIP } from "./config.js";

// _ vrijedi za sve, ostalo za pojedinog lovca
const LINES = {
  // upravo je preuzeo goluba
  uzeo: { _: ["Mine!", "My turn!", "Thanks for the wings!", "Finders keepers!", "Excuse me. My pigeon."], strijelac: ["Thirty years for this!", "It fits!"], zamkar: ["Trap closed!", "Gotcha, feathers!"], tehnicar: ["Download complete!", "I'm in."], pekarica: ["Fresh out of the oven!", "Who ordered wings?"], sokolar: ["Still got it!", "Step aside, kids!"], kaskader: ["And the crowd goes wild!", "No stunt double!"] },
  // ulovio ga golim rukama
  ulov: { _: ["Gotcha!", "Come to me!", "Caught it. With my FACE.", "Look, no gun!"], zamkar: ["Who needs traps?"], tehnicar: ["Manual mode!"], pekarica: ["Come here, dinner!"], sokolar: ["Like in '62!"], kaskader: ["One take!"], strijelac: ["Bare hands, boys!"] },
  // upravo su mu oteli tijelo
  oteto: { _: ["HEY! That's MY body!", "Give it back!", "I was winning!", "Rude!", "I want a refund!"], strijelac: ["I just had it cleaned!"], zamkar: ["That was a loan!"], tehnicar: ["Connection lost."], pekarica: ["My dough!"], sokolar: ["Kids these days!", "My back!"], kaskader: ["Cut! CUT!"] },
  // izmaknuo se metku ili skoku
  izmak: { _: ["Nope!", "Missed me!", "Too slow!", "Not today!", "Bye-bye!"], strijelac: ["Amateurs!"], zamkar: ["Nice try!"], tehnicar: ["404: bird not found"], pekarica: ["Butterfingers!"], sokolar: ["My knees still work!"], kaskader: ["Did you film that?"] },
  // metak je prošao tik uz njega
  zamalo: { _: ["I'm flying here!", "That was my EAR!", "Careful! CAREFUL!", "Who gave you a gun?!", "Watch it!"], strijelac: ["Call that a shot?"], zamkar: ["Missed by a feather!"], tehnicar: ["Warning! WARNING!"], pekarica: ["My buns!"], sokolar: ["I felt the wind!"], kaskader: ["Closer! CLOSER!"] },
  // ostao bez perja
  perje: { _: ["Don't look!", "My feathers!", "It's cold up here!", "Stop staring!", "That was my good side!"], strijelac: ["Eyes up, please!"], zamkar: ["You saw nothing!"], tehnicar: ["Who took my skin?"], pekarica: ["I'm not a roast!"], sokolar: ["I'm too old for this!"], kaskader: ["Wardrobe! WARDROBE!"] },
  // dostavio pismo i leti pobjednički krug
  krug: { _: ["Special delivery!", "You've got mail!", "Bombs away!", "Umbrellas up!", "Lunch was great!"], strijelac: ["Look up, boys!"], zamkar: ["Catch this!"], tehnicar: ["Message sent."], pekarica: ["Extra icing!"], sokolar: ["Back in my day we aimed!"], kaskader: ["Watch this!"] },
  // računalni suparnik zamjeri onome tko vodi, i kad se osveti
  ljut: { _: ["This is PERSONAL!", "You and me. NOW.", "That's MY letter!", "No more Mr. Nice Guy!", "I'm telling my mum!"], sokolar: ["I've had it with you, kid!"], pekarica: ["No bread for YOU!"], strijelac: ["That's IT, partner!"], tehnicar: ["Rage mode: ON."], zamkar: ["You're in MY net now!"], kaskader: ["Hold my helmet!"] },
  kvit: { _: ["NOW we're even!", "That felt GOOD.", "Revenge is a pigeon!", "How do YOU like it?!"] },
  // golub kojem je metak upravo skinuo perje; %: ime onoga koga traže
  skinut: { _: ["My COAT!", "Do I look like %?!", "I'm NAKED!", "Don't look! DON'T LOOK!", "It's COLD!", "I have KIDS!", "Mummy!!", "I'm not %!", "That coat was RENTED!", "Worst Tuesday EVER!", "Eyes UP, please!", "I only came for the crumbs!", "Call my lawyer!", "Not in front of my wife!", "I just washed those!", "Where are my feathers?!", "My mum is watching!", "WHY ME?!"] },
  // cinkaroš: pokazuje spužvastom rukom na pravoga; %: ime onoga koga cinka
  cinka: { _: ["It was %!", "%! Over THERE!", "Shoot %, not me!", "% owes me bread!", "I'll tell you EVERYTHING!", "That one's NO pigeon!", "I'm just a witness!", "Take % instead!", "% has a BAG! Look!", "Can I have my coat back?", "I want a deal!", "Snitches get crumbs!", "I saw EVERYTHING!", "% made me do it!", "There! THERE! Are you blind?", "You didn't hear it from ME!", "%'s wings are FAKE!", "Tell my wife I snitched!"] },
  cinkl: { _: ["LEFT! LEFT!", "To your left, genius!", "% is on your LEFT!", "Left! And I want my coat!", "A bit more LEFT!"] },
  cinkr: { _: ["RIGHT! RIGHT!", "To your right, genius!", "% is on your RIGHT!", "Right! And I want my coat!", "A bit more RIGHT!"] },
  cinkd: { _: ["Further back!", "% is BEHIND me!", "Keep going! That way!", "Straight on, genius!", "Back there! WAY back!"] },
  cinkn: { _: ["BEHIND YOU!", "Turn AROUND!", "% is behind YOU!", "You walked PAST %!", "Wrong way, genius!"] },
  cinkb: { _: ["Right NEXT to me!", "THIS one! This one HERE!", "% is right HERE!", "So close! It's my neighbour!"] },
  // isto, ali onaj koga cinka sjedi lovcu na glavi
  cinkg: { _: ["Nice HAT!", "Closer than you think!", "Look in a MIRROR!", "Are you BLIND?!", "Your hat just winked!", "Getting warmer. WARMER.", "I'd check that hat."] },
  // „Big Tony”: prvo gleda onoga tko ga je pogodio, a onda zove ekipu
  tony: { _: ["You talkin' to ME?", "Big mistake, pal.", "That was my good side.", "Do you know who I AM?", "I'm not even mad. YET.", "You shot my hat.", "Who hired this clown?"] },
  ekipa: { _: ["BOYS!", "Take out the trash!", "Show them the city!", "Say hi to the clouds!", "Teach them to fly!", "They wanted wings. Give them wings!"] },
  // golub kojeg je lovac pogodio krivo, odmah nakon šamara
  // netko mu je skočio s glave
  ljestve: { _: ["My HEAD is not a stair!", "I'm not a ladder!", "Wipe your feet first!", "You could have ASKED!", "That's my good hair!", "Was that a FOOT?!", "Do I look like furniture?!"] },
  uvreda: { _: ["How DARE you!", "Do I LOOK human?!", "I'm calling my lawyer!", "Apologize. NOW.", "My cousin saw that!", "You'll hear from me!", "That was my good wing!", "I have a FAMILY!", "One star. ONE."] },
  // s trampolina
  boing: { _: ["BOINGGG!", "Wheee!", "Look, no hands!", "Incoming!", "Too high! Too high!"], strijelac: ["Yee-haw!"], zamkar: ["Catch me!"], tehnicar: ["Physics!"], pekarica: ["I rise like bread!"], sokolar: ["Now I'm the bird!"], kaskader: ["FINALLY!"] },
  // skočio i pljusnuo na trbuh
  trbuh: { _: ["I meant to do that.", "I'm fine.", "Nailed it.", "Nobody saw that.", "Ow. My everything."], strijelac: ["The grass moved."], zamkar: ["I'm inspecting the grass."], tehnicar: ["Rebooting..."], pekarica: ["Flat as a pancake."], sokolar: ["I'll just lie here."], kaskader: ["Ten out of ten!"] },
  // pogodio krivog goluba, pa ga jato nosi
  krivi: { _: ["Sorry! SORRY!", "It looked guilty!", "Wrong bird!", "Put me down!", "I can explain!"], strijelac: ["He started it!"], tehnicar: ["Wrong address!"], pekarica: ["Take the bread! TAKE IT!"], sokolar: ["I knew his father!"], kaskader: ["Higher! HIGHER!"], zamkar: ["Not the hat!"] },
  // izmet na glavi
  izmet: { _: ["Is it raining?", "Not the hair!", "Why is it warm?", "Bullseye. Thanks.", "My mum washed this!"], pekarica: ["That's not icing."], sokolar: ["That's good luck!"], tehnicar: ["Is this waterproof?"] },
  // golub bomba prešla je na njega
  // prijatelj ga je gurnuo među golubove
  guran: { _: ["TRAITOR!", "HEY!", "We were friends!", "Not cool!", "I'll remember this!"], sokolar: ["Respect your elders!"], kaskader: ["I do my own falls!"] },
  // golub mu je upravo skinuo perec s leđa
  perec: { _: ["My PRETZEL!", "THIEF! Stop that bird!", "That was my LUNCH!", "Who DID that?!", "It was still WARM!", "I only took ONE bite!", "Give it BACK!"], strijelac: ["Nobody touches my snack!"], zamkar: ["I had a trap in it!"], tehnicar: ["That was a prototype!"], pekarica: ["My best batch!", "That's MY dough!"], sokolar: ["Sixty years, never robbed!"], kaskader: ["That was a PROP!"] },
  // „Statues”: ulovljen, i teta Ruža koja ga je ulovila
  kipnuo: { _: ["I didn't move!", "It was the wind!", "I only blinked!", "I sneezed!", "Is that... a HANDBAG?!", "My leg itched!"], tehnicar: ["Lag! That was lag!"], strijelac: ["My knee clicked!"], sokolar: ["At my age?!"], kaskader: ["Worth it!"], pekarica: ["I smelled bread!"], zamkar: ["A twig moved!"] },
  vidim: { _: ["I SAW THAT!", "Eyes in my back!", "Caught you, sweetie!", "You blinked!", "Nice try, dear!", "BAG!"] },
  sumnja: { _: ["Who moved?!", "Hmmmm...", "I heard something.", "Such lovely statues.", "Nobody moves!"] },
  stigao: { _: ["How did you get here?!", "I looked away for ONE second!", "You again?!", "Fine. You win."] },
  // „Pigeon football”: lopta ima lice i mišljenje
  lopta: { _: ["I'm not a ball!", "Not the face. NOT THE FACE.", "Why is it always me?", "I have rights!", "Can't we play cards?"], sokolar: ["I'm seventy-one!"], tehnicar: ["This wasn't in the manual!"], pekarica: ["I'm more of a bun!"], kaskader: ["Best stunt EVER!"], strijelac: ["I want my rifle back!"], zamkar: ["It's a trap!"] },
  sutnut: { _: ["MY FACE!", "OW! My everything!", "I saw stars!", "REFEREE!!", "That was my NOSE!", "Mooooom!", "I felt that yesterday!"], tehnicar: ["Hardware damage!"], pekarica: ["My cheeks!"], kaskader: ["AGAIN! AGAIN!"], sokolar: ["My teeth!"] },
  ole: { _: ["OLÉ!", "Too slow!", "Missed me!", "Is that a foot?", "Hop!"], sokolar: ["My knees still work!"], tehnicar: ["Goal not found."] },
  zrak: { _: ["REFEREE!", "The ball cheated!", "Who moved it?!", "My good foot!", "I meant to do that.", "Slippery grass!"], sokolar: ["My hip!"], strijelac: ["The sun was in my eyes!"], tehnicar: ["Foot not found."] },
  pregazen: { _: ["Strike...", "Get it OFF me!", "Flat. I'm flat.", "Which way did it go?", "I need new ribs."], pekarica: ["Now I know how dough feels."], sokolar: ["I've had worse Tuesdays."] },
  gol: { _: ["GOOOOOAL!", "And the crowd goes COO!", "Champions!", "Sign my beak!", "Did you SEE that?!", "Top corner!"], kaskader: ["Somebody film this!"], sokolar: ["Like in '62!"], pekarica: ["Hot out of the oven!"], tehnicar: ["Goal.exe complete!"] },
  nitko: { _: ["Nobody scores on ME!", "Full time! FULL TIME!", "I'm untouchable!", "Can I stop being round now?"] },
  // „Disco”: lovci uživaju u predstavi, a skriveni igrač se nakloni ako je otplesao bez greške
  plese: { _: ["I love this song!", "Can pigeons DANCE?!", "What a party!", "Five, six, seven, eight...", "They practised this!", "Best Tuesday ever."], sokolar: ["In '62 I won a cup for this!"], tehnicar: ["Beats per minute: 112."], pekarica: ["Shake that loaf!"], strijelac: ["My foot is tapping. Stop it, foot."], zamkar: ["Nobody trips? Suspicious."], kaskader: ["Now a BACKFLIP!"] },
  bezp: { _: ["MY FEATHERS!", "Don't look! DON'T LOOK!", "It's a bit chilly!", "Who turned on the fan?!", "I feel so... FREE!", "This is a bad dream!"], sokolar: ["Not again!"], kaskader: ["Less feathers, more SPEED!"], tehnicar: ["Better aerodynamics!"], pekarica: ["I'm not a roast!"] },
  bis: { _: ["Thank you! Thank you!", "I'm here all week!", "Encore? No. FLY!", "And... BOW!", "Autographs later!"], sokolar: ["Still got the moves!"], kaskader: ["Nailed it! NAILED IT!"], pekarica: ["Hot from the dance floor!"] },
  // „Musical eggs”: sirovo jaje na glavi, sigurno na jajetu, i majka kojoj se upravo izleglo pile
  sirovo: { _: ["That's raw!", "I asked for scrambled!", "It's in my ears!", "Anyone got toast?", "Is it on my hat?!", "Sunny side up..."], pekarica: ["Needs salt!"], tehnicar: ["That's not waterproof!"], kaskader: ["Protein!"], sokolar: ["My good hat!"], strijelac: ["Who ordered this?!"], zamkar: ["Cold! COLD!"] },
  sjedim: { _: ["Bok bok bok!", "Mine! All mine!", "It's warm...", "Don't look at me.", "I'm a natural!", "Find your own egg!"], kaskader: ["Best seat ever!"], sokolar: ["My back feels great!"] },
  mama: { _: ["Mama?"] },
  // teta Ruža kad golub stigne, i kad stigne gol
  ruza: { _: ["For me?", "Finally!", "You're late, sweetie!", "Such a good bird!", "Is it from my son?", "Not another bill!", "Tea? Cookie? Seed?", "My favourite mailman!", "Who is chasing you, dear?", "Ooh, a love letter!", "You look tired, dear.", "Mind my flowers!", "Handsome AND fast!", "Shoo, hunters, shoo!"] },
  rom: { _: ["Beep beep!", "Catch me, sweetie!", "I'm late for bingo!", "It goes so fast!", "Not today, dear!", "Wheee!", "Mind the wheels!", "Bills? No, thank you!", "Read it to me while I drive!", "Look, no brakes!"] },
  gola: { _: ["Where are your clothes?!", "Oh my!", "Cover yourself!", "In MY street?!", "You'll catch a cold!"] },
  // traži goluba u jatu
  trazi: { _: ["You look suspicious.", "Which one of you blinked?", "I smell feathers.", "Nobody move.", "Was it you?", "That one just winked."], strijelac: ["Stay calm, boys."], zamkar: ["Here, birdie, birdie..."], tehnicar: ["Scanning..."], pekarica: ["Who's hungry?"], sokolar: ["I know that walk."], kaskader: ["Show me your moves!"] },
  bomba: { _: ["Take it! TAKE IT!", "Who wants a hug?", "Is something ticking?", "Not me, not me!", "Free pigeon! Anyone?"], pekarica: ["It's burning!"], tehnicar: ["Which wire?"], kaskader: ["I love my job!"] },
};
const VOICE = { tony: 92, pile: 560, ruza: 235, strijelac: 150, zamkar: 255, tehnicar: 185, pekarica: 285, sokolar: 118, kaskader: 168 }, FORM = { a: [820, 1250], e: [480, 1900], i: [320, 2300], o: [480, 850], u: [340, 720], y: [320, 2100] };
export const voice = (t, my, up) => ({ f: (VOICE[my] || 190) * (up ? 1.55 : 1), v: (t.toLowerCase().match(/[aeiouy]+/g) || ["a"]).slice(0, 7).map(q => FORM[q[0]]), up: /[!?]$/.test(t) ? 1 : 0 });

const used = {};
// isti događaj daje isti redak svima u sobi; ponavlja se tek kad se svi izredaju
export function line(kind, my, h) {
  const q = LINES[kind]; if (!q) return ""; const own = q[my] || [], L = [...own, ...own, ...q._], U = used[kind] ??= []; let i = Math.abs(h | 0) % L.length;
  for (let k = 0; k < L.length && U.includes(L[i]); k++) i = (i + 1) % L.length; const t = L[i]; if (U.length > 5) U.shift(); U.push(t); return t;
}

const pool = [], F = '800 92px "Barlow Condensed","Arial Narrow",Arial', CH = 208, N = 3; let SC = null;
export function initSay(scene) {
  SC = scene; for (let i = 0; i < N; i++) { const c = document.createElement("canvas"); c.width = 1024; c.height = CH; const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false })); s.renderOrder = 21; s.visible = false; s.center.set(.5, 0); scene.add(s); pool.push({ c, tx, s, l: 0, T: 0, w: "", t: "", W: 1 }); }
}
function paint(o) {
  const g = o.c.getContext("2d"); g.clearRect(0, 0, 1024, CH); g.font = F; const w = Math.min(980, Math.ceil(g.measureText(o.t).width) + 84), x = 512 - w / 2, y = 10, h = 140; o.W = (w + 24) / CH;
  g.lineJoin = "round"; g.lineWidth = 14; g.strokeStyle = "#0f2b23"; g.fillStyle = "#f6efdc"; g.beginPath(); g.roundRect(x, y, w, h, 52); g.moveTo(484, y + h - 8); g.lineTo(512, CH - 12); g.lineTo(548, y + h - 8); g.stroke(); g.fill(); g.fillStyle = "#0f2b23"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(o.t, 512, y + h / 2 + 5, 940);
  o.tx.repeat.x = (w + 24) / 1024; o.tx.offset.x = (1 - o.tx.repeat.x) / 2; o.tx.needsUpdate = true;
}
const queue = []; let tm = 0;
// w: "g" golub u letu, "l" golub u pobjedničkom krugu, "r" teta Ruža ili tijelo lovca; d: za koliko progovori; o: stalno mjesto; on: glas, kad oblačić iskoči
export function say(w, t, d = 0, l = 1.5, o = null, on = null, own = 0) { if (t) queue.push({ w, t, at: tm + d, l, o, on, own }); }
export const live = () => pool.filter(o => o.l > 0).map(o => [o.w, o.t, o.s.visible && (o.a ?? 1) > .3 ? 1 : 0, o.T - o.l]);
export function hushSay() { queue.length = 0; for (const o of pool) { o.l = 0; o.s.visible = false; } }
const P = new THREE.Vector3(), Q = new THREE.Vector3(), R = { x: 0, y: 0, hw: 0, fr: 0, d: 1 };
const wide = t => { const g = pool[0].c.getContext("2d"); g.font = F; return (Math.min(980, Math.ceil(g.measureText(t).width) + 84) + 24) / CH; };
// mjesto oblačića na slici: cijel je u kadru, a ako bi morao daleko od glave, radije ga nema
function place(W, cam, clip, hi, fr) {
  R.fr = fr; R.hw = fr * W / cam.aspect; Q.copy(P).project(cam); R.y = Math.min(Q.y + (clip ? .1 : .07), hi - 2 * fr); const m = Math.max(0, .98 - R.hw); R.x = clamp(Q.x, -m, m);
  return Q.z < 1 && Math.abs(Q.x) < 1.04 && Math.abs(R.x - Q.x) < R.hw + .06 && Q.y - R.y < .02 && Q.y > -.9;
}
// at(w, P, o, first): mjesto iznad glave onoga tko govori, ili false kad ga se ne vidi; H: visina slike u pikselima stranice; hi: gornji rub za oblačić; free: je li tu slobodno (natpisi, golub)
export function updateSay(dt, cam, H, at, { clip = 0, hi = .84, free = null } = {}) {
  tm += dt; const tg = Math.tan(cam.fov * Math.PI / 360), fr = clamp(clip ? .064 : .07, 38 / H, .12);
  for (let i = queue.length; i--;) if (tm >= queue[i].at) {
    const q = queue[i], late = tm > q.at + (free ? 1.9 : .4); if (!late && (!at(q.w, P, q.o, 1) || !place(q.W ??= wide(q.t), cam, clip, hi, fr) || free && !free(q.w, R))) { if (q.own) { queue.splice(i, 1); q.on?.(null); } continue; } /* pričeka da se natpis makne ili da se glava vidi */
    queue.splice(i, 1); if (late) continue; if (q.w === "pile") for (const x of pool) x.l = 0; /* pile nitko ne prekida */ const o = pool.find(o => o.l > 0 && o.w === q.w) || pool.filter(o => o.l > 0).length < 2 && pool.find(o => o.l <= 0); if (!o) continue; if (!clip) for (const x of pool) if (x !== o && x.l > .12) x.l = .12; /* u igri uvijek govori samo jedan */ Object.assign(o, { w: q.w, t: q.t, l: q.l, T: q.l, o: q.o }); paint(o); q.on?.(q.own ? null : P);
  }
  for (const o of pool) {
    if (o.l <= 0) continue; o.l -= dt; const ok = o.l > 0 && at(o.w, P, o.o) && place(o.W, cam, clip, hi, fr); o.s.visible = !!ok; if (!ok) continue;
    const u = o.T - o.l, k = u < .1 ? .3 + u * 8.5 : u < .18 ? 1.15 - (u - .1) * 1.9 : 1; o.a = Math.min(1, Math.max(0, (o.a ?? 1) + (!free || free(o.w, R) ? 9 : -40) * dt)); if (u < .02) o.a = 1;
    o.s.position.set(R.x, R.y, Q.z).unproject(cam); const h = 2 * tg * o.s.position.distanceTo(cam.position) * fr * k; o.s.scale.set(h * o.W, h, 1); o.s.material.rotation = Math.sin(u * 9) * .03 * Math.max(0, 1 - u * 1.4); o.s.material.opacity = clamp(o.l * 7, 0, 1) * o.a;
  }
}
export const talking = w => pool.some(o => o.l > 0 && o.w === w && o.s.visible);

// ---------------- tko, kada i što ----------------
const last = {}; let any = -9, lt = 0;
// usputna misao lovca koji traži
export function muse(id, S) { const t = S.t, y = S.players[id]?.my || ""; if (t - any < 2 && t >= lt) return null; const q = line("trazi", y, Math.random() * 1e6); if (!q) return null; last[id] = any = lt = t; return [[id, q, 0, y, 0, null]]; }
// domaćin za događaj bira šalu: [tko, tekst, za koliko, čiji glas, je li golub, mjesto]; putuje s događajem, pa je svi vide jednaku, i u isječku
// glava divovske tete Ruže
const RH = S => [S.ln.x, S.ln.y + 2.05 * KIP.big, S.ln.z];
export function react(e, S, pid) {
  const t = S.t, L = S.players; if (t < lt) { any = -9; for (const k in last) delete last[k]; } lt = t;
  const out = [], h = Math.round((e.x || 0) * 37 + (e.z || 0) * 53 + (e.y || 0) * 11), my = id => L[id]?.my || "", go = (w, kind, d, type, gap, all, at) => { if (t - (last[w] ?? -9) < gap || t - any < all) return; const q = line(kind, type, h); if (!q) return; last[w] = any = t + d; out.push([w, q.replace("%", L[pid]?.name || ""), d, type, w === "g" || w === "l" || w[0] === "#" ? 1 : 0, at]); };
  switch (e.k) {
    case "zamjera": go(e.id, "ljut", .6, my(e.id), 0, -9); break;
    case "zamjena": if (e.gr) go("g", "kvit", .6, e.my, 0, -9); else if (e.how === "bomba") go("g", "bomba", .4, e.my, 2, 1); else { go("g", e.j ? "ulov" : "uzeo", .6, e.my, 0, 0); if (h & 1) go(e.b, "oteto", 1.4, my(e.b), 3, -9); } break;
    case "izmak": go("g", "izmak", .12, my(pid), 5, 2.4); break;
    case "close": if (e.wb) go("g", "zamalo", .15, my(pid), 4, 1.8); break;
    case "perje": if (e.nk) go("g", "perje", .4, my(pid), 1.5, .4); break;
    case "kolo": if (e.L) go("l", "krug", 1.1, Object.values(L).find(q => q.pl === e.L.pl)?.my || "", 0, -9); break;
    case "pljusak": if (!e.jo) go(e.id, "trbuh", .6, my(e.id), 5, 1.2); break;
    case "boing": case "skoci": if (e.k === "boing" || e.tr) go(e.id, "boing", .12, my(e.id), 4, 1); break;
    case "pad": if (e.how === "ljestve") go(e.id, "ljestve", .35, my(e.id), 0, -9); break;
    case "krivi": if (e.i !== undefined && !S.dk) go("#" + e.i, e.pt ? S.hat?.id === e.id ? "cinkg" : h % 5 < 2 ? "cinka" : "cink" + (e.pt[2] || "a") : "skinut", e.pt ? .35 : .5, "", 0, e.pt ? S.players[e.id]?.bot ? .7 : -9 : 1.5); break;
    case "tony": go("t", "tony", .12, "tony", 0, -9); break;
    case "nosi": if (S.tn && t - S.tn.t < 3) go("t", "ekipa", .05, "tony", 0, -9); else go(e.id, "krivi", .5, my(e.id), 5, .8); break;
    case "njam": if (e.pz) go(e.pz, "perec", .35, my(e.pz), 0, -9); break;
    case "pljas": if (e.id) go(e.id, "izmet", .4, my(e.id), 7, 2.2); break;
    case "ples": if (e.q && e.n > 2 && (e.n * 7 + h) % 3 === 0) { const H = Object.keys(L).filter(i => i !== pid), w = H[(h + e.n) % H.length]; if (w) go(w, "plese", .15, my(w), 6, 4.2); } break;
    case "utrka": if (e.how === "song" && S.dk && !S.dk.ms.length) go("g", "bis", .9, my(pid), 0, -9); else if (S.tw === "goli") go("g", "bezp", 1, my(pid), 0, -9); break;
    case "gurni": if (e.to && !e.w) go(e.to, "guran", .12, my(e.to), 4, 1.5); break;
    case "kip": if (e.f === 3 && S.ln && (h + S.hot.n) % 2 === 0) go("r", "sumnja", .15, "ruza", 5, 1.5, RH(S)); break;
    case "kipudar": if (S.ln && (h & 1 || e.id === pid)) go("r", "vidim", .1, "ruza", 1.6, .5, RH(S)); else go(e.id === pid ? "g" : e.id, e.by ? "guran" : "kipnuo", .7, my(e.id), 3, .5); break;
    case "sjeo": if ((h + e.i) % 2 === 0) go(e.id === pid ? "g" : e.id, "sjedim", .45, my(e.id), 4, 1.1); break;
    case "lopta": if (S.hot?.z === 4) go("g", "lopta", .5, my(pid), 0, -9); break;
    case "sut": if (e.ok) { if (S.hot?.n < 2 || h % 3) go("g", "sutnut", .12, my(pid), 2.6, .7); } else if (h & 1) go("g", "ole", .15, my(pid), 3, .5); else go(e.id, "zrak", .75, my(e.id), 3, .5); break;
    case "pregazen": if (h % 3) go(e.id, "pregazen", .8, my(e.id), 5, 1.2); break;
    case "gol": go(e.who || "g", e.who ? "gol" : "nitko", .5, my(e.who || pid), 0, -9); break;
    case "jajout": { const o = e.L[h % e.L.length]; if (o) go(o[0] === pid ? "g" : o[0], "sirovo", .75, my(o[0]), 0, -9); } break;
    case "jajkraj": go("pile", "mama", 1.3, "pile", 0, -9, [e.x, e.y + (e.id === pid ? 1.75 : 2.95), e.z]); break;
    case "kipkraj": if (S.ln) go("r", "stigao", .5, "ruza", 0, -9, RH(S)); break;
    case "rom": go("z", "rom", .2, "ruza", 0, -9); break;
    case "dostava": go("r", S.nk ? "gola" : "ruza", .3, "ruza", 0, -9, [e.x, e.y + 2.1, e.z]); break;
  }
  return out.length ? out : null;
}
