// Pravila i podaci igre. Ovdje se najlakše mijenja balans.
// mapa: ?map=snow|city u adresi, inače spremljeni izbor; oko Božića je početna snježna
const _q = typeof location !== "undefined" ? new URLSearchParams(location.search).get("map") : null, _s = (() => { try { return JSON.parse(localStorage.getItem("ph-map")); } catch { return null; } })(), _d = new Date(), _xmas = _d.getMonth() === 11 || _d.getMonth() === 0 && _d.getDate() <= 6;
const _i = (() => { try { const r = JSON.parse(sessionStorage.getItem("ph-in")); return Date.now() - r.t < 6e5 ? r.m : null; } catch { return null; } })(); // tko se vraća u sobu, treba njezinu mapu
export const MAPS = { city: "City", snow: "Snowy Village", random: "Random" }, MAP_PICK = MAPS[_q] ? _q : MAPS[_i] ? _i : MAPS[_s] ? _s : _xmas ? "snow" : "random", MAP = MAP_PICK === "random" ? (Math.random() < .5 ? "snow" : "city") : MAP_PICK, SNOW = MAP === "snow";
export const VER = "18";             // ocjene mečeva vode se po inačici
// završnica: teta Ruža dođe u krug s kruhom i cijelo jato potrči k njoj; pravi golub mora do nje i kraj nje izdržati hold sekundi. r: koliko blizu, time: koliko ona čeka, back: koliko sekundi sata izgubi tko ne uspije, more: koliko se još igra na istom mjestu nakon krađe, d: koliko daleko od goluba stane, w: koliko jato okleva
export const FIN = { r: 2.3, hold: 1.3, time: 11, back: 10, more: 14, d: [11, 19], w: .9, near: 6, safe: 1.2 };
// potjera s pismom do idućeg trga. d: put (m), v: brzine teškog goluba (klizi, W, sprint), top: najveća visina, safe: zaštita na startu, hp: koliko pogodaka izdrži, gap: zaštita kad izgubi perje, r: koliko blizu Ruže, time: koliko ona čeka (puta dulje od leta i još toliko s), near: ukradu li goluba bliže od ovoga, Ruža pobjegne, run: koliko daleko (m), more: koliko najmanje još čeka, max: koliko puta bježi, coin: razmak novčića na putu, en: snaga koju novčić vrati
export const RACE = { d: [50, 84], v: [5.7, 7.3, 10.1], use: 32, top: 4.6, safe: 1.7, air: 2.7, hp: 2, gap: 1.5, r: 2.8, time: [1.5, 4.5], near: 28, run: [32, 48], more: 8, max: 5, coin: 4.6, en: 5 };
export const HALF = 160;            // pola širine mape u metrima
// način igre: pisma = tko pogodi goluba uđe u njega, a pobjeđuje tko prvi dostavi svoja pisma; vrijeme = isto, ali pobjeđuje tko je dulje golub; klasik = jedan golub cijeli meč
const _m = typeof location !== "undefined" ? new URLSearchParams(location.search).get("mode") : null;
export const MODES = { pisma: "Letters", vrijeme: "Longest pigeon", klasik: "Classic" }, MODE = MODES[_m] ? _m : "pisma";
// do čega se igra: natpis, način, koliko. Bira se u izborniku i u sobi
export const GOALS = { p3: ["3 letters", "pisma", 3], p5: ["5 letters", "pisma", 5], v60: ["35 seconds", "vrijeme", 35], v100: ["60 seconds", "vrijeme", 60], z3: ["3 letters", "pisma", 3, 1], z5: ["5 letters", "pisma", 5, 1] }, GOAL0 = _m === "vrijeme" ? "v60" : _m === "pisma" ? "p3" : _m === "zabava" ? "z3" : "";
// kartice načina: slovo je početak ključa u GOALS; n u rečenici zamijeni odabrana duljina
// tko ne upiše ime, dobije jedno od ovih
export const NICKS = ["Captain Crumb", "Sir Coo", "Baron Beak", "Lady Flap", "Crumb Bandit", "Agent Coo", "Doctor Beak", "Miss Flutter", "Count Crumb", "Wingnut", "Big Beak", "Feather Fred"];
export const PLAYS = [["p", "Letters", "First to bring Aunt Rose # letters wins.", "mode-letters", "Start here"], ["v", "Longest pigeon", "First to fly # seconds as the pigeon wins.", "mode-longest", ""], ["z", "Party", "Letters, but every round has a silly surprise.", "mode-party", ""]];
export const SWAP = { need: 3, wait: 3, r: 14, fl: 12.5, high: 13, safe: 3, air: 2, dizzy: .8, turbo: 1.3, fly: .7, hide: 12, near: 4.5, mob: 2.2, left: 5, door: 11, more: 6, thin: [2, 4], keep: 8, hint: 5, gary: 5 }; // thin: nakon koliko sekundi se jato počne razilaziti (pisma, vrijeme), keep: koliko ih ostane do kraja // krug i polumjer jata (m), zaštita novog goluba (s), koliko novi lovac leži, let duše, koliko golub čeka da se vrata otvore, koliko su otvorena
export const HIDE_T = ["raketa", "zvizduk", "radar", "kruh", "brasno", "drveni"]; // sprave za traženje u jatu: u potjeri golub ionako svijetli
// runde: jedna po jedna stvar. Kartica, traženje (golub mora pojesti mrvice), potjera do tete Ruže, rezultat.
// card: koliko traje kartica (prva, ostale), hide: najdulje traženje, need: koliko mrvica, eat: koliko blizu i koliko dugo golub mora biti na mrvici, walk: hod igračeva goluba, gap: razmak mrvica, fan: kad krene prva skupina i razmak skupina, grp: koliko ih trči, stay: koliko kljucaju, red: koliko stoji uskličnik nad onim tko nije poskočio, slow: usporenje i koliko sekundi igre traje, air: zaštita na početku potjere i nakon krađe, res: koliko traje rezultat, fat: koliko je po mrvici sporiji, cs: najveće ubrzanje od novčića, coin: koliko ga da jedan novčić, dash: trajanje i razmak naleta, body: koliko pogodaka izdrži tek ukradeno tijelo
// koliko dalje leti tko vodi: k po pismu prednosti, najviše max pisama; b za onoga tko zaostaje dva ili više
export const GOLI = { k: 1.1 }; // goli golub: koliko brže leti bez perja
// „Bare hands”: see, cone: koliko je daleko i koliko sa strane golub na kojeg se u traženju može baciti; f, r: gdje su ruke i koliko hvataju; v, T: brzina i trajanje tog skoka; slide: koliko poslije leži; top: strop goluba u letu; run: koliko lovci brže trče; cd: koliko češće skaču računala; near: s koje se udaljenosti računalo baca u traženju; wind: koliko prije toga čučne
// „Hiccups”: koliko prije se vidi krug, koliko prije i nakon trenutka gutljaj još vrijedi, koliko često ga uspije računalo
export const HIC = { d: 1.05, w: .32, l: .1, wait: .28, bot: [.1, .35] };
export const RUKE = { see: 6.4, cone: .5, f: .95, r: 1.05, v: 11, T: [.34, .52], slide: .5, top: 3.5, run: 1.05, cd: .5, near: 4.6, wind: [.5, .75], duk: .16 };
export const ROM = { k: 1.3, r: 18, v: 5.7, up: .9, go: .3, len: [24, 46], more: 7 }; // Ruža na romobilu: s koliko metara krene, koliko brzo i koliko daleko
export const LEAD = { k: .3, max: 2, b: .84, d: 68 };
export const RND = { due: 40 /* tko toliko sekundi nije bio golub, prvi je na redu i treba mu samo jedan pogodak */, card: [4.4, 2.8, 2.5, 1.9], hide: 16, growl: [8.5, 8, 3.4], ring: 6, warm: 11, pick: [5.2, 4.4, 1.4], mp: 13, need: 3, eat: [.95, .2], walk: 1.9, gap: 7.5, fan: [1.4, 2.4, 3.4], grp: [5, 7], stay: [3, 4.6], red: 1.7, slow: [.25, .32], air: [1.5, .9], hold0: 3.8, hit: .55, shield: 2, runs: 9, far6: [50, 46, 42], calm6: [2.4, 1.5], gap6: [1.9, 1.1, .45], dq: [1.1, 2.6], nom: .9, res: 3.4, fat: .05, cs: .16, coin: .34, dash: [.55, 3.2], body: 2, lap: [3.4, 2.4], calm: [3.2, 2.2], pk7: [5.6, 4.6], pkb: [4, 3.2], pkd: [2.2, 1.3] /* toliko nakon izbora iznenađenja počne traženje (novima, ostalima) */, lapT: 3.2, lapH: 5 /* koliko leti čovjek koji je dostavio */, hold: 5, far: 30, trk: [.22, 2.5, 8], bum: 1.5, zar: 1.6, sus: [14, .6], still: [3.8, 6.2] /* toliko sekundi na početku traženja računala samo gledaju */, lv: 1 };
// metak igrača koji prođe tik uz goluba ga preplaši: m koliko blizu, s koliko dugo tetura, k brzina računalnog goluba, hu brzina goluba kojim upravlja čovjek, cd razmak
export const WOB = { m: 1.7, s: .8, k: .6, hu: .85, cd: .85, a: .85, hz: 21 };
// potjera: od d metara do goluba pogled se kroz w metara suzi za f stupnjeva
export const FOC = { d: 6, w: 8, f: 15 };
// mjehur od sapunice nakon uzleta, krađe i pogotka: svaki hitac mu skine hit sekundi, pa lovac ne čeka nego ga probuši
export const BUB = { r: 1.05, hit: 2, gap: .3, own: 1.4, min: 1 };
// okret u zraku: dok se golub vrti, meci ga promaše. Jedan ima uvijek, a svaka pojedena mrvica donese još jedan
// pf: koliko prije najavljenog udarca okret vrijedi kao savršen (besplatan je i radi i bez okreta u zalihi), sf0 i cd0: prerani okret bez zalihe, got: koliko okreta ima ukradeno tijelo
export const ROLL = { ez: [.12, .1] /* za svaki put kad je zakasnio: koliko duže traje NOW!, koliko se ranije najavi */, mic: [.22, .5] /* isto to za onoga tko igra glasom: vrisak kasni za prstom */, brk: .95, brk6: .78 /* kod najjačih */, grace: .13, er: .3 /* toliko prije znaka NOW! pritisak još vrijedi */, pf: .8, pfk: .92, pfm: .5, pfh: .8, lead: [1.25, 1.05, 1, .85] /* najava: bez okreta u rezervi, s njima; prvo slabiji pa najjači protivnici */, sf0: .3, cd0: 1.2, got: 2, str: 1 /* najjači računalni golub od početka ima okret više, i to se vidi */, s: .5, sf: 1, sfb: .5, sfb6: .6 /* kod najjačih */, cd: 1, cdb: 1.4, cdb6: 1.35, side: 2.4, base: 1, max: 4, rob: 1, near: 1.7, slow: [.35, .1] };
// razmak između hitaca u rundama: nitko ne puni pušku, a svi lovci pogađaju otprilike jednako često
export const GAP6 = { strijelac: 1.15, zamkar: 1.05, tehnicar: .75, pekarica: 1, sokolar: 1.15, kaskader: .85 };
// solo: protivnici po ligama (ime, vještina); pobjeda vodi u iduću, uvjerljiva ligu i preskoči, a svaki poraz ih malo olakša
// tko niže pobjede, tome uspjeh udari u glavu: glava mu narasta, pa ga je lakše vidjeti, a u letu i pogoditi (k po pobjedi, najviše max)
export const SWELL = { k: .2, max: 5, hit: .6, bot: .7 }, swell = (c, pl) => c && pl && c.pl === pl ? 1 + SWELL.k * Math.min(c.n, SWELL.max) : 1;
export const LIGA = [["Tourists", .12], ["Sunday Hunters", .25], ["Mailmen", .4], ["Park Rangers", .55], ["Sharpshooters", .72], ["Falcons", .95], ["Pigeon Haters", 1.2], ["Legends", 1.6], ["Night Owls", 1.95], ["Bridge Club", 2.3]]; // zadnja su prijateljice tete Ruže
// protivnici s vještinom od 0 do 1. Lovac: see koliko dugo gleda prije nišana, wind trajanje nišanjenja, lock koliko prije hica zaključa cilj, gap razmak hitaca, turn razmak među lovcima, miss rasap, lead koliko trči ispred goluba, move brzina dok nišani, eye oko za krivog goluba. Golub: hop poskoči na BOO!, fear koliko trpi nišan prije nego što skrene, jink razmak skretanja
// kartica: prva runda novaka i ostalih, kasnije runde novaka i ostalih; lap: koliko traje pobjednički let nakon dostave i koliko plač kad golub zakasni; warm: do koliko metara je promašeni BOO! „toplo”
// jato nosi lovca koji je dvaput fulao: koliko sekundi, brzina, visina, nakon koliko smije skočiti i koliko široko pada
// Moon jump (Party): r doseg ruku lovca koji u skoku uhvati goluba, y visina ruku iznad stopala, gap razmak dva pokušaja, pp koliko je veća glava lakša meta za izmet
// skok za golubom (Space u potjeri): tijelo poleti naprijed, ruke ispred glave. Tko ga dohvati, odmah je golub, a tko promaši, klizi na trbuhu
// v, vy: brzina naprijed i uvis; f, y, r: gdje su ruke i koliko hvataju; max: najdulji let do goluba; help, cone: koliko skok sam skrene i koliko golub smije biti sa strane; see: s koje se udaljenosti skače; slide: koliko leži; slow, again: usporeni trenutak i koliko često; bot: razmak skokova računala
// trampolini na putu do tete Ruže: nalet te baci u visokom luku, a ako je golub ispred, rukama ravno na njega
// at: gdje na putu stoje, odds: koliko često ih ima, T: najkraći i najdulji let, a: koliko se tijelo u zraku može poviti (m/s2), cone: koliko golub smije biti sa strane
export const HOPS = { r: 1.35, at: [.34, .68], odds: .7, off: [1.5, 2.2, 2.9], T: [.95, 1.4], reach: 27, v: 23, cone: 1.25, a: 15, me: 20, up: 11.4, go: 1.3, again: 1.1, see: 9, bot: [.35, .75], bb: .4, er: [1.15, .45] };
export const LEAP = { v: 13, vy: [4.6, 8.6], f: .95, y: 1.2, r: 1.1, max: .7, help: .6, cone: 1, see: 11, slide: .8, slow: [.42, .3], again: 4, bot: [10, 6.5, 4.2], warn: [1.2, .85], err: [.3, .1], duck: [.15, .45], coin: 2.2, home: 1.5, me: 1.35, lad: { r: 2.4, v: 1.4, up: .9, max: 1.05, see: 20, cone: 1.35, me: 1.5 } };
export const MOON = { r: 1.55, y: 1.25, gap: .5, pp: 1.8 };
export const HINT = { max: 5, gap: 10, days: 4 }; // koliko se puta pokaže ista uputa ispod naslova (u razmaku od barem gap sekundi) i nakon koliko se dana stanke opet pokazuje
export const RIDE = { s: 3.4, v: 9.5, h: 6, min: .55, r: 1.8, drop: 9 };
// golub bomba (Party): t koliko sekundi otkucava, st koliko drugi imaju da se razbježe, go koliko novi nositelj čeka prije nego što smije dalje, r dodir (rh za čovjeka, a re: u zadnjim sekundama još malo veći, da predaja u zadnji čas uspije), imm zaštita onoga tko ju je upravo predao, R polumjer kruga, v brzina, add najmanje sekundi nakon predaje, max najdulje sve skupa, kb koliko ju i koliko dugo gura hitac, kg razmak guranja, w koga sruši prasak, dz koliko leži tko ju je predao, card kartica
export const HOT = { t: [12, 17], st: 1.7, go: 1.3, r: 1.6, rh: 2.2, re: [1.2, .5], ch: [.8, 1], imm: 3.4, imh: 5, R: 12.5, v: 1.24, add: 6, ab: [2.6, 5], max: 24, gu: [.02, .06], kb: [12, .42], kg: 2.8, w: 6.5, dz: .55, card: [4.6, 3.2] };
// Join the flock (zaraza): st koliko se ljudi imaju razbježati, go stanka goluba nakon dodira, up nakon koliko preobraženi smije loviti, r dodir na nogama, rd dodir u skoku, R polumjer kruga na početku i na kraju, sh za koliko se sekundi stisne, last koliko zadnji čovjek mora izdržati, Rl krug u toj završnici, v i vl trk preobraženih i zadnjeg čovjeka, bv brzina goluba, dive razmak skokova računala, sec sekunde za pobjednika u igri na vrijeme
// gurni: arm doseg, cone koliko ispred sebe, gap razmak, dn koliko gurnuti leži, imm koliko ga se poslije ne može opet, kv brzina kojom odleti
export const ZAR = { br: 1.95, brl: 1.5, jo: .55, hop: [.2, .6], st: 1.9, go: 1.3, lgo: 2, up: 1, r: 1.1, rd: 1.2, R: [10.5, 7], sh: 8, last: 4.5, Rl: 13, v: 1.02, vl: 1.12, bl: .8, bv: .92, acc: .06, dive: [4.2, 2.4], T: [.95, .68], sg: [1.5, .9], air: .28, jc: .45, fin: 1.05, nw: .66, sec: 5, arm: 2.7, armL: 3.1, gu: [.12, .42], cone: .1, gap: 1.2, dn: 1, imm: .5, kv: 8.5 };
// „Statues”: v brzina, L staza, w razmak na startu, st početak, fly let na start, g koliko pleše (prvi put, najkraće, najdulje), tu okret, re koliko gleda, gr koliko smiješ kasniti (domaćin i računalo, gost), mv koliki pomak vidi, back koliko te vrati, r cilj, max najdulje, arm i cd guranje, hum koliko dugo te računala nakon jednog guranja puste na miru, big koliko je teta Ruža narasla, hit kad torba padne
// „Musical eggs”: v brzina trčanja, R na kojem krugu jaja kruže, r0 krug starta, rs koliko blizu jajetu sjedneš, rb debljina jajeta, mid sredina s gramofonom, top visina sjedala, g trajanje glazbe (prva, najkraća, najdulja), w brzina vrtnje po krugovima, sit koliko se najdulje sjeda, out stanka dok sirovo jaje pada, re reakcija računala
// „Pigeon football”: teren, lopta i udarac. kick: [brzina bez cilja, osnova, po metru do gola, najviše, uvis], own: [najveća vlastita brzina, ubrzanje], dz: koliko nakon udarca lopta slabo sluša, over: iznad te visine noga promaši
export const BALL = { R: 6, r: .84, gw: 1.55, gh: 2.25, gd: 1.25, to: 2 /* golova za pismo */, re: [.6, .75] /* koliko lopta ostane u mreži i koliko leti natrag na sredinu */, sh: 4.7 /* iz veće daljine udarac ne stigne do gola */, gr: [4.6, 2.2, .36, 4] /* golovi narastu: prvi put, svakih, za koliko, koliko puta */, v: 5.9, st: 2, fly: 1.4, max: 15, res: 1.8, arm: 2.1, over: .5, cd: .85, as: .66, kick: [7.2, 3.6, 1.5, 11, 2.2], err: [.68, .4], errH: [1, .55], kH: .8, own: [5, 10], dz: .75, dk: .62, dr: [1.15, 1], bo: .7, hop: [5.6, 1.15], hopW: .56, g: 17, hit: 7.5, imm: 2.4, wu: [.95, .74], zg: .8, cam: { d: 18, e: .74, f: 44, w: 7.8, wv: 6.5, fol: .4, zm: .8 /* kamera prati loptu izbliza */, z: .95 } };
// „Disco”: bt trajanje otkucaja (112 u minuti), in koliko do prvog koraka, run koliko traje dolazak u red, n × m plesača na razmaku sp, side pomak reda u stranu, ht trajanje i up visina skoka po pokretu, hold koliko drži krilo uvis, w koliko smiješ kasniti ili žuriti, q kad je točno, ap koliko se prije vidi krug, tr koliko traje spoticanje, roll koliko točnih koraka vrijedi jedan okret, wob koliko traje zanos nakon malo krivog koraka, sl koliko ga često ima računalo, miss koliko se često spotakne računalo, see koliko ga često računala primijete prvi put i poslije (blind: kad gledaju drugamo), wait koliko čekaju, sus koliko ostane sumnjivih
export const DISKO = { cp: { lead: .66, far: 1.85, gap: 3, cd: 2.6, miss: [.45, .26] } /* pljesak: koliko prije skoka, razmak u otkucajima, predah, koliko često se računalni golub spotakne */, bt: 60 / 112, in: 2.35, run: 1.45, n: 7, m: 7, sp: 1.75, side: .5, ht: .34, up: { h: .26, j: .55, s: .3, p: .08 }, spin: .44, hold: .8, fl: .06, br: .42, w: .2, q: .1, ap: 1.1, tr: 1.15, wob: .55, sl: [.3, .16], roll: 6, miss: [.24, .12], see: [[.1, .26], [.3, .6]], blind: .06, fov: .9, wait: 1.2, sus: [13, .55] };
export const EGG = { v: 5.2, R: 3.7, r0: 6, rs: 1.35, rb: .72, mid: 1.35, top: 1.2, st: 1.75, fly: 1.5, g0: [4.4, 6.2] /* prva pjesma */, g: [2, 3.6] /* ostale */, w: [.5, .74, .95], sit: 3.4, full: .45, out: 1.55, hit: .42, re: [1.15, .7, .54], rn: [.14, 0, 0], pop: .8, arm: 2.5, cd: 1.1, hum: 1, max: 60, res: 1.9 };
export const KIP = { v: 5, L: 26, w: 1.7, st: 1.7, fly: 1.5, g: [1.3, .9, 2.4], tu: [.5, .34], re: [1.2, 1.8], gr: [.16, .34], mv: .22, wu: .95, rb: .32, back: 7, r: 2.9, max: 40, arm: 2.6, cd: 1.1, hum: 9, big: 4, hit: .3 };
export const NAT = { Gwen: .3, Vito: .2, Olga: .15, Nina: .1, Dolores: .05, Ringo: 0, Otto: -.05, Babs: -.15, Walt: -.2, Kevin: -.3 };
export const RIV = { lf: [.4, .8] /* s prijateljima: koliko se jače lovi onaj tko vodi (po pismu) i najviše koliko */, gr: .4, top: 2.3 /* najviše što vodstvo i zamjera mogu dodati povrh lige */, dr: [1.6, -.3, 2.2], dh: .16,  bb: .7, bb2: .9, one: [1.1, 1.8, 1.35] /* od koje do koje snage računala i računalnog goluba napadaju jedno po jedno i koliko je sekundi između dva udarca */, spd: .1 /* najjači golub je toliko brži */, duk: [.3, .12] /* koliko se jaki golub bolje izmakne skoku računala i skoku čovjeka */, bk2: .2 /* najjači skupe snagu za okret još brže */, see: [.8, .3], wind: [1.1, .8], lock: [.34, .2], gap: [5, 2.2], turn: [.6, .35], miss: [5, 2.2], rad: .85, roll: [.5, 1], lead: [.3, .95], move: [.2, .8], eye: [.9, 1.6], hop: [.7, .93], fear: [1, .2], jink: [3, 1.1], zig: .22, zig2: .45, jig: .42, dd: .85, see2: .13, back: [8, 6.5] /* za koliko sekundi golub bez okreta opet skupi snagu: lovcima piše da okreta više nema, pa to mora vrijediti */, fast: 1, bob: [.9, .6] };
export const TIME = { need: 60, near: 5.5, x2: 2, hat: 3, rose: 5, last: 8, lst: [8, 6, 5, 4] }; // način „vrijeme”: sekunde za pobjedu, koliko jato ostaje na jednom mjestu, množitelji; lst: koliko treba izdržati u komadu za pobjedu, a svaki put kad ti pred kraj otmu tijelo, idući put treba manje
// golub na lovčevoj glavi: dokle doseže skok, koliko sekundi vrijedi jedno srce, kad to javi ostalima i kad nositelju nešto postane čudno; bot: nakon koliko ga računala primijete
// perec na leđima svakog lovca. Golub koji mu se prišulja s leđa (a: najmanji kut od smjera kamo lovac gleda), dođe na r metara i ostane T sekundi, ukrade mu ga: vrijedi kao mrvica
// Tada je do sus golubova oko žrtve (do sr metara) pod sumnjom su sekundi. cr: koliko je mrvica na tlu. bot: kad i koliko rado krade računalo, koliko čeka okrenutog lovca i koliko brzo hoda
export const PEREC = { r: 1.75, a: 1.15, T: .55, dy: .9, sus: 5, sr: 4.6, sr2: 9, su: 4.6, see: 15, cr: 1, run: 3 /* koliko brzo golub hoda dok ga nitko ne gleda */, hear: 3.4 /* s koliko metara lovac čuje korake iza leđa */, step: [6, 1.3] /* najviše svakih toliko sekundi, koliko traje znak */, more: 5 /* nakon toliko sekundi bez hrane na tlu se pojavi nova mrvica */, bot: { t: [1, 2.6], p: .85, v: 2.7, vm: 4.5 /* najviše, za lovcem koji hoda */, wait: [1.5, 2.6] /* koliko miruje dok ga računalo ili čovjek gleda */, max: 9, back: 1.05 }, rob: .85, grp: .55 /* koliko često skupina iz jata krene za lovcem umjesto na mrvicu */, st: [1.4, 3] /* koliko računalni lovac stoji kad stigne kamo je krenuo */ };
export const TOP = { r: 2.8, lag: 1.5, eat: 1.8, cd: 5, y: 2.14, tell: 2.4, hint: 3.2, bot: [4.2, 2] };
export const BOO = { first: 3.5, r: 6.5, cd: 4.5, all: 2.4, w: .28, v: .035, hop: .55, win: .95, calm: 2.3, out: 1.7, back: [5.6, 7.4] /* nakon koliko se sekundi vrate oni koje je otjerao */, sus: 7 /* toliko ih uz pravoga ostane pod sumnjom */, su: 4 /* i toliko dugo */ }; // lovac vikne: jato u krugu poskoči, a glumac mora poskočiti s njim
export const SHOO = { v: 4.6, run: 7, r: 2.8, gap: 2.4, lazy: .1, win: .95, hold: .45 }; // lovac trči kroz jato: golubovi u krugu r prhnu (hodom od v upola bliži), svaki najviše jednom u gap sekundi, a lijenih je lazy; igrač ima win sekundi da prhne i on (hold: tek dulji Space je polijetanje)
export const OFFEND = { seq: "nssmssns", v: 12, T: [.4, 1], lock: .75 }; // krivi pogodak: n jato ga odnese, m jato ga napadne, s golub ga ošamari; koliko brzo golub dotrči i koliko nakon šamara puška ne radi
export const NIGHT = { r: 15, cone: .33, face: .2, see: [.03, .16] }; // „Night”: domet i pola kuta svjetiljke, koliko golub mora gledati prema njoj, koliko brzo računalo primijeti oči
// cinkaroš: krivi golub krilom pokaže na pravoga. T koliko dugo pokazuje, gap razmak dvaju pokazivanja po lovcu, err koliko najviše griješi (izbliza, izdaleka), far što je daleko,
// len najkraći i najduži trag strelica, h koliko visoko lete; bot: dokle ga računala vide, kako brzo shvate, koliko često ga poslušaju (slabija, jača), koliko široko gledaju
export const SNITCH = { T: 1.6, gap: 1.15, all: 2.6 /* najmanji razmak između dva cinkaroša, za sve lovce zajedno */, err: [.08, .3], far: 14, len: [3, 9], h: .62, bot: { see: 17, rt: [.35, .8], p: [.3, .8], w: .3, d: 9 } };
export const TONY = { size: 1.8, p: .6, first: 2, ok: 7, look: .75, r: 1.9, shy: .85, oops: .16 }; // „Big Tony”: veličina, kolika je vjerojatnost da dođe, od kojeg traženja, koliko ima mira nakon što nekoga pošalje u zrak, koliko gleda prije nego što zove ekipu, dokle štiti one oko sebe, koliko ga se računala boje i koliko ga često ipak pogode
export const HUM = { quiet: 9, still: [6, 9], slow: [.7, 1.7], run: .5, soft: [9, 8, .25], wait: [1.5, 1.4] }; // kad traži i čovjek, računala su strpljivija: koliko dugo ne viču BOO!, koliko golub miruje, koliko sporije kreće po mrvicu, koliko rado trči s jatom, od koje sekunde računala opet vide kao inače, koliko golub čeka prije nego što poleti
// traženje: pucaj odmah! Krivi golub ostane bez perja i pobjegne, pa pravome ostaje sve manje zaklona
export const STRIP = { gap: [.5, .5, .68, .9, 1.28, 1.65] /* pauza između hitaca u jato, po broju ljudi među lovcima */, clog: [1.1, 1.5, 1.9] /* krivi golub začepi pušku perjem: koliko sekundi prvi, drugi i svaki idući put u rundi */, slap: [5, 9] /* koji se krivi golub po redu vrati i ošamari strijelca: prvi put i svaki koji put poslije */, min: 5 /* s toliko golubova više se nema gdje skriti */, bot: [3.6, 2.4] /* svakih koliko sekundi računalo puca u jato, od slabog do jakog */, wind: [.35, .6] /* koliko pritom cilja */, go: [.7, 1.2] /* kad počnu */, luck: [9, .4, 9, .4], top: [6, .6] /* isto za najjače protivnike */ /* nakon koliko sekundi i pravi golub dođe pod metak i s kojom težinom: kad je u njemu čovjek, pa kad ga traži čovjek */, hop: .8 /* poskok u toliko zadnjih sekundi izbjegne hitac */ };
export const FACE = { s: .95, out: .14, up: .3, r: 10, cone: .42, far: 6, big: 1.9, lead: 2.2, see: [.1, .45], near: .45, sly: [.15, .75], wait: 3 }; // ljudsko lice pri jelu: koliko traje, koliko brzo nestane, s koliko se metara i pod kojim kutom broji da ga lovac može vidjeti
export const BONK = { s: .8, f: 6, imm: 3.5, hu: 5, wet: 1.6, wetH: 2.4, old: .3, skid: .55, sv: 1.22, gap: 14 }; // lovci su suparnici: metak drugog lovca sruši
export const PIGEON_LIVES = 3;
export const LETTERS = { min: 3, max: 7, def: 5, solo: 3, soloH: 3 }; // solo: kad čovjek sam igra goluba
export const HUNTERS = { min: 2, max: 4, def: 3 };
export const ROUND_TIME = 55;       // nakon toga golub ogladni i lovci ga vide
export const START_DELAY = 4;       // prednost goluba na početku (s)
export const HIT_SAFE = [5.5, 7, 8, 9, 10]; // neranjivost nakon pogotka (s), po broju ljudi među lovcima
export const STARVE = 20;           // toliko sekundi nakon gladi golub gubi život, i tako redom
export const HIGH = 45;             // iznad ove visine lovci stalno vide goluba, a vjetar ga gura dolje
export const ALARM_R = 25, ALARM_T = 18, ALARM_GAP = 2.5; // nakon uzetog pisma: krug, trajanje i razmak bljeskova dok golub ne glumi
export const ALARM_HUM = 10;         // uzbuna kad su među lovcima barem dva čovjeka
export const SHIELD = 12;           // golub je zaštićen do prvog pisma, ali najviše toliko od početka meča
export const LOST_T = 6, LOST_R = 20; // lovac bez traga nakon toliko sekundi dobije mig: krug ovog polumjera
export const HAT_T = 8, HAT_K = 3;  // golub na lovčevoj glavi: najdulje trajanje i množitelj coina
export const LOAF_R = 15, LOAF_T = 5, LOAF_W = 1; // Bettyn kruh: dokle ga jato čuje, koliko dugo kljuca i koliko golub ima vremena prije nego što jato krene (s)
export const FLOUR_R = 4.5, FLOUR_L = 9, FLOUR_T = 5; // oblak brašna: polumjer, trajanje i koliko dugo golub ostavlja trag
export const RUN = 3.8;             // brzina jata (i glumca) koje trči prema kruhu
export const CHASE_EASE = .4;     // botovi su u potjeri oštriji (manje = opasnije)
export const CHASE_GAP = 3;         // u završnoj potjeri golub bljesne svakih toliko sekundi
export const RAD_R = 62, RAD_W = .15, RAD_J = 10; // Steveov radar: domet, pola širine snopa i koliko laže kad ga golub pogodi poštom
export const HINT_R = 15;           // radar i raketa za glumca pokažu samo krug ovog polumjera (m)
export const BOT_AIM = { 1: .5, 2: 1, 3: 1.6, 4: 2.3 }, BOT_HUM = 3; // razmak hitaca botova po broju lovaca (više je lakše za goluba) i dodatno kad je među lovcima čovjek
// bot-lovac: vidljivo cilja (s), pa ispali jedan ozbiljan hitac; LOCK prije hica više ne prati goluba, zato skretanje pomaže
export const WIND = [.8, 1.1], LOCK = .3, SHOT_R = 1.05, SHOT_GAP = [3.3, 4.9];
export const DODGE = .75;           // vjerojatnost da bot-golub skrene na znak
export const botEase = need => 1 + (need - 3) * .9;    // više pisama, sporiji i neprecizniji botovi
export const HOLD_R = 12, HOLD_T = 5, HOLD_HUM = [0, 0, 9, 6, 5], CHASE_SAFE = [0, 0, 5, 7, 9]; // u potjeri golub mora ovoliko blizu Ruže izdržati toliko sekundi
export const CLOSE_M = 1.8;       // metak koji prođe ovoliko blizu (m) je „Close call!”
export const MOB_T = 3.2;         // toliko sekundi jato napada lovca koji pogodi krivog goluba
export const RUSH_T = 2.5;        // kratko ubrzanje lovcu nakon pogotka
export const COO = 12;              // svakih toliko sekundi glumac mora zagukati
export const BOLD_R = 6;            // gluma ovako blizu lovca puni snagu i skill
// golub zarađuje coine dok glumi, a lovac ga gleda i ne puca: coina u sekundi po lovcu
export const WATCH = [[6, 2], [12, 1], [30, .4]], WATCH_FOV = .5, POSE_BONUS = 1.5;
export const PRANKS = [
  { id: "dojava", name: "False tip", ic: "📍", cost: 5, time: 6, desc: "Sends hunters to the wrong place." },
  { id: "kape", name: "Hats for all", ic: "🧢", cost: 8, time: 12, desc: "Every pigeon wears a mail cap." },
  { id: "ruza", name: "Call Aunt Rose", ic: "👜", cost: 8, range: 40, desc: "She hits the closest hunter with her handbag." },
];
// lovčev kotač: coine dobiva od životinja i od metka koji prođe tik uz goluba
export const BUYS = [
  { id: "mig", name: "Hot tip", ic: "🔍", cost: 6, r: 6, desc: "Shows a small circle around the pigeon.", once: 1 },
  { id: "punjenje", name: "Quick reload", ic: "⚡", cost: 5, desc: "Full magazine and gadgets ready now." },
  { id: "kava", name: "Coffee", ic: "☕", cost: 4, time: 5, desc: "Run faster for 5 seconds." },
];
export const START_C = 2, HIT_C = 5, NEAR_C = 4; // coini: na početku, za pogodak i za metak koji prođe tik uz goluba
export const CAMP_GAP = 15;       // istog lovca Teta Ruža udari najviše jednom u toliko sekundi
export const SPRINT_E = [21, 15.75]; // snaga koju sprint troši u sekundi: s ljudima među lovcima, sam protiv botova
export const LOST_1 = 4;           // u prvom meču lovac mig dobije ranije
export const FLUT = 5.5;           // u uzbuni kroz jato svakih toliko sekundi prođe val poskakivanja
export const EASY_T = 15;         // toliko sekundi na početku sprint troši upola manje snage
export const POST_R = [32, 40], POST_FAR = 45; // lovci rundu čekaju ovoliko daleko od pisama; tko je dalje od POST_FAR, doleti
export const NET_R = 4.2; // malo šire od dohvata pisma, inače golub pokupi pismo a da mrežu ni ne takne
export const PICK_R = 4, DROP_R = 5, RUZA_R = 13;

