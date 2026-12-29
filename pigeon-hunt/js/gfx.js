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
};
if (SNOW) { // plavi sat: ružičasto-plavo nebo, topla svjetla, snijeg nosi svjetlinu
  Object.assign(LOOK.dan, { top: "#22386a", mid: "#6f6a9c", low: "#e2a59c", fog: "#8794b8", f0: 130, f1: 620, sun: "#ffc8a6", si: 1.5, hi: .78, env: .62, exp: 1.02, cloud: .5, emi: 2, wind: .1 });
  Object.assign(LOOK.magla, { top: "#b9c2cf", mid: "#c5ccd6", low: "#d0d5dc", fog: "#c9d0da", emi: 1.3 }); Object.assign(LOOK.noc, { hi: .6, exp: 1.6 });
}
const cur = {}, goal = {}, KC = ["top", "mid", "low", "fog", "sun"], KN = ["f0", "f1", "si", "hi", "env", "exp", "cloud", "emi", "wind"];
for (const k of KC) { cur[k] = new THREE.Color(LOOK.dan[k]); goal[k] = new THREE.Color(LOOK.dan[k]); } for (const k of KN) cur[k] = goal[k] = LOOK.dan[k];
export function setWeather(list, now = false) {
  const l = list.includes("noc") ? { ...LOOK.noc } : list.includes("oluja") ? { ...LOOK.oluja } : list.includes("magla") ? { ...LOOK.magla } : { ...LOOK.dan };
  if (list.includes("noc") && list.includes("magla")) { l.f0 = 5; l.f1 = 95; } if (list.includes("oluja")) l.wind = 1; if (list.includes("magla") && list.includes("oluja")) l.f1 = 100;
  for (const k of KC) { goal[k].set(l[k]); if (now) cur[k].copy(goal[k]); } for (const k of KN) { goal[k] = l[k]; if (now) cur[k] = l[k]; }
}
let gain = 1; export const setGain = v => { gain = v; }; // isječak u hladu dobije malo više svjetla
let flash = 0; export const lightning = () => { flash = 1; }, calm = () => { flash = 0; };

