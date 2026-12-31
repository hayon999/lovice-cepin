// Crtanje: nebo, sunce, sjene, završna obrada slike i vremenske prilike.
// Ugođaj: prirodno dnevno svjetlo, prigušene boje, jasan kontrast.
import * as THREE from "three";
import { EffectComposer } from "../vendor/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "../vendor/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "../vendor/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "../vendor/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "../vendor/addons/postprocessing/OutputPass.js";
import { SMAAPass } from "../vendor/addons/postprocessing/SMAAPass.js";
import { GTAOPass } from "../vendor/addons/postprocessing/GTAOPass.js";
import { W } from "./world.js";
import { setAniso } from "./textures.js";
import { clamp, damp, SNOW } from "./config.js";

export let renderer, scene, camera, sun, hemi, composer, sky;
let gtao, bloom, smaa, grade, env, pm, qual = 2, slow = 0, quick = 0, autoQ = true, frameT = 0;
export const quality = () => qual;

export const SUN = new THREE.Vector3(-.46, .72, .52).normalize();
const LOOK = { // boje i jačine po vremenu
  dan:   { top: "#5f86ab", mid: "#aebfca", low: "#d8dcd8", fog: "#b9cbd0", f0: 230, f1: 860, sun: "#ffe6bd", si: 5.1, hi: .74, env: .8, exp: 1.0, cloud: .55, emi: 0, wind: 0 },
  magla: { top: "#a7b0b4", mid: "#b6bdbf", low: "#bcc2c2", fog: "#b3babb", f0: 6, f1: 82, sun: "#f2eee4", si: 1.3, hi: .9, env: .75, exp: 1.1, cloud: .9, emi: .5, wind: .1 },
  oluja: { top: "#38444f", mid: "#616d76", low: "#838b8d", fog: "#6f7a80", f0: 40, f1: 300, sun: "#c5d2dd", si: 1.0, hi: .8, env: .55, exp: 1.35, cloud: 1, emi: .7, wind: 1 },
  noc:   { top: "#0b1626", mid: "#1c2e44", low: "#354a5e", fog: "#22344a", f0: 30, f1: 330, sun: "#9dbce8", si: .85, hi: .42, env: .28, exp: 1.9, cloud: .45, emi: 1.5, wind: .1 },
  zlato: { top: "#7a90ad", mid: "#efc796", low: "#fbd9a4", fog: "#e0bf97", f0: 200, f1: 780, sun: "#ffc27a", si: 5.4, hi: .92, env: .95, exp: 1.08, cloud: .42, emi: .3, wind: 0 }, // jedno pismo odlučuje meč: kasno zlatno popodne
  disko: { top: "#1b3646", mid: "#46666b", low: "#c4ab8c", fog: "#5d7a7c", f0: 90, f1: 520, sun: "#ffc99c", si: 1.7, hi: .72, env: .55, exp: 1.34, cloud: .4, emi: 1.1, wind: 0 },
};
if (SNOW) { // plavi sat: ružičasto-plavo nebo, topla svjetla, snijeg nosi svjetlinu
  Object.assign(LOOK.dan, { top: "#22386a", mid: "#6f6a9c", low: "#e2a59c", fog: "#8794b8", f0: 130, f1: 620, sun: "#ffc8a6", si: 1.5, hi: .78, env: .62, exp: 1.02, cloud: .5, emi: 2, wind: .1 });
  Object.assign(LOOK.magla, { top: "#b9c2cf", mid: "#c5ccd6", low: "#d0d5dc", fog: "#c9d0da", emi: 1.3 }); Object.assign(LOOK.noc, { hi: .6, exp: 1.6 });
  Object.assign(LOOK.zlato, { top: "#33406f", mid: "#b27c86", low: "#ffb27a", fog: "#b78d8e", f0: 130, f1: 620, sun: "#ffa45c", si: 2.5, hi: .72, env: .58, exp: 1.02, emi: 2, wind: .1 });
}
const cur = {}, goal = {}, KC = ["top", "mid", "low", "fog", "sun"], KN = ["f0", "f1", "si", "hi", "env", "exp", "cloud", "emi", "wind"];
for (const k of KC) { cur[k] = new THREE.Color(LOOK.dan[k]); goal[k] = new THREE.Color(LOOK.dan[k]); } for (const k of KN) cur[k] = goal[k] = LOOK.dan[k];
let wk = .9; export function setWeather(list, now = false) {
  wk = list.includes("noc") ? 3 : 1.3; // mrak padne odjednom
  const l = list.includes("noc") ? { ...LOOK.noc } : list.includes("disko") ? { ...LOOK.disko } : list.includes("zlato") ? { ...LOOK.zlato } : list.includes("oluja") ? { ...LOOK.oluja } : list.includes("magla") ? { ...LOOK.magla } : { ...LOOK.dan };
  if (list.includes("noc") && list.includes("magla")) { l.f0 = 5; l.f1 = 95; } if (list.includes("oluja")) l.wind = 1; if (list.includes("magla") && list.includes("oluja")) l.f1 = 100;
  for (const k of KC) { goal[k].set(l[k]); if (now) cur[k].copy(goal[k]); } for (const k of KN) { goal[k] = l[k]; if (now) cur[k] = l[k]; }
}
let gain = 1; export const setGain = v => { gain = v; }; // isječak u hladu dobije malo više svjetla
let flash = 0; export const lightning = () => { flash = 1; }, calm = () => { flash = 0; };