export const TYPES = {
  strijelac: {
    name: "Buck", role: "Sniper", color: "#4f8a3c",
    ic: "🎯", gain: "Hits from far away.",
    weapon: { name: "Rifle", mag: 5, reload: 2.4, gap: .95, speed: 230, spread: .0015, hip: .02, pellets: 1, range: 260, zoom: 22, kick: .05 },
    tools: [{ id: "raketa", name: "Flare", cd: 22, d: "Shows the pigeon. If it hides, shows a circle." }],
  },
  zamkar: {
    name: "Zora", role: "Trapper", color: "#c7702b",
    ic: "🪤", gain: "Turns letters into traps.",
    weapon: { name: "Shotgun", mag: 2, reload: 1.9, gap: .4, speed: 130, spread: .045, hip: .055, pellets: 9, range: 55, zoom: 52, kick: .08 },
    tools: [{ id: "mreza", name: "Net", cd: 14, max: 3, d: "Catches a pigeon that lands or flies through." }, { id: "mamac", name: "Fake letter", cd: 26, d: "The wrong letter catches the pigeon." }],
  },
  tehnicar: {
    name: "Steve", role: "Techie", color: "#2f7fb8",
    ic: "📡", gain: "Finds a hidden pigeon.",
    weapon: { name: "Pistol", mag: 12, reload: 1.5, gap: .17, speed: 170, spread: .008, hip: .02, pellets: 1, range: 110, zoom: 45, kick: .025 },
    tools: [{ id: "radar", name: "Radar", cd: 18, max: 2, d: "Points toward the pigeon, even a hidden one. Two radars cross." }, { id: "bomba", name: "Sensor bomb", cd: 20, max: 2, d: "Blows the pigeon's cover when it comes close." }],
  },
  pekarica: {
    name: "Betty", role: "Baker", color: "#8fb8d6",
    ic: "🥖", gain: "The flock runs. The fake hesitates.",
    weapon: { name: "Baguette launcher", mag: 3, reload: 2.3, gap: .95, speed: 75, spread: .012, hip: .03, pellets: 1, range: 55, zoom: 52, kick: .09, fat: .55 },
    tools: [{ id: "kruh", name: "Bread", cd: 13, d: "Pigeons near it run to eat. Shoot the one that doesn't." }, { id: "brasno", name: "Flour", cd: 12, max: 2, d: "A pigeon that moves through it leaves a white trail." }],
  },
  sokolar: {
    name: "Hank", role: "Falconer", color: "#a8894e",
    ic: "🦢", gain: "His goose hunts flying pigeons.",
    weapon: { name: "Blunderbuss", mag: 2, reload: 1.9, gap: .45, speed: 150, spread: .055, hip: .062, pellets: 12, range: 50, zoom: 54, kick: .13 },
    tools: [{ id: "gary", name: "Gary", cd: 17, d: "Your goose chases a flying pigeon. It drops the letter." }, { id: "zvizduk", name: "Whistle", cd: 11, d: "Aim at a roof. Gary guards it and honks at the pigeon." }],
  },
  kaskader: {
    name: "Rocco", role: "Stuntman", color: "#6a78d9",
    ic: "🤸", gain: "Goes wherever the pigeon goes.",
    weapon: { name: "Revolver", mag: 6, reload: 2.1, gap: .34, speed: 175, spread: .011, hip: .028, pellets: 1, range: 75, zoom: 46, kick: .075 },
    tools: [{ id: "klip", name: "Plunger", cd: 9, d: "Aim at a roof edge. The rope pulls you up there." }, { id: "trampolin", name: "Trampoline", cd: 16, max: 1, d: "Bounces hunters high. Pigeons can't land on it." }],
  },
};
// Rocco: domet i brzina užeta, trajanje i visina trampolina
export const FEATHER_T = 6, FEATHER_AGO = 3, FEATHER_TREE = 12, FEATHER_GAP = 8, FEATHER_R = 40, FIRST_SAFE = 8; // pero padne kad lovci toliko nemaju trag; zaštita nakon prvog pisma
export const TRACK_T = 8, ICE_K = 2.2; // trag u snijegu traje 8 s; trenje lovca na ledu (inače 13)
export const ROPE_R = 30, ROPE_V = 24, TRAMP_T = 45, TRAMP_H = 11, TRAMP_GAP = 4;
// guska Gary: brzina i trajanje lova, domet ugriza, polumjer i trajanje straže
export const GARY_V = 23.5, GARY_T = 5, GARY_R = 1.6, GUARD_R = 15, GUARD_T = 30;
export const TYPE_IDS = Object.keys(TYPES);

