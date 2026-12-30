// Prijatelj tik ispred nišana postane proziran: ulomci njegova tijela blizu kamere i blizu sredine ekrana se prorijede, pa se golub vidi kroz njega.
// Tko je sasvim blizu, prorijedi se cijeli, da tuđa glava ili šešir nikad ne ispune ekran.
// SEE pali i gasi main.js: radi samo dok lovac gleda iz prvog lica.
import { Vector3, Vector4 } from "three";
export const SEE = { value: 0 };
// golub iza krošnje, bora ili suncobrana: ono što ga zaklanja prorijedi se samo oko njega. xyz je smjer od oka, w udaljenost (0: ništa)
export const HOLE = { value: new Vector4(0, 0, -1, 0) }; const HV = new Vector3();
export const PEEK = " if(uHole.w>1.5&&nd<uHole.w-.4){float hf=acos(clamp(dot(-vViewPosition/nd,uHole.xyz),-1.,1.))*uHole.w; if(dth<.88*(1.-smoothstep(.9,2.1,hf))) discard;}";
export function holeAt(cam, p) { if (!p) { HOLE.value.w = 0; return; } HV.set(p.x, p.y, p.z).applyMatrix4(cam.matrixWorldInverse); const l = Math.max(.01, HV.length()); HOLE.value.set(HV.x / l, HV.y / l, HV.z / l, l); }
// isječak: ništa ne stoji između kamere i glavnog lika. Trava, ptice, tuđa tijela i šeširi ispred njega nestanu, a ono uz sam objektiv nestane svugdje.
// LENS je razmak u metrima koji ostaje netaknut ispred lika (0: ne radi)
export const LENS = { value: 0 }, LENSR = { value: 1 };
// na podiju nema trave: MOW je crta od (x, y) do (z, w), a MOWR koliko se oko nje pokosi
export const MOW = { value: new Vector4(0, 0, 0, 0) }, MOWR = { value: 0 };
export const mown = mat => { const ob = mat.onBeforeCompile; mat.onBeforeCompile = s => { ob?.(s); s.uniforms.uMow = MOW; s.uniforms.uMowR = MOWR; s.vertexShader = "uniform vec4 uMow; uniform float uMowR;\n" + s.vertexShader.replace("#include <project_vertex>", "#ifdef USE_INSTANCING\n if(uMowR>0.){ vec2 q=instanceMatrix[3].xz-uMow.xy, b=uMow.zw-uMow.xy; float h=clamp(dot(q,b)/max(dot(b,b),.0001),0.,1.); if(length(q-b*h)<uMowR) transformed*=0.; }\n#endif\n#include <project_vertex>"); }; return mat; };
// teren na kojem se igra: sve što ga zaklanja gledano s TV kamere nestane. PIT je sredina terena u prostoru kamere i polumjer (0: ne radi)
export const PIT = { value: new Vector4(0, 0, 0, 0) }, PITN = { value: new Vector3(0, 1, 0) };
export function pitAt(cam, x, y, z, r) { if (!r) { PIT.value.w = 0; return; } HV.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); PIT.value.set(HV.x, HV.y, HV.z, r); PITN.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); }
export const PIT_F = `
  if (uPit.w > .1) { vec3 pd = normalize(-vViewPosition); float pt = dot(uPit.xyz, uPitN) / min(dot(pd, uPitN), -.0001); if (pt > length(vViewPosition) + .28 && distance(pd * pt, uPit.xyz) < uPit.w) discard; }`;
export const PIT_L = `
  if (uPit.w < -.1) { vec3 pd = normalize(-vViewPosition); float pt = dot(uPit.xyz, uPitN) / min(dot(pd, uPitN), -.0001), pr = distance(pd * pt, uPit.xyz) / -uPit.w; if (pt > length(vViewPosition) + .28 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > smoothstep(.72, 1., pr)) discard; }`;
export const TRUNK_F = "\n { float tn=length(vViewPosition); if(tn<1.9&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>smoothstep(.45,1.9,tn)*.92) discard; }";
export const trunk = mat => { const ob = mat.onBeforeCompile, ck = mat.customProgramCacheKey(); mat.onBeforeCompile = function (s, r) { ob.call(this, s, r); s.fragmentShader = s.fragmentShader.replace("#include <alphatest_fragment>", "#include <alphatest_fragment>" + TRUNK_F + PIT_L); }; mat.customProgramCacheKey = () => "trunk" + ck; return mat; };
export const pitU = s => { s.uniforms.uPit = PIT; s.uniforms.uPitN = PITN; };
export const LENS_U = "uniform vec4 uHole; uniform float uLens, uLensR; uniform vec4 uPit; uniform vec3 uPitN;\n", LENS_F = `
  if (uLens > .01 && uHole.w > 1.) { float ld = length(vViewPosition), la = acos(clamp(dot(-vViewPosition / ld, uHole.xyz), -1., 1.)) * uHole.w, lq = clamp(uHole.w - uLens, .3, 1.8), lk = max((1. - smoothstep(1.5 * uLensR, 2.7 * uLensR, la)) * (1. - smoothstep(uHole.w - uLens - .4, uHole.w - uLens, ld)), 1. - smoothstep(lq * .65, lq, ld)); if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < lk * 1.01) discard; }`;
export const lens = mat => { const ob = mat.onBeforeCompile, ck = mat.customProgramCacheKey(); mat.onBeforeCompile = function (s, r) { ob.call(this, s, r); s.uniforms.uHole = HOLE; s.uniforms.uLens = LENS; s.uniforms.uLensR = LENSR; pitU(s); s.fragmentShader = LENS_U + s.fragmentShader.replace("#include <alphatest_fragment>", "#include <alphatest_fragment>" + LENS_F + PIT_F); }; mat.customProgramCacheKey = () => "lens" + ck; return mat; };
const CUT = `#include <alphatest_fragment>
  if (uSee > .01) { float nd = length(vViewPosition), sa = length(vViewPosition.xy) / max(nd, .001), kp = uSee * max(.84 * (1. - smoothstep(.2, .46, sa)) * (1. - smoothstep(4.4, 6., nd)), 1.01 * (1. - smoothstep(1.15, 2.9, nd))); if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < kp) discard; }` + LENS_F;
const one = m => {
  if (!m || !m.isMeshStandardMaterial || m.userData.see) return; m.userData.see = 1; const ob = m.onBeforeCompile, ck = m.customProgramCacheKey();
  m.onBeforeCompile = function (s, r) { ob.call(this, s, r); s.uniforms.uSee = SEE; s.uniforms.uHole = HOLE; s.uniforms.uLens = LENS; s.uniforms.uLensR = LENSR; s.fragmentShader = "uniform float uSee;\n" + LENS_U + s.fragmentShader.replace("#include <alphatest_fragment>", CUT); }; m.customProgramCacheKey = () => "see" + ck; m.needsUpdate = true;
};
export function seeThru(root, skip) { root.traverse(o => { if (!o.material) return; for (let q = o; q; q = q.parent) if (q === skip) return; [].concat(o.material).forEach(one); }); return root; }