export function initGfx(canvas, q = 2) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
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
export function resize() {
  const [w, h] = frame || [innerWidth, innerHeight], p = frame ? 1 : Math.min(devicePixelRatio, [.75, 1, 1.25][qual]); if (frame) camera.clearViewOffset(); camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(p); renderer.setSize(w, h, false); composer.setPixelRatio(p); composer.setSize(w, h); grade.uniforms.px.value.set(1 / (w * p), 1 / (h * p));
}
export function buildEnv() { const s = new THREE.Scene(), m = sky.clone(); s.add(m); const g = new THREE.Mesh(new THREE.CircleGeometry(800, 24), new THREE.MeshBasicMaterial({ color: SNOW ? "#c9d3e6" : "#77756c" })); g.rotation.x = -Math.PI / 2; g.position.y = -12; s.add(g); const r = pm.fromScene(s, .02, .1, 1000); env?.dispose(); env = r; scene.environment = r.texture; }
let envKey = "", envAt = 0;
const snap = new THREE.Vector3();
export function updateGfx(dt, t, focus) {
  const k = damp(.9, dt); for (const c of KC) cur[c].lerp(goal[c], k); for (const n of KN) cur[n] += (goal[n] - cur[n]) * k;
  flash = Math.max(0, flash - dt * 3); const fl = flash > .55 || (flash > .2 && flash < .35) ? flash : 0;
  scene.fog.color.copy(cur.fog); scene.fog.near = cur.f0; scene.fog.far = cur.f1; const u = sky.material.uniforms; u.t.value = t; u.cl.value = cur.cloud; u.si.value = Math.min(1, cur.si / 2.5); u.star.value = clamp(cur.emi - .8, 0, 1); u.fl.value = fl;
  // u magli i nebo mora biti magla
  sky.position.copy(camera.position); sun.color.copy(cur.sun); sun.intensity = cur.si + fl * 5; hemi.intensity = cur.hi + fl * 2; scene.environmentIntensity = cur.env; renderer.toneMappingExposure = cur.exp * gain;
  W.wind.value = cur.wind; W.time.value = t; for (const m of W.emissive) { m.userData.e ??= m.emissiveIntensity; m.emissiveIntensity = m.userData.e + cur.emi * (m === W.mats.izlog ? .3 : .65); }
  if (W.water) W.water.offset.set(Math.sin(t * .1) * .02, t * .03); if (W.blades) W.blades.rotation.z = t * (.5 + cur.wind);
  const s = sun.shadow.camera.right * 2 / sun.shadow.mapSize.x * 4; snap.copy(focus).divideScalar(s).round().multiplyScalar(s); sun.target.position.copy(snap); sun.position.copy(snap).addScaledVector(SUN, 210);
  const key = goal.top.getHexString(); if (key !== envKey || (envAt && t > envAt)) { if (key !== envKey) { envAt = envKey ? t + 3 : 0; envKey = key; } else envAt = 0; buildEnv(); }
}
// retrovizor: isti prizor još jednom, unatrag, u malu sliku pri vrhu ekrana. R je pravokutnik u pikselima stranice, a prozirnost
let mir = null, mirN = 0; const mirV = new THREE.Vector2();
export function mirror(eye, at, fov, R, a) {
  if (!mir) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }), sc = new THREE.Scene(), m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, uniforms: { t: { value: rt.texture }, s: { value: new THREE.Vector2(3, 1) }, r: { value: 12 }, a: { value: 1 } }, vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }",
      fragmentShader: `varying vec2 u; uniform sampler2D t; uniform vec2 s; uniform float r,a;
        void main(){ vec2 p=abs((u-.5)*s)-s*.5+r; if(length(max(p,0.))>r) discard; gl_FragColor=vec4(texture2D(t,vec2(1.-u.x,u.y)).rgb,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          vec3 c=gl_FragColor.rgb; float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.08); c=(c-.5)*1.2+.5; vec2 q=u-.5; c*=1.-dot(q,q)*.7; gl_FragColor=vec4(clamp(c,0.,1.),a); }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q); mir = { rt, sc, m, c: new THREE.PerspectiveCamera(20, 3, .12, 600) };
  }
  const dp = renderer.getPixelRatio(), w = Math.max(4, Math.round(R.w * dp)), h = Math.max(4, Math.round(R.h * dp)), c = mir.c, tg = renderer.getRenderTarget(); if (mir.rt.width !== w || mir.rt.height !== h) { mir.rt.setSize(w, h); mirN = 0; }
  if (qual > 0 || !(mirN++ & 1)) { /* slabija računala osvježe ga svaku drugu sliku */ const au = renderer.shadowMap.autoUpdate; c.aspect = w / h; c.fov = fov; c.position.copy(eye); c.lookAt(at); c.updateProjectionMatrix(); c.updateMatrixWorld(); renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(mir.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(tg); renderer.shadowMap.autoUpdate = au; }
  mir.m.uniforms.s.value.set(R.w, R.h); mir.m.uniforms.r.value = R.r; mir.m.uniforms.a.value = a; renderer.getSize(mirV); const ac = renderer.autoClear; renderer.autoClear = false; renderer.setViewport(R.x, mirV.y - R.y - R.h, R.w, R.h); renderer.render(mir.sc, c); renderer.setViewport(0, 0, mirV.x, mirV.y); renderer.autoClear = ac;
}
export function draw(dt) {
  if (qual > 0) composer.render(dt); else renderer.render(scene, camera);
  if (!autoQ) return; frameT = frameT * .95 + dt * .05; // sporo računalo samo dobije lakšu sliku
  if (document.hidden || dt > .4) return; if (frameT > 1 / 36) { slow += dt; if (slow > 5 && qual > 0) { setQuality(qual - 1, false); slow = -4; } } else slow = Math.max(0, slow - dt);
}