export const SKILLS = {
  nevidljiv: { name: "Invisibility", time: 5, cd: 24, ic: "👻", desc: "Hunters can't see you for 5 seconds. Bullets still hurt!", card: "Hunters can't see you. Bullets still hurt!", when: "when someone aims at you, then turn." },
  dvojnik: { name: "Decoys", time: 9, cd: 20, ic: "🎭", desc: "Three fake pigeons fly off.", card: "Three fake pigeons fly off.", when: "in the open, then fly the other way." },
  turbo: { name: "Turbo", time: 2.6, cd: 15, ic: "💨", desc: "Almost twice as fast for a moment.", card: "Almost twice as fast.", when: "to cross open ground or escape." },
};
export const SKILL_IDS = Object.keys(SKILLS);
// kad je cijelo jato na jednom mjestu, a lovci su suparnici, neke sprave rade drukčije
const SW_T = {
  strijelac: { gain: "His flare narrows it down.", tools: [{ id: "raketa", name: "Flare", cd: 18, d: "Shows a small circle around the pigeon." }] },
  zamkar: { gain: "Fools the other hunters.", tools: [{ id: "mreza", name: "Net", cd: 12, max: 3, d: "Catches a flying pigeon. And your rivals." }, { id: "drveni", name: "Wooden pigeon", cd: 12, max: 2, d: "It never jumps. Let the others shoot it." }] },
  tehnicar: { gain: "His radar points at the pigeon.", tools: [{ id: "radar", name: "Radar", cd: 18, max: 2, d: "Points at the pigeon, even a hidden one." }, { id: "bomba", name: "Sensor bomb", cd: 20, max: 1, d: "Goes off if the pigeon is within 6 m." }] },
  sokolar: { gain: "His goose sniffs it out.", tools: [{ id: "zvizduk", name: "Sniff", cd: 11, d: "Aim at the flock. Gary honks if the pigeon is within 5 m." }, { id: "gary", name: "Gary", cd: 17, d: "Your goose chases a flying pigeon." }] },
  kaskader: { gain: "Jumps over everybody." },
}, KL_T = {};
export function setMode(m) { const s = m && m !== "klasik"; for (const k in TYPES) { const T = TYPES[k], o = KL_T[k] ??= { gain: T.gain, tools: T.tools }; T.gain = s && SW_T[k]?.gain || o.gain; T.tools = s && SW_T[k]?.tools || o.tools; } }
setMode(MODE);

