// Prijatelj tik ispred nišana postane proziran: ulomci njegova tijela blizu kamere i blizu sredine ekrana se prorijede, pa se golub vidi kroz njega.
// SEE pali i gasi main.js: radi samo dok lovac gleda iz prvog lica.
export const SEE = { value: 0 };
const CUT = `#include <alphatest_fragment>
  if (uSee > .01) { float nd = length(vViewPosition), sa = length(vViewPosition.xy) / max(nd, .001), kp = uSee * .84 * (1. - smoothstep(.2, .46, sa)) * (1. - smoothstep(4.4, 6., nd)) * step(.95, nd); if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < kp) discard; }`;
const one = m => {
  if (!m || !m.isMeshStandardMaterial || m.userData.see) return; m.userData.see = 1; const ob = m.onBeforeCompile, ck = m.customProgramCacheKey();
  m.onBeforeCompile = function (s, r) { ob.call(this, s, r); s.uniforms.uSee = SEE; s.fragmentShader = "uniform float uSee;\n" + s.fragmentShader.replace("#include <alphatest_fragment>", CUT); }; m.customProgramCacheKey = () => "see" + ck; m.needsUpdate = true;
};
export function seeThru(root, skip) { root.traverse(o => { if (!o.material) return; for (let q = o; q; q = q.parent) if (q === skip) return; [].concat(o.material).forEach(one); }); return root; }
