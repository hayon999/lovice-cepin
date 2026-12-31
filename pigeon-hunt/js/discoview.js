// Slika „Disco” runde: svijetleći podij pod jatom, zrcalna kugla na tri balona i snopovi svjetla. Sve ide iz istog sata kao i ples, pa je i u isječku u taktu.
import * as THREE from "three";
import { DISKO as D, clamp, lerp } from "./config.js";
import { ST, cellAt, onS } from "./dance.js";
import { play } from "./audio.js";
import { floorAt, hitBox, wetAt } from "./sim.js";

const N = 9, C = (N - 1) / 2, PAL = ["#12352b", "#1d4a3c", "#57c785", "#a9e5c3", "#f6efdc", "#2f8f83", "#8fd3c8"].map(c => new THREE.Color(c));
let sc = null, G = null; export const initDisco = s => { sc = s; };
const U = { t: { value: 0 }, g: { value: 1 } }, O = {}, c0 = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), HID = { x: 0, z: 0 };
// boja pločice na otkucaju b: šahovnica, pa pruge, pa prstenovi, pa sve odjednom
const hash = (i, j, b) => (Math.imul(i * 73 + j * 151 + b * 283 + 11, 2654435761) >>> 0) / 4294967296;
function tone(i, j, b) {
  const r = Math.round(Math.hypot(i - C, j - C)); if (b < 0) return 1; if (b < 8) return (i + j + b) % 2 ? b >> 1 & 1 ? 5 : 2 : 0; if (b < 14) return [2, 1, 4, 0][(i + j + b) % 4]; if (b < 20) return [6, 0, 2][(r - b + 300) % 3]; return [2, 0, 4, 5, 1, 6][hash(i, j, b) * 6 | 0];
}
function build() {
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: "#fff", roughness: .34, metalness: .05 });
  mat.onBeforeCompile = h => { h.uniforms.uT = U.t; h.uniforms.uG = U.g; h.vertexShader = "varying vec3 vD;\n" + h.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vD=(instanceMatrix*vec4(transformed,1.)).xyz;");
    h.fragmentShader = "uniform float uT,uG; varying vec3 vD;\n" + h.fragmentShader.replace("#include <emissivemap_fragment>", "\n float dr=length(vD.xz), da=atan(vD.z,vD.x)+uT*.45; vec2 dq=vec2(da*3.8197,dr*.72+.3), dc=(fract(dq)-.5)*vec2(max(dr,.6)*.262,1.39); float ds=smoothstep(.19,.1,length(dc))*step(.8,dr); totalEmissiveRadiance+=vColor.rgb*uG+vec3(.95,.93,.82)*ds*.42;"); };
  const T = g.T = new THREE.InstancedMesh(new THREE.BoxGeometry(D.sp - .07, .12, D.sp - .07).translate(0, -.06, 0), mat, N * N); T.receiveShadow = true; T.frustumCulled = false; for (let i = 0; i < N * N; i++) T.setColorAt(i, PAL[0]); g.add(T); g.ok = new Uint8Array(N * N);
  // kugla visi s tri balona
  const K = g.K = new THREE.Group(), ball = g.ball = new THREE.Mesh(new THREE.SphereGeometry(.72, 20, 13), new THREE.MeshStandardMaterial({ color: "#e9f1ee", metalness: .95, roughness: .16, flatShading: true, emissive: "#8fb5aa", emissiveIntensity: .22 })); ball.castShadow = true; ball.material.onBeforeCompile = h => { h.uniforms.uT = U.t; h.vertexShader = "varying vec3 vB;\n" + h.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vB=normalize(position);"); h.fragmentShader = "uniform float uT; varying vec3 vB;\n" + h.fragmentShader.replace("#include <emissivemap_fragment>", "\n float mr=floor(acos(clamp(vB.y,-1.,1.))*4.456), mn=max(4.,floor(sin((mr+.5)*.2244)*28.)), ma=(atan(vB.z,vB.x)*.15915+.5)*mn, mh=fract(sin(mr*91.7+floor(ma)*37.3)*4375.5); vec2 mg=abs(vec2(fract(ma),fract(acos(clamp(vB.y,-1.,1.))*4.456))-.5); float ml=step(max(mg.x,mg.y),.44); totalEmissiveRadiance=mix(vec3(.05,.09,.08),mix(vec3(.34,.5,.45),vec3(2.6,2.5,2.2),pow(.5+.5*sin(uT*(2.+mh*3.)+mh*6.283),7.)),ml);"); }; K.add(ball); const p = [];
  for (const [i, col] of ["#57c785", "#f6efdc", "#2f8f83"].entries()) { const a = i * 2.094 + .4, x = Math.cos(a) * .85, z = Math.sin(a) * .85, y = 2.5 + (i % 2) * .5, b = new THREE.Mesh(new THREE.SphereGeometry(.62, 22, 16).scale(1, 1.18, 1), new THREE.MeshStandardMaterial({ color: col, roughness: .28 })); b.position.set(x, y, z); b.castShadow = true; K.add(b); p.push(0, .68, 0, x, y - .72, z); }
  K.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: "#e8e2d0" })));
  // snopovi svjetla iz kugle prema podiju
  g.L = []; const cone = new THREE.CylinderGeometry(.05, .95, 6.6, 18, 1, true).translate(0, -3.3, 0); for (let i = 0; i < 7; i++) { const M = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(PAL[[2, 4, 6, 3, 5, 4, 2][i]]) }, a: { value: .2 } }, vertexShader: "varying vec2 u; varying float f; void main(){ u=uv; vec4 m=modelViewMatrix*vec4(position,1.); f=smoothstep(2.5,9.,-m.z)*pow(abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz))),1.6); gl_Position=projectionMatrix*m; }", fragmentShader: "varying vec2 u; varying float f; uniform vec3 c; uniform float a; void main(){ gl_FragColor=vec4(c,a*f*pow(u.y,1.3)); }" }), l = new THREE.Mesh(cone, M); l.rotation.order = "YXZ"; l.frustumCulled = false; K.add(l); g.L.push(l); }
  g.add(K); g.visible = false; sc.add(g); return g;
}
// koje pločice stanu: ne u zidu, ne preko ruba i ne u vodi
function fit(k) { const e = { ...k, n: N, m: N }; for (let j = 0; j < N * N; j++) { cellAt(e, j, 0, O); G.ok[j] = Math.abs(floorAt(O.x, O.z, k.y + 1.2) - k.y + D.fl) > .2 || wetAt(O.x, O.z) || hitBox(O.x, k.y + .06, O.z, 1.2) ? 0 : 1; } }
export const prepDisco = () => { if (!G && sc) { G = build(); G.visible = false; } return G ? [G] : []; };
export function discoDraw(S, cam) {
  const k = S.dk, t = S.t, on = !!k && !S.scene && !S.end && t < k.u + 1.1 && t >= k.ts - .1; if (!on) { if (G) G.visible = false; return; } if (!G) { if (!sc) return; G = build(); }
  { const K = k.t0 + "|" + k.x + "|" + k.z; if (G.k !== K) { G.k = K; fit(k); G.position.set(k.x, k.y, k.z); G.rotation.y = k.a; } } G.visible = true; const b = (t - k.t0) / D.bt, n = Math.floor(b), u = b - n, end = Math.max(0, t - k.u); const cp = k.cp && ST.some((s, i) => s[3] && s[0] === n && onS(k, i)); if (cp && G.cp !== n && u < .5) play("lepet", { x: k.x, y: k.y + 1, z: k.z }); G.cp = cp ? n : -1; U.t.value = t; U.g.value = cp ? .85 * Math.exp(-u * 1.8) + .1 : (b < 0 ? .22 : .3 + .42 * Math.exp(-u * 2.6)) * (end ? Math.max(0, 1 - end * 2) : 1);
  for (let j = 0; j < N * N; j++) { const i = j % N, r = j / N | 0, d = Math.hypot(i - C, r - C), a = G.ok[j] ? clamp((t - k.ts - .1 - d * .13) / .35, 0, 1) * (end ? 1 - clamp((end - d * .05) / .4, 0, 1) : 1) : 0, z = a * (1.7 - .7 * a) + (a >= 1 && b >= 0 ? .0 : 0); G.T.setMatrixAt(j, m.compose(v.set((i - C) * D.sp, 0, -(r - C) * D.sp), q, s.set(z || 1e-4, a || 1e-4, z || 1e-4))); c0.copy(PAL[cp ? 4 : tone(i, r, n)]); G.T.setColorAt(j, c0); }
  G.T.instanceMatrix.needsUpdate = G.T.instanceColor.needsUpdate = true;
  const f = clamp((t - k.ts) / 1.5, 0, 1), y = 4.7 + (1 - f) ** 3 * 15 + end * end * 9 + Math.sin(t * 1.3) * .08; G.K.position.y = y; G.ball.rotation.y = t * .9; G.K.rotation.z = Math.sin(t * .9) * .03;
  G.L.forEach((l, i) => { const w = i / 7 * 6.2832 + t * (i % 2 ? .32 : -.24); l.visible = b > -1 && !end; l.rotation.set(.42 + .2 * Math.sin(t * .7 + i * 1.7), w, 0); l.material.uniforms.a.value = clamp(b + 1, 0, 1) * (.1 + .16 * Math.exp(-u * 3) * ((n + i) % 2 ? 1 : .25)); });
}