export const EVENTS = {
  magla: { name: "Thick fog", desc: "You can barely see." },
  oluja: { name: "Storm", desc: "Lightning gives the pigeon away." },
  jato: { name: "Flock", desc: "Which one is real?" },
  noc: { name: "Night", desc: "Flashlights on!" },
  mjesec: { name: "Low gravity", desc: "Hunters jump over rooftops." },
  kruh: { name: "Bread!", desc: "The flock runs for it.", al: 1 },
  macka: { name: "Cat", desc: "Freeze when it stares.", al: 1 },
  dvije: { name: "Two Roses", desc: "Look for the moustache.", al: 1 },
  div: { name: "Giant pigeon", desc: "So are its droppings." },
};
// v6: lovci se razlikuju samo po oružju; jedna rečenica za izbor u izborniku i sobi
export const HUN6 = { strijelac: "Rifle. Slow, but hits from far away.", zamkar: "Shotgun. Best up close.", tehnicar: "Pistol. Quick and easy to aim.", pekarica: "Baguette launcher. Big, slow loaves.", sokolar: "Blunderbuss. One huge blast.", kaskader: "Revolver. Quick, with a kick." };
// tajni savjeti na učitavanju i dok se čeka meč; svaki mora odgovarati pravilima u sim.js
export const TIPS = {
  golub: ["Hunters staring at you? Don't move. They're paying you.", "Sit on a hunter's head. Coins drop three times faster.", "Buy hats for everyone. Then vanish in the crowd.", "Drop your “mail” on a hunter's face. They can't see.", "Someone dropped bread? Run with the flock, not away from it.", "Flour in the air? Stand still until it settles.", "Take a nap in the crowd. Sleeping pigeons don't coo.", "Drop your “mail” on a radar. It starts to lie."],
  lovac: ["A pigeon that coos may not be a pigeon.", "Shoot the wrong pigeon and the whole flock comes for you.", "Flock on you? Touch a teammate and pass it on.", "Yellow vents throw you onto the roof.", "Don't camp at Aunt Rose's door. She has a handbag.", "Shoot a duck, buy a coffee.", "Two radars cross where the pigeon sits.", "Throw bread and look for the one that isn't hungry.", "Bullets that almost hit the pigeon pay coins too."],
};
export const TIPS_S = {
  golub: ["Every crumb and every pretzel is one more roll. A rolling pigeon can't be hit.", "Nobody looks at you? Then you walk faster.", "Steal a pretzel from behind. If they turn around, stand still.", "Nobody looks up. Sit on a hunter's head and crumbs come by themselves.", "A few pigeons run to a crumb? Run with them.", "Someone shouts BOO? Hop at once, like the others.", "Roll when the red ring closes. That's when they shoot.", "Someone aims at you? Hop, and your neighbour gets it.", "Only a few friends left? Fly off before they pick you.", "Poop on a hunter's face. They can't see a thing.", "Coins on the way make you faster."],
  lovac: ["NOM! The pigeon just ate there. It can't be far.", "Steps behind you? Turn around, or kiss your pretzel goodbye.", "Stand with your back to a wall and nobody steals your pretzel.", "Everybody is looking at you? It's on your head. Shout BOO!", "Shout BOO! from the middle of the flock.", "Some pigeons are simply chubby. Look for the one that keeps growing.", "Don't run after the pigeon. Cut it off at Aunt Rose.", "Your first hit is a feather. The second one puts you in its body.", "Wrong pigeons lose their feathers. And their dignity. Keep shooting.", "Yellow vents throw you forward. Aim them at the pigeon.", "Don't wait at Aunt Rose's door. She has a handbag."],
};
export const EVENT_IDS = Object.keys(EVENTS); // al: vezan za uzbunu, pa ne dolazi u zadnjoj rundi
export const EV_ICON = { magla: "🌫️", oluja: "⛈️", jato: "🐦", noc: "🔦", mjesec: "🌙", kruh: "🍞", macka: "🐈‍⬛", dvije: "👵👵", div: "🦖" };