export function initGfx(canvas, q = 2) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  canvas.addEventListener("webglcontextrestored", () => { envKey = ""; env = null; }); // mobitel u pozadini uzme slikovnu memoriju pa je vrati: odsjaj neba mora se nacrtati ponovno, inače slika ostane tamna
  renderer.debug.checkShaderErrors = !!window.__test; // u igri se ne čeka izvještaj prevoditelja
  renderer.toneMapping = THREE.AgXToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = true;
  setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  scene = new THREE.Scene(); scene.fog = new THREE.Fog("#c0ccd3", 130, 620); camera = new THREE.PerspectiveCamera(72, 1, .08, 1100); scene.add(camera);
  sun = new THREE.DirectionalLight("#fff", 3); sun.castShadow = true; sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.shadow.camera.near = 1; sun.shadow.camera.far = 420; scene.add(sun, sun.target);
  hemi = new THREE.HemisphereLight("#dfe3e4", SNOW ? "#c3cfe4" : "#7d7462", .5); scene.add(hemi);
  sky = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { top: { value: cur.top }, mid: { value: cur.mid }, low: { value: cur.low }, sunC: { value: cur.sun }, dir: { value: SUN }, t: { value: 0 }, cl: { value: .5 }, si: { value: 1 }, star: { value: 0 }, fl: { value: 0 } },
    vertexShader: "varying vec3 d; void main(){ d=normalize(position); vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }",
    fragmentShader: `varying vec3 d; uniform vec3 top,mid,low,sunC,dir; uniform float t,cl,si,star,fl;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(low,mid,smoothstep(0.,.16,y)); c=mix(c,top,smoothstep(.1,.75,y));
        float s=max(dot(v,dir),0.); c+=sunC*(pow(s,900.)*6.+pow(s,60.)*.16+pow(s,8.)*.08)*si;
        if(star>.01){ vec3 q=floor(v*170.); float st=step(.9975,h(q.xy+q.z*7.1)); c+=st*star*smoothstep(.05,.3,y); }
        if(v.y>.015){ vec2 p=v.xz/(v.y+.12)*1.15+t*.006; float a=fb(p), b=fb(p+dir.xz*.16); float m=smoothstep(.78-cl*.5,1.02-cl*.42,a); float lit=clamp(.62+(a-b)*2.6,0.,1.); vec3 cc=mix(mid*.62,mix(vec3(1.),sunC,.35)*(.35+.65*min(si,1.)),lit); c=mix(c,cc,m*smoothstep(.015,.2,v.y)*.86); }
        gl_FragColor=vec4(c+fl*.7,1.); }` }));
  sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  pm = new THREE.PMREMGenerator(renderer);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  gtao = new GTAOPass(scene, camera, 4, 4); gtao.overrideVisibility = function () { const c = this._visibilityCache; this.scene.traverse(o => { c.set(o, o.visible); if (o.isPoints || o.isLine || o.material && o.material.transparent && o.material.depthWrite === false) o.visible = false; }); }; /* prozirni snopovi i tragovi ne ulaze u sjene kutova */ gtao.updateGtaoMaterial({ radius: .9, distanceExponent: 1.4, thickness: 1.5, scale: 1.1, samples: 10, distanceFallOff: 1, screenSpaceRadius: false }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1, rings: 2, samples: 8 }); gtao.blendIntensity = .85; composer.addPass(gtao);
  bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .16, .6, .95); composer.addPass(bloom);
  /* jedna pokvarena točka (dijeljenje s nulom u nekom materijalu) sjajem bi se raširila u crni pravokutnik preko pola slike */
  { const m = bloom.materialHighPassFilter, a = 'float v = luminance( texel.xyz );', ok = c => `texel.${c} >= 0. && texel.${c} < 1e5 ? min( texel.${c}, 50. ) : 0.`; if (!m.fragmentShader.includes(a)) console.warn('bloom: shader se promijenio'); m.fragmentShader = m.fragmentShader.replace(a, `texel = vec4( ${ok('r')}, ${ok('g')}, ${ok('b')}, ${ok('a')} ); ` + a); } composer.addPass(new OutputPass());
  grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, sat: { value: 1.08 }, con: { value: 1.27 }, vig: { value: .2 }, hurt: { value: 0 }, grey: { value: 0 }, px: { value: new THREE.Vector2() }, sharp: { value: .22 } }, vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float sat,con,vig,hurt,grey,sharp; uniform vec2 px;
      void main(){ vec3 c=texture2D(tDiffuse,u).rgb; vec3 b=(texture2D(tDiffuse,u+vec2(px.x,0.)).rgb+texture2D(tDiffuse,u-vec2(px.x,0.)).rgb+texture2D(tDiffuse,u+vec2(0.,px.y)).rgb+texture2D(tDiffuse,u-vec2(0.,px.y)).rgb)*.25; c+=(c-b)*sharp;
        float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat*(1.-grey)); c=(c-.5)*con+.5; c+=mix(vec3(-.004,.001,.008),vec3(.014,.006,-.012),smoothstep(.15,.8,l));
        vec2 q=u-.5; float v=dot(q,q); c*=1.-vig*v*1.8; c=mix(c,vec3(.55,.04,.02),hurt*smoothstep(.06,.45,v)); gl_FragColor=vec4(clamp(c,0.,1.),1.); }` });
  composer.addPass(grade); smaa = new SMAAPass(4, 4); composer.addPass(smaa);
  setQuality(q, false); addEventListener("resize", resize);
}
export const fxUni = () => grade.uniforms;
export function setQuality(q, manual = true) {
  qual = clamp(q, 0, 2); if (manual) autoQ = false; gtao.enabled = qual === 2; bloom.enabled = qual > 0; smaa.enabled = qual > 0;
  const s = [1024, 2048, 3072][qual], r = [55, 75, 90][qual]; sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; const c = sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); if (W.grass) W.grass.count = [2500, 8000, 14000][qual] < W.grass.instanceMatrix.count ? [2500, 8000, 14000][qual] : W.grass.instanceMatrix.count; resize();
}
export const autoQuality = () => { autoQ = true; };
let frame = null; export function setFrame(w, h) { frame = w ? [w, h] : null; resize(); } // stalna veličina slike za isječke
let fitN = 0, fitW = 0, fitH = 0; // mobitel nakon okretanja zna novu veličinu javiti tek koji trenutak kasnije
export function resize() {
  const [w, h] = frame || [fitW = innerWidth, fitH = innerHeight], p = frame ? 1 : Math.min(devicePixelRatio, [.75, 1, 1.25][qual]); if (frame) camera.clearViewOffset(); camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(p); renderer.setSize(w, h, false); composer.setPixelRatio(p); composer.setSize(w, h); grade.uniforms.px.value.set(1 / (w * p), 1 / (h * p));
}
export function buildEnv() { const s = new THREE.Scene(), m = sky.clone(); s.add(m); const g = new THREE.Mesh(new THREE.CircleGeometry(800, 24), new THREE.MeshBasicMaterial({ color: SNOW ? "#c9d3e6" : "#77756c" })); g.rotation.x = -Math.PI / 2; g.position.y = -12; s.add(g); const r = pm.fromScene(s, .02, .1, 1000); env?.dispose(); env = r; scene.environment = r.texture; }
// isto za lik koji još nije u sceni
export function warmFor(o) { renderer.setRenderTarget(composer.renderTarget1); const M = renderer.compile(o, camera, scene); renderer.setRenderTarget(null); return M; }
// jesu li programi tih materijala prevedeni do kraja, da ih crtanje ne mora čekati
export const ready = M => { for (const m of M) { const p = renderer.properties.get(m).currentProgram; if (p && !p.isReady()) return false; } return true; };
// proba: stvari se jednom nacrtaju, sitne i duboko ispod grada, pa su spremne i sjene, teksture i oblici; u istom trenu vrate se kako su bile
const box = new THREE.Group(); box.position.y = -400; box.scale.setScalar(1e-3);
{ const g = new THREE.PlaneGeometry(), a = new THREE.MeshStandardMaterial(), b = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }); for (const [m, n] of [[a, 0], [b, 1], [b, 0], [a, 1]]) { const o = n ? new THREE.InstancedMesh(g, m, 1) : new THREE.Mesh(g, m); o.castShadow = true; o.frustumCulled = false; box.add(o); } } // točkice tim redom izazovu i sve četiri vrste sjena
export function stage(L, dt) {
  L = L.filter(o => !o.parent || !o.visible); const was = [], par = L.map(o => o.parent); for (const o of L) { box.add(o); o.traverse(q => { was.push(q, q.visible, q.frustumCulled); q.visible = q.material !== null; q.frustumCulled = false; }); }
  scene.add(box); renderer.shadowMap.needsUpdate = true; try { draw(dt); } catch (e) { console.warn(e); } finally { scene.remove(box); for (let i = 0; i < was.length; i += 3) { was[i].visible = was[i + 1]; was[i].frustumCulled = was[i + 2]; } L.forEach((o, i) => par[i] ? par[i].add(o) : box.remove(o)); }
}
// programi za crtanje počnu se prevoditi čim grad stoji, u pozadini, a ne tek kad se prva slika već čeka
export function warm() { updateGfx(0, 0, camera.position); renderer.setRenderTarget(composer.renderTarget1); renderer.compile(scene, camera); renderer.setRenderTarget(null); }
let envKey = "", envAt = 0; export const lost = () => !!renderer?.getContext().isContextLost();
const snap = new THREE.Vector3();
export function updateGfx(dt, t, focus) {
  const k = damp(wk, dt); for (const c of KC) cur[c].lerp(goal[c], k); for (const n of KN) cur[n] += (goal[n] - cur[n]) * k;
  flash = Math.max(0, flash - dt * 3); const fl = flash > .55 || (flash > .2 && flash < .35) ? flash : 0;
  scene.fog.color.copy(cur.fog); scene.fog.near = cur.f0; scene.fog.far = cur.f1; const u = sky.material.uniforms; u.t.value = t; u.cl.value = cur.cloud; u.si.value = Math.min(1, cur.si / 2.5); u.star.value = clamp(cur.emi - .8, 0, 1); u.fl.value = fl;
  // u magli i nebo mora biti magla
  sky.position.copy(camera.position); sun.color.copy(cur.sun); sun.intensity = cur.si + fl * 5; hemi.intensity = cur.hi + fl * 2; scene.environmentIntensity = cur.env; renderer.toneMappingExposure = cur.exp * gain;
  W.wind.value = cur.wind; W.time.value = t; for (const m of W.emissive) { m.userData.e ??= m.emissiveIntensity; m.emissiveIntensity = m.userData.e + cur.emi * (m === W.mats.izlog ? .3 : .65); }
  if (W.water) W.water.offset.set(Math.sin(t * .1) * .02, t * .03); if (W.blades) W.blades.rotation.z = t * (.5 + cur.wind);
  const s = sun.shadow.camera.right * 2 / sun.shadow.mapSize.x * 4; snap.copy(focus).divideScalar(s).round().multiplyScalar(s); sun.target.position.copy(snap); sun.position.copy(snap).addScaledVector(SUN, 210);
  const key = goal.top.getHexString(); if (key !== envKey || (envAt && t > envAt)) { if (key !== envKey) { envAt = envKey ? t + 3 : 0; envKey = key; } else envAt = 0; buildEnv(); }
}
let shN = 0;
// uređaj koji je morao popustiti idući put počinje sa slikom koju je izdržao; nakon mirnog posjeta smije još jednom probati bolju
export const auto = { top: 2, fails: 0, save: null };
export function draw(dt) {
  { const m = renderer.shadowMap, n = frame || qual > 0 ? 1 : autoQ && frameT > 1 / 33 ? 3 : 2; m.autoUpdate = n < 2; if (n > 1 && (++shN % n === 0 || !sun.shadow.map)) m.needsUpdate = true; } // na najslabijoj slici sjene kasne sličicu ili dvije, a posla je upola manje
  { const n = performance.now(); if (!frame && n > fitN) { fitN = n + 400; if (innerWidth !== fitW || innerHeight !== fitH) resize(); } }
  composer.render(dt); // i najslabija slika ide istim putem: izravno na zaslon svi bi se materijali prevodili iznova i igra bi usred meča stala
  if (!autoQ) return; frameT = frameT * .95 + dt * .05; // sporo računalo samo dobije lakšu sliku
  if (document.hidden || dt > .4) return; if (frameT > 1 / 36) { slow += dt; if (slow > 5 && qual > 0) { setQuality(qual - 1, false); slow = -4; auto.save?.(qual, ++auto.fails); } } else slow = Math.max(0, slow - dt);
  if (frameT > 1 / 50) quick = Math.max(0, quick - dt * 3); else if ((quick += dt) > 45) { quick = -1e9; if (qual < auto.top && auto.fails < 2) auto.save?.(qual + 1, auto.fails); }
}