// gluma: 1 = običan golub bez kape, 2 spava, 3 sunča se, 4 šešir na lovčevoj glavi, 5 pleše. Sve osim šešira radi i jato.
export const POSES = ["Sleep", "Sunbathe", "Hat", "Dance"], POSE_IC = ["😴", "☀️", "🎩", "💃"], WAKE = 1;
export const POSE_D = ["You don't coo, but need 1 s to wake up.", "Coins x1.5 while hunters look.", "Jump on that hunter's head. Coins x3.", "Pigeons gather around you. It's loud."], POSE_H = ["Asleep. No cooing.", "Sunbathing. Coins x1.5", "You're a hat.", "Dancing! Company is coming."];
export const FALLS = { mreza: "got stuck in a net", izmet: "slipped on pigeon poop", torba: "got hit by a handbag", bomba: "stood too close to a bomb", visina: "fell off a rooftop", gary: "got bitten by Gary the goose", zid: "aimed for the roof and hit the wall", bonk: "got bonked" };

export const ANIMALS = {
  zec: { name: "Rabbit", coins: 5, r: .45 },
  patka: { name: "Duck", coins: 8, r: .5 },
  vrana: { name: "Crow", coins: 10, r: .5 },
  fazan: { name: "Golden pheasant", coins: 25, r: .6 },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// dvoboj prije pobjede: najviše puta u rundi, razmak, kamera, trajanje dolaska (prvi put, ostali), kad lovac tresne, koliko se čeka NOW!, dokad se smije varati, koliko NOW! traje,
// dopust za vezu i za glas, trajanje ishoda (golub, lovac), koliko često računalo i teta Ruža varaju; bot: vrijeme početnika i najjačeg, najmanje i raspon; fall: koliko često nasjednu
export const DUEL = { max: 2, calm: 2.6, gap: 5, cam: 7.6, half: 3.7, in: [2.6, 1.9], drop: .62, hold: .35, wait: [1.6, 3.7], top: 4.6, now: 1.7, lag: .35, mic: .28, res: [1.7, 1.35], trick: .42, rose: .6, bot: [.76, .42, .3, .1], fall: [.3, .08] };
// VEZA MEĐU PRIJATELJIMA. stun: poslužitelji koji pregledniku kažu njegovu javnu adresu. relay: posrednik (TURN) koji prenosi šifrirani promet kad izravna veza ne uspije, na primjer na mobilnim podacima; { urls: [...], user, pass } ili { urls: [...], secret } (lozinka se tada računa i vrijedi dva dana). Bez njega se takav prijatelj ne može spojiti: besplatni posrednik iz PeerJS-a ugašen je krajem 2023. Ovo je javni Open Relay (metered.ca/tools/openrelay): bez računa, tajna je javno objavljena, a promet je i dalje šifriran od igrača do igrača; može i nestati bez najave, pa igra radi i bez njega (relay: null).
export const NET = { stun: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"], relay: { urls: ["turn:staticauth.openrelay.metered.ca:80", "turn:staticauth.openrelay.metered.ca:443?transport=tcp", "turns:staticauth.openrelay.metered.ca:443?transport=tcp"], secret: "openrelayprojectsecret" } };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
export const damp = (k, dt) => 1 - Math.exp(-k * dt);
export const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
