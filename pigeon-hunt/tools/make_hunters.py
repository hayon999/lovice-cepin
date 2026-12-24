"""Izrada likova za Pigeon Hunt. Treba samo numpy i podatke MakeHumana (CC0).

  git clone https://github.com/makehumancommunity/makehuman
  python tools/make_hunters.py <makehuman/makehuman/data> models/

Tijelo dolazi iz MakeHumana, a odjeća, kosa i oprema nastaju ovdje.
Kosti u mirovanju nemaju rotaciju, pa ih igra lako pokreće. Lik gleda prema +Z.
"""
import sys, json, struct, os
import numpy as np
D, OUT = sys.argv[1], sys.argv[2]
V0, F, g = [], {}, None
for l in open(f"{D}/3dobjs/base.obj"):
    if l[:2] == "v ": V0.append([float(x) for x in l.split()[1:4]])
    elif l[0] == "g": g = l.split()[1]
    elif l[:2] == "f ": F.setdefault(g, []).append([int(t.split("/")[0]) - 1 for t in l.split()[1:]])
V0 = np.array(V0); N = len(V0)
def quads(k): return np.array([f if len(f) == 4 else f + [f[2]] for f in F[k]])
BODY, TIGHTS, SKIRT = quads("body"), quads("helper-tights"), quads("helper-skirt")
EYES = [quads("helper-l-eye"), quads("helper-r-eye")]
SK = json.load(open(f"{D}/rigs/default.mhskel")); WJ = json.load(open(f"{D}/rigs/default_weights.mhw"))["weights"]

BONES = ["hips", "spine", "chest", "neck", "head", "clav.L", "uparm.L", "loarm.L", "hand.L", "upleg.L", "loleg.L", "foot.L", "clav.R", "uparm.R", "loarm.R", "hand.R", "upleg.R", "loleg.R", "foot.R"]
PAR = {"hips": None, "spine": "hips", "chest": "spine", "neck": "chest", "head": "neck"}
for s in "LR": PAR |= {f"clav.{s}": "chest", f"uparm.{s}": f"clav.{s}", f"loarm.{s}": f"uparm.{s}", f"hand.{s}": f"loarm.{s}", f"upleg.{s}": "hips", f"loleg.{s}": f"upleg.{s}", f"foot.{s}": f"loleg.{s}"}
HEADJ = {"hips": "root", "spine": "spine04", "chest": "spine02", "neck": "neck01", "head": "head"}
for s in "LR": HEADJ |= {f"clav.{s}": f"clavicle.{s}", f"uparm.{s}": f"upperarm01.{s}", f"loarm.{s}": f"lowerarm01.{s}", f"hand.{s}": f"wrist.{s}", f"upleg.{s}": f"upperleg01.{s}", f"loleg.{s}": f"lowerleg01.{s}", f"foot.{s}": f"foot.{s}"}
def merged(b):
    s = b[-1] if b[-2:] in (".L", ".R") else ""
    for k, v in (("clavicle", "clav."), ("shoulder", "clav."), ("upperarm", "uparm."), ("lowerarm", "loarm."), ("wrist", "hand."), ("metacarpal", "hand."), ("finger", "hand."), ("upperleg", "upleg."), ("lowerleg", "loleg."), ("foot", "foot."), ("toe", "foot.")):
        if b.startswith(k): return v + s
    if b in ("root",) or b.startswith("pelvis"): return "hips"
    if b in ("spine05", "spine04"): return "spine"
    if b.startswith(("spine", "breast")): return "chest"
    return "neck" if b.startswith("neck") else "head"
W = np.zeros((N, len(BONES)))
for b, l in WJ.items():
    a = np.array(l)
    if len(a): W[a[:, 0].astype(int), BONES.index(merged(b))] += a[:, 1]
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)

def target(p, k=1.0):
    d = np.zeros((N, 3))
    for l in open(f"{D}/targets/{p}.target"):
        if l[0] != "#" and l.strip(): a = l.split(); d[int(a[0])] = [float(x) for x in a[1:4]]
    return d * k
def smooth_n(P, q):
    n = np.cross(P[q[:, 2]] - P[q[:, 0]], P[q[:, 3]] - P[q[:, 1]]); o = np.zeros_like(P)
    for i in range(4): np.add.at(o, q[:, i], n)
    return o / np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
def compact(P, q, Wt):
    u, inv = np.unique(q, return_inverse=True); return P[u], inv.reshape(q.shape), Wt[u]
def edges(q): e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]]); return e[e[:, 0] != e[:, 1]]
def relax(P, q, n, keep=True):
    e = edges(q); key, c = np.unique(np.sort(e, 1), axis=0, return_counts=True); bd = np.zeros(len(P), bool)
    if keep: bd[key[c == 1].ravel()] = True
    for _ in range(n):
        s = np.zeros_like(P); k = np.zeros(len(P)); np.add.at(s, e[:, 0], P[e[:, 1]]); np.add.at(s, e[:, 1], P[e[:, 0]]); np.add.at(k, e[:, 0], 1); np.add.at(k, e[:, 1], 1)
        m = s / np.maximum(k, 1)[:, None]; P = np.where(bd[:, None], P, P * .4 + m * .6)
    return P
def smooth_rim(P, q, n=14): # izravna nazubljene rubove
    e = edges(q); key, inv, c = np.unique(np.sort(e, 1), axis=0, return_inverse=True, return_counts=True); b = key[c == 1]; u = np.unique(b)
    for _ in range(n): s = np.zeros_like(P); k = np.zeros(len(P)); np.add.at(s, b[:, 0], P[b[:, 1]]); np.add.at(s, b[:, 1], P[b[:, 0]]); np.add.at(k, b.ravel(), 1); P = P.copy(); P[u] = P[u] * .5 + s[u] / k[u][:, None] * .5
    return P
def subdiv(P, q, Wt):
    e = np.sort(np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(4, -1)
    n, m = len(P), len(u); c = n + m + np.arange(len(q)); P2 = np.concatenate([P, P[u].mean(1), P[q].mean(1)]); W2 = np.concatenate([Wt, Wt[u].mean(1), Wt[q].mean(1)])
    q2 = np.concatenate([np.stack([q[:, i], n + inv[i], c, n + inv[(i + 3) % 4]], 1) for i in range(4)]); return P2, q2, W2
def folds(P, amp):
    x, y, z = P.T; return amp * (np.sin(y * 62 + np.sin(x * 23 + z * 17) * 2.2) * .5 + np.sin(y * 31 + x * 40 + z * 26) * .5)

class Char:
    def __init__(s, spec):
        s.parts = {}; v = V0.copy()
        for p, k in spec: v += target(p, k)
        v /= 10; v[:, 1] -= v[np.unique(BODY), 1].min(); s.v = v
        jt = lambda b, e="head": v[SK["joints"][f"{b}____{e}"]].mean(0)
        s.J = {b: jt(HEADJ[b]) for b in BONES}; s.curl(jt); s.h = v[np.unique(BODY), 1].max()
        s.nb, s.nt = smooth_n(v, BODY), smooth_n(v, np.concatenate([TIGHTS, SKIRT]))
    def curl(s, jt): # prsti u hvat, jer lik stalno drži oružje
        for sd in "LR":
            for f in range(1, 6):
                seg = [f"finger{f}-{i}.{sd}" for i in (1, 2, 3)]; J = [jt(b) for b in seg]; palm = jt(f"wrist.{sd}")
                ax = np.cross(J[1] - J[0], np.array([0, -1, 0.0])); up = np.cross(jt(f"finger2-1.{sd}") - palm, jt(f"finger5-1.{sd}") - palm); up /= np.linalg.norm(up); up *= (1 if up[1] < 0 or abs(up[1]) < .2 and up[0] * (1 if sd == "L" else -1) < 0 else -1)
                ax = np.cross(J[1] - J[0], up); ax /= np.linalg.norm(ax); ang = [.75, 1.25, .8] if f > 1 else [.35, .5, .45]
                for i in (2, 1, 0): # od vrha prema dlanu
                    w = np.zeros(N)
                    for b in seg[i:]:
                        a = np.array(WJ.get(b, [])); 
                        if len(a): w[a[:, 0].astype(int)] += a[:, 1]
                    c, sn = np.cos(ang[i]), np.sin(ang[i]); p = s.v - J[i]; r = p * c + np.cross(ax, p) * sn + ax * (p @ ax)[:, None] * (1 - c); s.v += (r - p) * np.clip(w, 0, 1)[:, None]
    def add(s, mat, P, q, col, Wt, nrm=None):
        n = smooth_n(P, q) if nrm is None else nrm; col = np.broadcast_to(np.asarray(col, float), P.shape); s.parts.setdefault(mat, []).append((P, n, col, q, Wt))
    def cloth(s, src, sel, off, col, relaxn=3, sub=1, amp=.0018, rim=.012, mat="cloth"):
        c = s.v[src].mean(1); w = W[src].mean(1); q = src[sel(c, w)]; P, q, Wt = compact(s.v, q, W); P = relax(smooth_rim(P, q), q, relaxn)
        for _ in range(sub): P, q, Wt = subdiv(P, q, Wt); P = relax(P, q, 1)
        n = smooth_n(P, q); o = off(P, Wt) if callable(off) else off; P = P + n * (np.asarray(o) + folds(P, amp))[..., None] if np.ndim(o) else P + n * (o + folds(P, amp))[:, None]
        C = np.array([col(p, x) for p, x in zip(P, Wt)]) if callable(col) else np.tile(np.asarray(col, float), (len(P), 1))
        s.add(mat, P, q, C, Wt); e = edges(q); key, inv, cnt = np.unique(np.sort(e, 1), axis=0, return_inverse=True, return_counts=True); b = e[cnt[inv.ravel()] == 1]
        if len(b) and rim: # debljina ruba
            u, iv = np.unique(b, return_inverse=True); iv = iv.reshape(b.shape); m = len(u); A, B = P[u], P[u] - n[u] * rim * 2.2; s.add(mat, np.concatenate([A, B]), np.stack([iv[:, 1], iv[:, 0], iv[:, 0] + m, iv[:, 1] + m], 1), np.concatenate([C[u], C[u]]) * .72, np.concatenate([Wt[u], Wt[u]]))
        return P
    def bone(s, b, n): w = np.zeros((n, len(BONES))); w[:, BONES.index(b)] = 1; return w
    def grid(s, mat, fn, nu, nv, col, b, closed=True, flip=False): # površina fn(u,v)
        P = np.array([fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]); q = np.array([[j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i] for j in range(nv) for i in range(nu)])
        if flip: q = q[:, ::-1]
        n = smooth_n(P, q)
        if closed:
            for j in range(nv + 1): a, z = j * (nu + 1), j * (nu + 1) + nu; m = n[a] + n[z]; n[a] = n[z] = m / max(np.linalg.norm(m), 1e-9)
        C = np.array([col(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]) if callable(col) else col
        s.add(mat, P, q, C, s.bone(b, len(P)) if isinstance(b, str) else np.array([b(p) for p in P]), n)
    def ell(s, mat, c, r, col, b, nu=20, nv=12, R=None):
        c, r = np.array(c, float), np.array(r, float) * np.ones(3)
        def f(u, v): a, t = u * 2 * np.pi, (v - .5) * np.pi; p = r * np.array([np.cos(t) * np.sin(a), np.sin(t), np.cos(t) * np.cos(a)]); return c + (R @ p if R is not None else p)
        s.grid(mat, f, nu, nv, col, b)
    def tube(s, mat, pts, rad, col, b, nu=8, sq=1): # cijev po točkama, rad je broj ili popis
        pts = np.array(pts, float); n = len(pts); rad = np.broadcast_to(rad, n); T = np.gradient(pts, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); X = np.cross(T, [0, 0, 1.0]); X[np.linalg.norm(X, axis=1) < .1] = [1, 0, 0]; X /= np.linalg.norm(X, axis=1, keepdims=True); Y = np.cross(X, T)
        s.grid(mat, lambda u, v: pts[round(v * (n - 1))] + rad[round(v * (n - 1))] * (X[round(v * (n - 1))] * np.cos(u * 6.2832) + Y[round(v * (n - 1))] * np.sin(u * 6.2832) * sq), nu, n - 1, col, b)
    def box(s, mat, c, h, col, b, bev=.012, R=None): # zaobljena kutija
        c, h = np.array(c, float), np.array(h, float)
        def f(u, v): a, t = u * 6.2832, (v - .5) * np.pi; d = np.array([np.cos(t) * np.sin(a), np.sin(t), np.cos(t) * np.cos(a)]); d /= np.abs(d).max(); p = np.clip(d * h, -h, h); k = np.maximum(np.abs(p) - (h - bev), 0) * np.sign(p); L = np.linalg.norm(k); p = np.clip(p, -(h - bev), h - bev) + (k / L * bev if L > 1e-9 else 0); return c + (R @ p if R is not None else p)
        s.grid(mat, f, 24, 12, col, b)
    def face(s, x, y, eps=0.0): # točka na licu
        u = np.unique(BODY); u = u[W[u, 4] > .5]; p = s.v[u]; p = p[p[:, 2] > s.J["head"][2]]; d = np.hypot(p[:, 0] - x, p[:, 1] - y); i = np.argsort(d)[:6]; k = 1 / (d[i] + 1e-4); return np.array([x, y, (p[i, 2] * k).sum() / k.sum() + eps])
    def person(s, skin, lip, iris, hide, stubble=None, hair=None):
        c = s.v[BODY].mean(1); w = W[BODY].mean(1); q = BODY[~hide(c, w)]; P, q, Wt = compact(s.v, q, W); n = s.nb[np.unique(BODY[~hide(c, w)])]; C = np.tile(np.array(skin, float), (len(P), 1)); hy = s.J["head"][1]
        e = [s.v[np.unique(k)].mean(0) for k in EYES]; s.eye = e; s.mouth = my = s.v[np.unique(quads("helper-upper-teeth"))].mean(0); x, y, z = P.T; fr = z > e[0][2] - .015
        m = np.exp(-((x / .024) ** 4 + ((y - my[1] + .004) / .0085) ** 4)) * fr * (z > my[2] - .004); C = C * (1 - m[:, None] * .75) + np.array(lip) * m[:, None] * .75
        for sx in (-1, 1): k = np.exp(-(((x - sx * .042) / .02) ** 2 + ((y - my[1] - .04) / .018) ** 2)) * fr * .22; C = C * (1 - k[:, None]) + np.array([.62, .22, .17]) * k[:, None]
        k = np.exp(-((x / .013) ** 2 + ((y - my[1] - .034) / .013) ** 2)) * fr * .2; C = C * (1 - k[:, None]) + np.array([.62, .22, .17]) * k[:, None]
        for q0 in e: k = np.exp(-(((x - q0[0]) / .017) ** 2 + ((y - q0[1]) / .011) ** 2)) * fr * .3; C *= 1 - k[:, None] * [.6, .75, .75]
        if stubble is not None: k = np.clip((my[1] + .018 - y) / .02, 0, 1) * np.clip((y - my[1] + .075) / .03, 0, 1) * (z > s.J["head"][2] - .01) * (1 - m) * .4; C = C * (1 - k[:, None]) + np.array(stubble) * k[:, None]
        if hair is not None: k = hair(P, e) * .92; C = C * (1 - k[:, None]) + s.hc * k[:, None]
        s.add("skin", P, q, C, Wt, n)
        for k, q in enumerate(EYES):
            P, q, Wt = compact(s.v, q, W); ctr = P.mean(0); d = P - ctr; d /= np.linalg.norm(d, axis=1, keepdims=True); R0 = np.linalg.norm(P - ctr, axis=1).max(); ctr2 = ctr.copy()
            def col(u, v, R0=R0): t = np.arccos(np.clip(np.cos((v - .5) * np.pi) * np.cos(u * 6.2832), -1, 1)); return (.01, .01, .012) if t < .2 else np.array(iris) if t < .46 else np.array(iris) * .4 if t < .52 else (.86, .84, .81)
            s.ell("eye", ctr2, R0 * .985, col, "head", 32, 20)
    def brows(s, col, th=.0042, lift=.0, tilt=0.0):
        for k, e in enumerate(s.eye):
            sx = np.sign(e[0]); pts = [s.face(e[0] + sx * (-.019 + .042 * t), e[1] + .0175 + lift + .007 * np.sin(t * 2.6) + tilt * (t - .5), .0012) for t in np.linspace(0, 1, 9)]; s.tube("hair", pts, th * np.array([.5, .9, 1, 1, .95, .85, .7, .5, .2]), col, "head", 8, .55)
    def boots(s, col, sole, top):
        for sd in "LR":
            sel = lambda c, w, sd=sd: (c[:, 1] < top) & (np.sign(c[:, 0]) == (1 if sd == "L" else -1)); s.cloth(TIGHTS, sel, .009, col, 3, 1, .001, .008, "leather")
            u = np.unique(BODY); p = s.v[u]; p = p[(np.sign(p[:, 0]) == (1 if sd == "L" else -1)) & (p[:, 1] < .06)]; a, b = p.min(0), p.max(0); c = (a + b) / 2; hx, hz = (b - a)[[0, 2]] / 2 + .009
            def f(u, v): t = u * 6.2832; y = [-.004, -.004, .026, .03, .03][round(v * 4)]; k = [0, 1, 1.03, 1, 0][round(v * 4)]; cs, sn = np.cos(t), np.sin(t); r = lambda q: np.sign(q) * abs(q) ** .62; return np.array([c[0] + hx * r(sn) * k * (.86 + .14 * cs), y, c[2] + hz * r(cs) * k])
            s.grid("leather", f, 28, 4, sole, f"foot.{sd}")
        s.v[:, 1] += 0
    def write(s, name):
        s.v = s.v; bins, views, acc, prims, mats = [], [], [], [], []; off = 0
        MD = {"skin": (.52, 0), "cloth": (.92, 0), "leather": (.55, 0), "hard": (.45, 0), "metal": (.32, .85), "eye": (.12, 0), "hair": (.7, 0), "glass": (.05, .2)}
        def put(a, ct, ty, tgt=None, mm=False, st=0):
            nonlocal off; b = a.tobytes(); b += b"\0" * (-len(b) % 4); views.append({"buffer": 0, "byteOffset": off, "byteLength": len(b), **({"target": tgt} if tgt else {}), **({"byteStride": st} if st else {})}); off += len(b); bins.append(b); acc.append({"bufferView": len(views) - 1, "componentType": ct, "count": len(a), "type": ty, **({"min": a.min(0).tolist(), "max": a.max(0).tolist()} if mm else {}), **({"normalized": True} if ct in (5120, 5121, 5123) and ty in ("VEC4", "VEC3") and mm is None else {})}); return len(acc) - 1
        tris = 0
        for m, L in s.parts.items():
            P = np.concatenate([p[0] for p in L]); Nn = np.concatenate([p[1] for p in L]); C = np.concatenate([p[2] for p in L]); Wt = np.concatenate([p[4] for p in L]); o = np.cumsum([0] + [len(p[0]) for p in L]); q = np.concatenate([p[3] + o[i] for i, p in enumerate(L)]); t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; ar = np.linalg.norm(np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]), axis=1); t = t[ar > 1e-10]; tris += len(t)
            ji = np.argsort(-Wt, 1)[:, :4]; jw = np.take_along_axis(Wt, ji, 1); jw = np.round(jw / np.maximum(jw.sum(1, keepdims=True), 1e-9) * 255); jw[:, 0] += 255 - jw.sum(1); ji = np.where(jw > 0, ji, 0)
            uv = np.stack([(np.where(np.abs(Nn[:, 0]) > np.abs(Nn[:, 2]), P[:, 2], P[:, 0])) * 2, P[:, 1] * 2], 1); C4 = np.concatenate([np.clip(C, 0, 1), np.ones((len(C), 1))], 1)
            at = {"POSITION": put(P.astype("<f4"), 5126, "VEC3", 34962, True), "NORMAL": put(np.concatenate([np.round(np.nan_to_num(Nn) * 127), np.zeros((len(Nn), 1))], 1).astype("i1"), 5120, "VEC3", 34962, None, 4), "TEXCOORD_0": put(uv.astype("<f4"), 5126, "VEC2", 34962), "COLOR_0": put(np.round(C4 * 255).astype("u1"), 5121, "VEC4", 34962, None), "JOINTS_0": put(ji.astype("u1"), 5121, "VEC4", 34962), "WEIGHTS_0": put(jw.astype("u1"), 5121, "VEC4", 34962, None)}
            r, me = MD[m]; mats.append({"name": m, "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "roughnessFactor": r, "metallicFactor": me}, **({"doubleSided": True} if m in ("cloth", "leather", "hair") else {})}); prims.append({"attributes": at, "indices": put(t.ravel().astype("<u2") if len(P) < 65536 else t.ravel().astype("<u4"), 5123 if len(P) < 65536 else 5125, "SCALAR", 34963), "material": len(mats) - 1})
        ib = np.tile(np.eye(4, dtype="<f4"), (len(BONES), 1, 1))
        for i, b in enumerate(BONES): ib[i, 3, :3] = -s.J[b]
        nodes = [{"name": b.replace(".", "_"), "translation": (s.J[b] - (s.J[PAR[b]] if PAR[b] else 0)).tolist(), "children": [BONES.index(c) for c in BONES if PAR[c] == b]} for b in BONES]
        for n in nodes:
            if not n["children"]: del n["children"]
        nodes.append({"name": "Tijelo", "mesh": 0, "skin": 0}); j = {"asset": {"version": "2.0", "generator": "Pigeon Hunt make_hunters.py"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": [0, len(BONES)]}], "nodes": nodes, "meshes": [{"primitives": prims}], "materials": mats, "skins": [{"joints": list(range(len(BONES))), "inverseBindMatrices": put(ib, 5126, "MAT4"), "skeleton": 0}]}
        j |= {"accessors": acc, "bufferViews": views, "buffers": [{"byteLength": off}]}; js = json.dumps(j, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4); bb = b"".join(bins)
        with open(f"{OUT}/{name}.glb", "wb") as f: f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(js) + len(bb)) + struct.pack("<I4s", len(js), b"JSON") + js + struct.pack("<I4s", len(bb), b"BIN\0") + bb)
        print(name, "visina", round(s.h, 2), "trokuta", tris, "KB", (28 + len(js) + len(bb)) // 1024)

def macro(sex, age, mus, wei, h=None, race=1):
    L = []
    for a, k in age.items():
        L.append((f"macrodetails/caucasian-{sex}-{a}", k * race))
        for w, q in wei.items(): L.append((f"macrodetails/universal-{sex}-{a}-{mus}muscle-{w}weight", k * q)); h and L.append((f"macrodetails/height/{sex}-{a}-{mus}muscle-{w}weight-{h[0]}height", k * q * h[1]))
    return L
def scale(axis, k): return [(f"head/head-scale-{axis}-{'incr' if k > 0 else 'decr'}", abs(k))]
rgb = lambda h: (np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255) ** 2.2
B = lambda w, *n: w[:, [BONES.index(x) for x in n]].sum(1)
torso = lambda w: B(w, "hips", "spine", "chest", "clav.L", "clav.R")
arms = lambda w: B(w, "uparm.L", "uparm.R", "loarm.L", "loarm.R", "clav.L", "clav.R")
fore = lambda w: B(w, "loarm.L", "loarm.R", "hand.L", "hand.R"); hands = lambda w: B(w, "hand.L", "hand.R")
headn = lambda w: B(w, "head", "neck"); legs = lambda w: B(w, "upleg.L", "upleg.R", "loleg.L", "loleg.R", "foot.L", "foot.R", "hips")
def cuff(ch, c, k=.82): # rez rukava na dijelu podlaktice
    out = np.zeros(len(c), bool)
    for s in "LR":
        a, b = ch.J[f"uparm.{s}"], ch.J[f"hand.{s}"]; d = b - a; out |= ((c - a) @ d / (d @ d) > k) & (np.sign(c[:, 0]) == np.sign(b[0])) & (np.linalg.norm(np.cross(c - a, d), axis=1) / np.linalg.norm(d) < .14)
    return out
def rotx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def roty(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def hat_axes(c): # sredina glave i poluosi na visini čela
    u = np.unique(BODY); p = c.v[u]; e = (c.eye[0] + c.eye[1]) / 2; t = p[(p[:, 1] > e[1] + .05) & (W[u, 4] > .5)]; a, b = t.min(0), t.max(0); return np.array([0, e[1] + .055, (a[2] + b[2]) / 2]), (b[0] - a[0]) / 2, (b[2] - a[2]) / 2, c.h - e[1] - .055
def crown(c, mat, prof, col, tilt=0, nu=40, wob=0): # rotacijski oblik na glavi: [(polumjer, visina)]
    o, rx, rz, _ = hat_axes(c); R = rotx(tilt); n = len(prof) - 1
    def f(u, v): r, y = prof[round(v * n)]; a = u * 6.2832; return o + R @ np.array([np.sin(a) * (rx + r), y + wob * np.cos(2 * a) * max(0, r), np.cos(a) * (rz + r)] if r > -.05 else [np.sin(a) * rx * .02, y, np.cos(a) * rz * .02])
    c.grid(mat, f, nu, n, col, "head"); return o, R, rx, rz

# ------------------------------------------------------------------ Brko
def brko():
    c = Char(macro("male", {"old": .35, "young": .65}, "average", {"max": .62, "average": .38}) + scale("horiz", .2) + [("stomach/stomach-pregnant-incr", .18), ("nose/nose-scale-horiz-incr", .7), ("nose/nose-scale-depth-incr", .35), ("chin/chin-width-incr", .4), ("expression/units/caucasian/eyebrows-left-down", .5), ("expression/units/caucasian/eyebrows-right-down", .5)])
    c.hc = rgb("#4a2f1d"); K, G, T = rgb("#4d5a38"), rgb("#7b6844"), rgb("#3a2417"); hip = c.J["hips"][1]; nk = c.J["neck"][1]
    c.person(rgb("#d9a284"), rgb("#9a5548"), rgb("#4d6b4a"), lambda p, w: ((torso(w) + arms(w) > .5) & (p[:, 1] < nk + .012) & ~cuff(c, p, .9)) | (legs(w) > .5), rgb("#6d4c3b"), lambda P, e: ((P[:, 1] > e[0][1] - .03) & (P[:, 2] < c.J["head"][2] + .035) & (P[:, 1] > nk + .06)).astype(float) * (np.abs(P[:, 0]) < .083))
    c.cloth(TIGHTS, lambda p, w: (legs(w) + torso(w) > .5) & (p[:, 1] < hip + .08) & (p[:, 1] > .2), lambda P, w: .012 + .012 * np.clip((.42 - P[:, 1]) / .1, 0, 1) * np.clip((P[:, 1] - .27) / .06, 0, 1), G, 4, 1, .003)
    c.boots(T, rgb("#1b1512"), .34)
    c.cloth(TIGHTS, lambda p, w: (torso(w) + arms(w) > .5) & (p[:, 1] < nk + .02) & (p[:, 1] > hip) & ~cuff(c, p, .8), .006, rgb("#b9a27a"), 3, 0, 0, .006)
    fr = lambda P: np.clip((P[:, 2] - .05) / .04, 0, 1)
    c.cloth(TIGHTS, lambda p, w: (torso(w) + arms(w) > .5) & (p[:, 1] < nk + .005) & (p[:, 1] > hip + .06) & ~cuff(c, p, .93) & ~((np.abs(p[:, 0]) < .055 * np.clip((p[:, 1] - hip - .1) / .3, .1, 1)) & (p[:, 2] > .02)), .022, lambda p, w: K * (.86 if fore(w[None])[0] > .55 else 1), 6, 1, .0045, .012)
    c.cloth(SKIRT, lambda p, w: (p[:, 1] > hip - .17) & (p[:, 1] < hip + .12), lambda P, w: .03 + .06 * np.clip(hip + .05 - P[:, 1], 0, 1), K, 2, 1, .004)
    # ovratnik, remen, redenik, džepovi
    ring = lambda y, r0, ex, col, mat, th, z0=0: c.grid(mat, lambda u, v: np.array([np.sin(u * 6.2832) * (r0[0] + ex * [0, 1, 1, 0][round(v * 3)]), y + th * [1, 1, -1, -1][round(v * 3)], z0 + np.cos(u * 6.2832) * (r0[1] + ex * [0, 1, 1, 0][round(v * 3)])]), 40, 3, col, "spine")
    P = np.concatenate([p[0] for p in c.parts["cloth"]]); lv = lambda y: P[np.abs(P[:, 1] - y) < .02]; b = lv(hip + .1); b = b[np.abs(b[:, 0]) < .3]; a0, a1 = b.min(0), b.max(0); ring(hip + .1, ((a1[0] - a0[0]) / 2, (a1[2] - a0[2]) / 2), .008, T, "leather", .024, (a1[2] + a0[2]) / 2); c.box("metal", (0, hip + .1, a1[2] + .012), (.032, .026, .006), rgb("#c39a4a"), "spine", .004)
    def chest(x, y, ex=0): q = P[(np.hypot(P[:, 0] - x, P[:, 1] - y) < .05) & (P[:, 2] > 0)]; return np.array([x, y, (q[:, 2].max() if len(q) else .1) + ex])
    band = [chest(-.15 + .33 * t, nk - .06 - .34 * t, .006) for t in np.linspace(0, 1, 15)]; c.tube("leather", band, .024, T * 1.4, "chest", 8, .35)
    for p in band[1:-1]: c.tube("metal", [p + [-.0, .024, .012], p + [0, -.004, .012]], .0085, rgb("#c9933f"), "chest", 10); c.tube("hard", [p + [0, -.004, .012], p + [0, -.03, .012]], .009, rgb("#7c2a20"), "chest", 10)
    for x in (-.12, .13): c.box("cloth", chest(x, hip + .2, .004), (.05, .05, .014), K * .8, "spine", .012); c.box("cloth", chest(x, hip + .243, .014), (.053, .014, .009), K * .7, "spine", .008)
    # lice i šešir
    my = c.mouth; zc = c.face(0, my[1] + .012)[2]
    for sx in (-1, 1):
        for k in range(11): h = k / 10; pts = [np.array([sx * (.003 + .062 * t), my[1] + .018 - h * .014 - .022 * t + .04 * t ** 3 * (1 - h * .3), zc + .006 + .002 * (k % 3) - 5.2 * (.062 * t) ** 2]) for t in np.linspace(0, 1, 9)]; c.tube("hair", pts, np.array([.0045, .006, .0065, .0065, .006, .0052, .004, .0028, .001]), c.hc * (.75 + .45 * (k % 4) / 3), "head", 6)
    c.brows(c.hc, .0062, .001, -.004)
    fel = rgb("#5a4a31"); o, R, rx, rz = crown(c, "cloth", [(.006, -.012), (.05, -.014), (.085, -.004), (.09, .0), (.085, .004), (.05, -.006), (.012, -.004), (.012, .03), (.008, .07), (-.004, .098), (-.03, .108), (-.045, .1), (-.06, .098)], fel, -.08, 48, .16)
    crown(c, "leather", [(.0135, .0), (.016, .0), (.016, .026), (.0125, .026)], T, -.08); f0 = o + R @ np.array([rx + .012, .02, .01])
    c.tube("hair", [f0 + np.array([.006 + .02 * t, .13 * t, -.09 * t * t - .02 * t]) for t in np.linspace(0, 1, 9)], np.array([.002, .008, .013, .016, .017, .016, .013, .008, .001]), lambda u, v: rgb("#b8432c") * (1 - v) + rgb("#d9a03a") * v, "head", 8, .25); return c

# ------------------------------------------------------------------ Zorka
def zorka():
    c = Char(macro("female", {"young": .85, "old": .15}, "max", {"average": .75, "min": .25}, ("max", .25)) + [("expression/units/caucasian/mouth-corner-puller", .45)])
    c.hc = rgb("#7a3b1e"); S, Vv, G = rgb("#a4482f"), rgb("#6b6246"), rgb("#4a4c42"); hip, nk = c.J["hips"][1], c.J["neck"][1]
    c.person(rgb("#e0ab8c"), rgb("#ad5349"), rgb("#4c6f86"), lambda p, w: ((torso(w) + arms(w) > .5) & (p[:, 1] < nk + .0) & ~cuff(c, p, .62)) | (legs(w) > .5), None, lambda P, e: np.clip((P[:, 1] - e[0][1] - .055 + (P[:, 2] < c.J["head"][2] + .03) * .11) / .008, 0, 1) * (P[:, 1] > nk + .07) * ((P[:, 2] < c.J["head"][2] + .02) | (P[:, 1] > e[0][1] + .05)))
    c.cloth(TIGHTS, lambda p, w: (legs(w) + torso(w) > .5) & (p[:, 1] < hip + .1) & (p[:, 1] > .14), lambda P, w: .013 + .008 * np.clip((.75 - P[:, 1]) / .2, 0, 1), G, 4, 1, .0038); 0
    c.boots(rgb("#6a4a2c"), rgb("#221c18"), .22)
    c.cloth(TIGHTS, lambda p, w: (torso(w) + arms(w) > .5) & (p[:, 1] < nk + .012) & (p[:, 1] > hip + .02) & ~cuff(c, p, .6), .009, S, 4, 1, .003)
    c.cloth(TIGHTS, lambda p, w: (torso(w) > .5) & (B(w, "uparm.L", "uparm.R") < .2) & (p[:, 1] < nk - .01) & (p[:, 1] > hip + .05) & ~((np.abs(p[:, 0]) < .045) & (p[:, 2] > .03)), .024, Vv, 6, 1, .003, .012)
    P = np.concatenate([p[0] for p in c.parts["cloth"]])
    def chest(x, y, ex=0): q = P[(np.hypot(P[:, 0] - x, P[:, 1] - y) < .045) & (P[:, 2] > 0)]; return np.array([x, y, (q[:, 2].max() if len(q) else .1) + ex])
    for x in (-.095, .095):
        for y in (.19, .30): c.box("cloth", chest(x, hip + y, -.002), (.042, .036, .017), Vv * .78, "spine" if y < .25 else "chest", .012); c.box("cloth", chest(x, hip + y + .033, .009), (.044, .01, .01), Vv * .6, "spine" if y < .25 else "chest", .008)
    b = P[np.abs(P[:, 1] - hip - .07) < .02]; b = b[np.abs(b[:, 0]) < .25]; a0, a1 = b.min(0), b.max(0); c.grid("leather", lambda u, v: np.array([np.sin(u * 6.2832) * ((a1[0] - a0[0]) / 2 + .008 * [0, 1, 1, 0][round(v * 3)]), hip + .07 + .02 * [1, 1, -1, -1][round(v * 3)], (a0[2] + a1[2]) / 2 + np.cos(u * 6.2832) * ((a1[2] - a0[2]) / 2 + .008 * [0, 1, 1, 0][round(v * 3)])]), 40, 3, rgb("#3a2618"), "hips")
    # smotana mreža i uže na boku
    for sx, col in ((-1, rgb("#c9b78c")), (1, rgb("#8d6f42"))):
        for r in (.05, .058, .066): c.tube("cloth", [np.array([sx * (a1[0] + .022 + .006 * np.sin(t * 9)), hip - .02 + np.cos(t) * r * 1.2, (a0[2] + a1[2]) / 2 + np.sin(t) * r]) for t in np.linspace(0, 6.2832, 25)], .0075, col, "hips", 6)
    for q in (.055,): c.box("leather", chest(0, nk - .03, -.02), (.001, .001, .001), S, "chest", .0004)
    # kapa i pletenica
    cap = rgb("#38563f"); o, R, rx, rz = crown(c, "cloth", [(.006, -.018), (.009, -.018), (.011, .015), (.007, .05), (-.012, .078), (-.035, .09), (-.06, .093)], cap, -.12)
    c.grid("cloth", lambda u, v: o + R @ np.array([(rx + .01 + .062 * v) * np.sin((u - .5) * 2.3) * (1 - .15 * v), -.012 + (.004 if v < .01 else 0) - .02 * v * v - .02 * abs(u - .5) * v * 2, (rz + .01 + .075 * v) * np.cos((u - .5) * 2.3 * (1 - .12 * v))]), 20, 6, cap * .7, "head", False); c.box("hard", o + R @ np.array([0, .03, rz + .008]), (.022, .016, .003), rgb("#e6c56a"), "head", .003)
    hb = c.J["head"][1] + .06; bz = min(p[2] for p in c.v[np.unique(BODY)][np.abs(c.v[np.unique(BODY), 1] - hb) < .02]); path = lambda t: np.array([.0 + .1 * t * t, hb - .33 * t, bz - .02 - .045 * np.sin(t * 2.4) - .02 * t])
    for k in range(15): t = k / 14; p = path(t); r = .024 * (1 - .45 * t); [c.ell("hair", p + np.array([sx * r * .55, 0, 0]), (r * .82, r * 1.25, r * .8), c.hc * (1 + .25 * (k % 2) + .1 * sx), "head" if t < .25 else "chest", 10, 8, np.array([[np.cos(.5 * sx), -np.sin(.5 * sx), 0], [np.sin(.5 * sx), np.cos(.5 * sx), 0], [0, 0, 1]])) for sx in (-1, 1)]
    p = path(1.04); c.ell("cloth", p, (.014, .01, .014), rgb("#c8452f"), "chest", 10, 6); c.ell("hair", p - np.array([0, .03, 0]), (.012, .03, .012), c.hc, "chest", 10, 8)
    c.brows(c.hc * .7, .0032, .003); return c

# ------------------------------------------------------------------ Štef
def stef():
    c = Char(macro("male", {"young": 1}, "min", {"min": .6, "average": .4}, ("max", .2)) + [("nose/nose-scale-vert-incr", .7), ("nose/nose-scale-depth-incr", .6), ("ears/l-ear-scale-incr", .6), ("ears/r-ear-scale-incr", .6), ("neck/neck-scale-vert-incr", .4)])
    c.hc = rgb("#2b2724"); O, J2, G = rgb("#d8722a"), rgb("#4b5560"), rgb("#33363c"); hip, nk = c.J["hips"][1], c.J["neck"][1]
    c.person(rgb("#dcae93"), rgb("#a76255"), rgb("#5b7b8f"), lambda p, w: ((torso(w) + arms(w) > .5) & (p[:, 1] < nk - .005) & ~cuff(c, p, .9)) | (legs(w) > .5), rgb("#8d7464"), lambda P, e: ((P[:, 1] > e[0][1] - .025) & (P[:, 1] < e[0][1] + .045) & (P[:, 2] < c.J["head"][2] + .015)).astype(float) * .8)
    c.cloth(TIGHTS, lambda p, w: (legs(w) + torso(w) > .5) & (p[:, 1] < hip + .1) & (p[:, 1] > .1), .015, G, 4, 1, .0036); 0; c.boots(rgb("#2c2d30"), rgb("#c9763a"), .17)
    c.cloth(TIGHTS, lambda p, w: (torso(w) + arms(w) > .5) & (p[:, 1] < nk + .012) & (p[:, 1] > hip - .01) & ~cuff(c, p, .93), .013, J2, 4, 1, .0038)
    refl = lambda p, w: rgb("#dfe3da") if abs(p[1] - hip - .16) < .022 or abs(p[1] - hip - .3) < .018 and True or abs(abs(p[0]) - .1) < .016 and p[1] > hip + .3 else O
    c.cloth(TIGHTS, lambda p, w: (torso(w) > .5) & (B(w, "uparm.L", "uparm.R") < .3) & (p[:, 1] < nk - .005) & (p[:, 1] > hip + .03) & ~((np.abs(p[:, 0]) < .03) & (p[:, 2] > .03)), .026, refl, 5, 2, .002, .01)
    P = np.concatenate([p[0] for p in c.parts["cloth"]]); bk = P[(np.abs(P[:, 0]) < .1) & (np.abs(P[:, 1] - nk + .18) < .1)][:, 2].min()
    # ruksak s antenom i lampicama
    c.box("hard", (0, nk - .2, bk - .07), (.14, .19, .065), rgb("#4b5043"), "chest", .025); c.box("hard", (0, nk - .27, bk - .14), (.1, .08, .022), rgb("#3c4037"), "chest", .015); c.box("hard", (0, nk - .11, bk - .137), (.09, .05, .006), rgb("#15201c"), "chest", .004)
    for i in range(4): c.box("hard", (-.06 + i * .04, nk - .11, bk - .144), (.012, .008, .003), [rgb("#6fe08a"), rgb("#e8c84a"), rgb("#6fe08a"), rgb("#e0574a")][i], "chest", .002)
    c.tube("metal", [(.1, nk - .02, bk - .08), (.1, nk + .3, bk - .1), (.1, nk + .62, bk - .12)], [.007, .004, .0025], rgb("#aaaeb2"), "chest"); c.ell("hard", (.1, nk + .63, bk - .12), .014, rgb("#e0574a"), "chest", 10, 8)
    ds = np.array([-.09, nk + .09, bk - .09]); c.tube("metal", [(-.09, nk - .02, bk - .08), ds], .008, rgb("#777777"), "chest"); c.grid("metal", lambda u, v: ds + rotx(-.5) @ np.array([np.sin(u * 6.2832) * .075 * v, .0 + np.cos(u * 6.2832) * .075 * v, .03 * v * v]), 20, 5, rgb("#d5d8d6"), "chest"); c.grid("metal", lambda u, v: ds + rotx(-.5) @ np.array([np.sin(u * 6.2832) * .075 * v, .0 + np.cos(u * 6.2832) * .075 * v, .03 * v * v - .003]), 20, 5, rgb("#8d9290"), "chest", True, True); c.ell("hard", ds + rotx(-.5) @ np.array([0, 0, .05]), .008, rgb("#e0574a"), "chest", 8, 6)
    def chest(x, y, ex=0): q = P[(np.hypot(P[:, 0] - x, P[:, 1] - y) < .045) & (P[:, 2] > 0)]; return np.array([x, y, (q[:, 2].max() if len(q) else .1) + ex])
    for x in (-.13, .13): c.tube("cloth", [chest(x, nk - .06 - .3 * t, .002) for t in np.linspace(0, 1, 7)], .017, rgb("#2d3029"), "chest", 8, .35)
    c.box("hard", chest(.1, nk - .13, .012), (.03, .045, .014), rgb("#1d2022"), "chest", .006); c.box("hard", chest(.1, nk - .11, .027), (.021, .015, .002), rgb("#86d6a0"), "chest", .001)
    # naočale i slušalice
    ez = max(c.face(x, c.eye[0][1])[2] for x in (-.01, 0, .01)) + .002
    for e in c.eye:
        m = np.array([e[0] * 1.04, e[1], e[2] + .021]); c.tube("hard", [m + np.array([np.cos(t) * .0225, np.sin(t) * .019, 0]) for t in np.linspace(0, 6.2832, 25)], .0024, rgb("#1b1b1d"), "head", 8); s = np.sign(e[0]); c.tube("hard", [m + [s * .0225, .004, 0], m + [s * .034, .005, -.03], [s * .083, e[1] + .004, c.J["head"][2] + .005]], .002, rgb("#1b1b1d"), "head", 6)
    c.tube("hard", [[-.012, c.eye[0][1] + .003, ez - .002], [0, c.eye[0][1] + .005, ez], [.012, c.eye[0][1] + .003, ez - .002]], .002, rgb("#1b1b1d"), "head", 6)
    o, rx, rz, up = hat_axes(c); hz = c.J["head"][2] + .012; ey = c.eye[0][1] - .008; c.tube("hard", [[np.sin(t) * (rx + .022), ey + np.cos(t) * (c.h - ey + .012), hz] for t in np.linspace(-1.55, 1.55, 21)], .0085, rgb("#202326"), "head", 8)
    for s in (-1, 1): c.ell("hard", (s * (rx + .018), ey, hz), (.022, .042, .036), O, "head", 20, 14); c.ell("hard", (s * (rx + .034), ey, hz), (.012, .024, .02), rgb("#202326"), "head", 14, 10)
    c.tube("hard", [[-rx - .02, ey - .03, hz + .01], [-.07, c.mouth[1] - .005, hz + .08], [-.03, c.mouth[1] - .012, c.mouth[2] + .022]], .003, rgb("#202326"), "head", 6); c.ell("hard", (-.026, c.mouth[1] - .012, c.mouth[2] + .024), (.012, .008, .008), rgb("#202326"), "head", 10, 8)
    c.brows(c.hc, .0034, .004, .004); return c

# ------------------------------------------------------------------ Teta Ruža
def ruza():
    c = Char(macro("female", {"old": .8, "young": .2}, "min", {"max": .85, "average": .15}, ("min", .35)) + scale("horiz", .3) + [("expression/units/caucasian/mouth-corner-puller", .8), ("cheek/l-cheek-volume-incr", .7), ("cheek/r-cheek-volume-incr", .7)])
    c.hc = rgb("#d6d2cb"); R1, R2 = rgb("#c8637c"), rgb("#f1d9d5"); hip, nk = c.J["hips"][1], c.J["neck"][1]
    c.person(rgb("#e3b197"), rgb("#b3303a"), rgb("#4f7a8c"), lambda p, w: ((torso(w) + arms(w) > .5) & (p[:, 1] < nk - .01) & ~cuff(c, p, .5)) | ((legs(w) > .5) & (p[:, 1] > .35)) | (p[:, 1] < .05), None, lambda P, e: ((P[:, 1] > e[0][1] - .02) & (P[:, 2] < c.J["head"][2] + .035) | (P[:, 1] > e[0][1] + .065)).astype(float) * (P[:, 1] > nk + .06))
    dots = lambda p, w: R1 + (R2 - R1) * .8 * np.clip((np.sin(p[0] * 62 + p[2] * 40) * np.sin(p[1] * 62) - .35) / .4, 0, 1)
    c.cloth(TIGHTS, lambda p, w: (torso(w) + arms(w) > .5) & (p[:, 1] < nk + .0) & (p[:, 1] > hip + .06) & ~cuff(c, p, .45), .012, dots, 4, 1, .003)
    c.cloth(SKIRT, lambda p, w: (p[:, 1] > .3) & (p[:, 1] < hip + .14), lambda P, w: .014 + .12 * np.clip((hip - P[:, 1]) / .6, 0, 1) + .022 * np.clip((hip - P[:, 1]) / .5, 0, 1) * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 14), dots, 2, 1, .002)
    c.boots(rgb("#7a2f3f"), rgb("#3a1a20"), .09)
    P = np.concatenate([p[0] for p in c.parts["cloth"]]); b = P[np.abs(P[:, 1] - hip - .1) < .015]; b = b[np.abs(b[:, 0]) < .32]; a0, a1 = b.min(0), b.max(0); c.grid("cloth", lambda u, v: np.array([np.sin(u * 6.2832) * ((a1[0] - a0[0]) / 2 + .008 * [0, 1, 1, 0][round(v * 3)]), hip + .1 + .026 * [1, 1, -1, -1][round(v * 3)], (a0[2] + a1[2]) / 2 + np.cos(u * 6.2832) * ((a1[2] - a0[2]) / 2 + .008 * [0, 1, 1, 0][round(v * 3)])]), 40, 3, rgb("#7a2f3f"), "spine")
    for t in np.linspace(-2.1, 2.1, 17):
        q = np.array([np.sin(t) * .085, 0, c.J["neck"][2] + .035 + np.cos(t) * .075]); k = P[np.hypot(P[:, 0] - q[0], P[:, 2] - q[2]) < .05]; c.ell("hard", (q[0], nk + .015 - .05 * max(0, np.cos(t)), q[2] + .012), .0085, rgb("#f3ecdf"), "neck", 10, 8)
    o, rx, rz, up = hat_axes(c); hz = c.J["head"][2]
    for i in range(46): a = 1.1 + (i % 12) / 11 * 4.08; y = c.eye[0][1] + .03 - (i // 12) * .026; c.ell("hair", (np.sin(a) * (rx + .008), y, hz + .02 + np.cos(a) * (rz + .004)), (.024, .019, .024), c.hc * (.85 + .2 * (i * 7 % 5) / 4), "head", 10, 8)
    straw = rgb("#e6cf96"); o, R, rx, rz = crown(c, "cloth", [(.012, -.004), (.09, -.014), (.165, -.03), (.172, -.026), (.165, -.022), (.09, -.006), (.02, .006), (.02, .05), (.01, .082), (-.02, .096), (-.06, .1)], straw, -.13, 56, .1); crown(c, "cloth", [(.021, .008), (.025, .008), (.025, .038), (.02, .038)], rgb("#7a2f3f"), -.13)
    for i, (a, col) in enumerate([(.5, "#d94f5e"), (.95, "#f0c04a"), (1.4, "#e88aa0"), (.7, "#f5efe4"), (1.2, "#d94f5e")]):
        p = o + R @ np.array([np.sin(a) * (rx + .035), .02 + .024 * (i > 2), np.cos(a) * (rz + .035)]); 
        for k in range(6): d = k * 1.047; c.ell("cloth", p + np.array([np.cos(d) * .018, np.sin(d) * .018, .004]), (.013, .013, .008), rgb(col), "head", 8, 6)
        c.ell("cloth", p + np.array([0, 0, .008]), .009, rgb("#f3d066") if i != 1 else rgb("#8a5a2a"), "head", 8, 6)
    # torbica u desnoj ruci (naša tajna obrana od lovaca)
    h = c.J["hand.R"] + (c.J["hand.R"] - c.J["loarm.R"]) * .32; c.box("leather", h - np.array([0, .3, 0]), (.04, .085, .12), rgb("#7a2f3f"), "hand.R", .02); c.box("metal", h - np.array([0, .213, 0]), (.012, .012, .03), rgb("#d9b25a"), "hand.R", .005); c.tube("leather", [h + np.array([0, -.215 + .2 * np.sin(t), np.cos(t) * .075]) for t in np.linspace(0, np.pi, 13)], .007, rgb("#5a1f2c"), "hand.R", 6)
    c.brows(c.hc * .75, .0028, .005); return c

# ------------------------------------------------------------------ Betty, pekarica
def near(P): # najprednja točka odjeće oko (x, y)
    def f(x, y, ex=0, back=False): q = P[(np.hypot(P[:, 0] - x, P[:, 1] - y) < .045) & ((P[:, 2] < 0) if back else (P[:, 2] > 0))]; return np.array([x, y, ((q[:, 2].min() if back else q[:, 2].max()) if len(q) else (-.1 if back else .1)) + ex])
    return f
def belt(c, P, y, col, bone="spine", th=.022, ex=.008, mat="leather"):
    b = P[np.abs(P[:, 1] - y) < .02]; b = b[np.abs(b[:, 0]) < .32]; a0, a1 = b.min(0), b.max(0); c.grid(mat, lambda u, v: np.array([np.sin(u * 6.2832) * ((a1[0] - a0[0]) / 2 + ex * [0, 1, 1, 0][round(v * 3)]), y + th * [1, 1, -1, -1][round(v * 3)], (a0[2] + a1[2]) / 2 + np.cos(u * 6.2832) * ((a1[2] - a0[2]) / 2 + ex * [0, 1, 1, 0][round(v * 3)])]), 40, 3, col, bone); return a0, a1
def betty():
    c = Char(macro("female", {"young": .55, "old": .45}, "average", {"max": .9, "average": .1}, ("min", .1)) + scale("horiz", .15) + [("expression/units/caucasian/mouth-corner-puller", .9), ("cheek/l-cheek-volume-incr", .6), ("cheek/r-cheek-volume-incr", .6), ("nose/nose-scale-vert-decr", .3)])
    c.hc = rgb("#5a2f1c"); B1, B2, A = rgb("#4f86a8"), rgb("#dfeaf0"), rgb("#f3ede0"); hip, nk = c.J["hips"][1], c.J["neck"][1]
    c.person(rgb("#e8b79b"), rgb("#bd4a48"), rgb("#5a4028"), lambda p, w: ((torso(w) + arms(w) > .5) & (p[:, 1] < nk - .005) & ~cuff(c, p, .55)) | ((legs(w) > .5) & (p[:, 1] > .42)) | (p[:, 1] < .05), None, lambda P, e: np.clip((P[:, 1] - e[0][1] - .06 + (P[:, 2] < c.J["head"][2] + .03) * .11) / .008, 0, 1) * (P[:, 1] > nk + .07) * ((P[:, 2] < c.J["head"][2] + .02) | (P[:, 1] > e[0][1] + .055)))
    # prugasta haljina i zavrnuti rukavi
    st = lambda p, w: B2 if np.sin(np.arctan2(p[0], p[2] + .02) * 26) > .25 else B1
    c.cloth(TIGHTS, lambda p, w: (torso(w) + arms(w) > .5) & (p[:, 1] < nk + .004) & (p[:, 1] > hip + .06) & ~cuff(c, p, .5), .012, lambda p, w: B2 if (np.sin(p[0] * 210) > .3 if fore(w[None])[0] + B(w[None], "uparm.L", "uparm.R")[0] < .4 else np.sin(p[0] * 150) > .3) else B1, 4, 2, .003, .014)
    c.cloth(SKIRT, lambda p, w: (p[:, 1] > .4) & (p[:, 1] < hip + .14), lambda P, w: .016 + .15 * np.clip((hip - P[:, 1]) / .6, 0, 1) + .02 * np.clip((hip - P[:, 1]) / .5, 0, 1) * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 13), st, 2, 2, .002)
    # pregača: prsa i suknja sprijeda, s tragovima brašna
    fl = lambda p: A * (1 - .13 * np.clip(np.sin(p[0] * 31 + 2) * np.sin(p[1] * 27) - .3, 0, 1))
    c.cloth(SKIRT, lambda p, w: (p[:, 1] > .46) & (p[:, 1] < hip + .14) & (p[:, 2] > .02), lambda P, w: .03 + .155 * np.clip((hip - P[:, 1]) / .6, 0, 1) + .016 * np.clip((hip - P[:, 1]) / .5, 0, 1) * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 13), lambda p, w: fl(p), 3, 1, .002, .007)
    c.cloth(TIGHTS, lambda p, w: (torso(w) > .5) & (p[:, 1] < nk - .085) & (p[:, 1] > hip + .06) & (p[:, 2] > .02) & (np.abs(p[:, 0]) < .135), .026, lambda p, w: fl(p), 6, 1, .002, .008)
    P = np.concatenate([p[0] for p in c.parts["cloth"]]); ch = near(P); belt(c, P, hip + .1, A * .8, "spine", .017, .006, "cloth")
    for x in (-.1, .1): c.tube("cloth", [ch(x, nk - .1, .002), ch(x * .95, nk - .04, .004), np.array([x * .85, nk + .012, c.J["neck"][2] + .02]), ch(x * .9, nk - .05, -.002, True)], .014, A * .92, "chest", 8, .35)
    bz = near(P)(0, hip + .1, -.012, True)
    for s in (-1, 1): c.ell("cloth", bz + [s * .055, .01, -.01], (.055, .03, .016), A, "spine", 14, 10); c.tube("cloth", [bz + [s * .01, 0, -.006], bz + [s * .04, -.12, -.02], bz + [s * .055, -.24, -.045]], .014, A * .9, "hips", 8, .4)
    # džep s kuhačom i metlicom
    pk = ch(-.1, hip - .06, .004); c.box("cloth", pk, (.06, .05, .012), A * .86, "hips", .011); c.tube("hard", [pk + [-.02, .01, .008], pk + [-.03, .13, .012]], .006, rgb("#b98a55"), "hips"); c.ell("hard", pk + [-.031, .15, .012], (.018, .026, .007), rgb("#b98a55"), "hips", 12, 8)
    # košara s bagetama na leđima
    bk = near(P)(0, nk - .2, 0, True)[2]; ctr = np.array([0, nk - .27, bk - .085]); w0 = rgb("#9c6f3c"); c.grid("cloth", lambda u, v: ctr + np.array([np.sin(u * 6.2832) * (.105 + .03 * v), -.17 + .3 * v, np.cos(u * 6.2832) * (.07 + .018 * v)]), 36, 14, lambda u, v: w0 * (1.15 if (round(u * 36) + round(v * 14)) % 2 else .72), "chest"); c.tube("cloth", [ctr + [np.sin(t) * .137, .132, np.cos(t) * .09] for t in np.linspace(0, 6.2832, 29)], .012, w0 * 1.2, "chest", 8); c.grid("cloth", lambda u, v: ctr + np.array([np.sin(u * 6.2832) * .13 * v, .09, np.cos(u * 6.2832) * .085 * v]), 20, 2, w0 * .3, "chest")
    cr = rgb("#c98a3f")
    for i, (x, z, a, b, L) in enumerate([(-.06, .0, -.3, .05, .42), (.0, -.03, -.03, -.12, .5), (.055, .015, .26, -.02, .4), (.02, .035, .1, .1, .34), (-.03, .03, -.12, -.05, .46)]):
        d = np.array([a, 1, b]); d /= np.linalg.norm(d); p0 = ctr + [x, .04, z]; T = np.linspace(0, 1, 17); c.tube("hard", [p0 + d * L * t for t in T], np.array([.027 * min(1, (1 - t) * 7 + .25) * (1 + .07 * np.sin(t * 40)) for t in T]), lambda u, v, i=i: cr * (1.5 if np.sin(v * 40 + u * 6.28) > .72 else .95 + .1 * (i % 3)), "chest", 12)
    c.boots(rgb("#e8e2d4"), rgb("#b9a98c"), .1)
    # punđa, naušnice, pekarska kapa i brašno na nosu
    o, rx, rz, up = hat_axes(c); hz = c.J["head"][2]
    for i in range(30): a = 1.25 + (i % 10) / 9 * 3.78; y = c.eye[0][1] + .03 - (i // 10) * .027; c.ell("hair", (np.sin(a) * (rx + .006), y, hz + .02 + np.cos(a) * (rz + .002)), (.024, .021, .024), c.hc * (.85 + .3 * (i * 7 % 5) / 4), "head", 10, 8)
    c.ell("hair", (0, c.eye[0][1] - .015, hz - rz - .035), (.042, .04, .036), c.hc * 1.1, "head", 16, 12)
    W0 = rgb("#fbf7ec"); o, R, rx, rz = crown(c, "cloth", [(.008, -.006), (.012, -.006), (.013, .05), (.006, .055)], W0 * .9, -.12, 48); n = 20
    def puff(u, v): t = v * np.pi; a = u * 6.2832; k = 1 + .075 * np.cos(a * 9) * np.sin(t); r = np.sin(t) ** .7 * .055; b = max(0, np.sin(t)); return o + R @ np.array([np.sin(a) * ((rx + .0) * min(1, b * 3) * .9 + r) * k, .1 - .06 * np.cos(t) + .012 * np.sin(a * 2), -.012 + np.cos(a) * ((rz + .0) * min(1, b * 3) * .9 + r) * k])
    c.grid("cloth", puff, 72, n, lambda u, v: W0 * (.86 + .14 * np.cos(u * 6.2832 * 9)), "head")
    f = c.face(.004, c.eye[0][1] - .034, .0); c.ell("hair", f, (.009, .006, .003), rgb("#ffffff"), "head", 10, 6); f = c.face(-.048, c.mouth[1] + .012, .0); c.ell("hair", f, (.014, .006, .003), rgb("#fdfaf4"), "head", 10, 6)
    c.brows(c.hc * .8, .0034, .006, .002); return c

# ------------------------------------------------------------------ Hank, sokolar
def hank():
    c = Char(macro("male", {"old": .75, "young": .25}, "average", {"min": .55, "average": .45}, ("max", .12)) + [("nose/nose-scale-depth-incr", .8), ("nose/nose-scale-vert-incr", .4), ("ears/l-ear-scale-incr", .4), ("ears/r-ear-scale-incr", .4), ("expression/units/caucasian/eyebrows-left-down", .3), ("expression/units/caucasian/eyebrows-right-down", .3)])
    c.hc = rgb("#b7b1a6"); K, K2, G = rgb("#7a5a3c"), rgb("#94724e"), rgb("#3d4a3a"); hip, nk = c.J["hips"][1], c.J["neck"][1]; L = rgb("#4a2d1a")
    c.person(rgb("#cf9477"), rgb("#94554a"), rgb("#7a8c94"), lambda p, w: ((torso(w) + arms(w) > .5) & (p[:, 1] < nk + .005) & ~cuff(c, p, .9)) | (legs(w) > .5), rgb("#8d8478"), lambda P, e: ((P[:, 1] > e[0][1] - .03) & (P[:, 2] < c.J["head"][2] + .03) & (P[:, 1] > nk + .06)).astype(float) * (np.abs(P[:, 0]) < .083))
    c.cloth(TIGHTS, lambda p, w: (legs(w) + torso(w) > .5) & (p[:, 1] < hip + .08) & (p[:, 1] > .3), lambda P, w: .012 + .03 * np.clip((P[:, 1] - .42) / .1, 0, 1) * np.clip((.78 - P[:, 1]) / .16, 0, 1), G, 4, 1, .004)
    c.boots(rgb("#33261b"), rgb("#17120e"), .42)
    tw = lambda p, w: K if abs(np.sin(p[1] * 24)) > .12 and abs(np.sin(p[0] * 26)) > .12 else K2
    c.cloth(TIGHTS, lambda p, w: (torso(w) + arms(w) > .5) & (p[:, 1] < nk + .02) & (p[:, 1] > hip) & ~cuff(c, p, .85), .007, rgb("#d5cbb4"), 3, 0, 0, .006)
    c.cloth(TIGHTS, lambda p, w: (torso(w) + arms(w) > .5) & (p[:, 1] < nk + .004) & (p[:, 1] > hip + .05) & ~cuff(c, p, .92) & ~((np.abs(p[:, 0]) < .05 * np.clip((p[:, 1] - hip - .12) / .3, .1, 1)) & (p[:, 2] > .02)), .02, tw, 6, 2, .003, .012)
    c.cloth(SKIRT, lambda p, w: (p[:, 1] > hip - .2) & (p[:, 1] < hip + .12), lambda P, w: .028 + .09 * np.clip(hip + .05 - P[:, 1], 0, 1), tw, 2, 2, .003)
    P = np.concatenate([p[0] for p in c.parts["cloth"]]); ch = near(P); a0, a1 = belt(c, P, hip + .1, L); c.box("metal", (0, hip + .1, a1[2] + .012), (.026, .024, .006), rgb("#b9975a"), "spine", .004)
    # zeleni šal, zviždaljka na uzici, torba s kukuruzom
    for t in np.linspace(-3.1, 3.1, 30): q = np.array([np.sin(t) * .078, nk + .012 - .035 * max(0, np.cos(t)), c.J["neck"][2] + .012 + np.cos(t) * .078]); c.ell("cloth", q, (.026, .024, .026), rgb("#3f7a57") * (.85 + .3 * (round(t * 5) % 2)), "neck", 8, 8)
    w1 = ch(.0, nk - .17, .012); c.tube("cloth", [ch(-.05, nk - .03, .004), ch(-.03, nk - .1, .006), w1, ch(.03, nk - .1, .006), ch(.05, nk - .03, .004)], .003, rgb("#2a211a"), "chest", 6); c.tube("metal", [w1 + [-.02, -.012, .004], w1 + [.02, -.012, .004]], .008, rgb("#dcdcd6"), "chest", 10); c.ell("metal", w1 + [.016, -.018, .004], (.014, .014, .01), rgb("#dcdcd6"), "chest", 12, 8)
    c.tube("leather", [ch(.14 - .3 * t, nk - .03 - .42 * t, .006) for t in np.linspace(0, 1, 11)], .015, L * 1.2, "chest", 8, .35); b = np.array([a0[0] - .035, hip - .02, .02]); c.box("leather", b, (.035, .085, .1), L * 1.35, "hips", .02); c.box("leather", b + [-.012, .04, 0], (.032, .05, .104), L, "hips", .02); c.ell("hard", b + [-.045, .02, 0], .01, rgb("#c39a4a"), "hips", 8, 6)
    for k in range(9): c.ell("hard", b + [(k % 3 - 1) * .018, .098 + .006 * (k % 2), (k // 3 - 1) * .04], .012, rgb("#d6c08a"), "hips", 8, 6)
    # sokolarska rukavica na lijevoj ruci
    e, h = c.J["loarm.L"], c.J["hand.L"]; d = h - e; T = np.linspace(.12, 1.02, 14); c.tube("leather", [e + d * t for t in T], np.array([.075 - .028 * (t - .12) / .9 + (.012 if t < .2 else 0) + .0035 * np.sin(t * 40) for t in T]), lambda u, v: rgb("#8a5a30") * (1.25 if v < .1 else .8 if np.sin(v * 30) > .7 else 1), "loarm.L", 20); c.tube("cloth", [e + d * .22 + [.02 * i, -.05 - .05 * i, .055] for i in (0, .5, 1)], .006, L, "loarm.L", 6)
    u = np.unique(BODY); q = c.v[u]; k = (W[u][:, BONES.index("hand.L")] > .6); hc = q[k].mean(0); c.ell("leather", h * .55 + hc * .45, (.05, .047, .05), rgb("#8a5a30"), "hand.L", 16, 12)
    # brada: pramenovi
    my, zc = c.mouth, c.face(0, c.mouth[1] - .03)[2]
    for j in range(5):
        for i in range(13): a = (i / 12 - .5) * 2.5; r = .06 + .006 * (j % 2); x0 = np.sin(a) * r; y0 = my[1] - .016 - .012 * j + .03 * (1 - np.cos(a)) * 1.5; z0 = c.J["head"][2] + .035 + np.cos(a) * (zc - c.J["head"][2] - .035); c.tube("hair", [np.array([x0, y0, z0]), np.array([x0 * 1.02, y0 - .025, z0 + .012]), np.array([x0 * .85, y0 - .055 - .012 * np.cos(a), z0 + .008])], [.008, .009, .002], c.hc * (.75 + .4 * ((i * 5 + j * 3) % 7) / 6), "head", 6)
    for sx in (-1, 1):
        for k in range(8): hh = k / 7; pts = [np.array([sx * (.002 + .046 * t), my[1] + .016 - hh * .012 - .026 * t, c.face(0, my[1] + .012)[2] + .005 - 5 * (.046 * t) ** 2]) for t in np.linspace(0, 1, 7)]; c.tube("hair", pts, np.array([.004, .0055, .006, .0055, .0045, .003, .001]), c.hc * (.85 + .35 * (k % 3) / 2), "head", 6)
    c.brows(c.hc * .9, .0068, .001, -.002)
    # ravna kapa i guščja pera
    cp = lambda u, v: K * .75 if np.sin(u * 60) * np.sin(v * 22) > .1 else K2 * .8
    o, R, rx, rz = crown(c, "cloth", [(.006, -.014), (.014, -.012), (.034, .02), (.03, .045), (.008, .066), (-.03, .078), (-.06, .08)], cp, -.1, 48, .1); c.grid("cloth", lambda u, v: o + R @ np.array([(rx + .012 + .035 * v) * np.sin((u - .5) * 2.1) * (1 - .12 * v), -.004 - .022 * v * v, (rz + .014 + .05 * v) * np.cos((u - .5) * 2.1)]), 20, 5, K * .6, "head", False); c.ell("cloth", o + R @ np.array([0, .082, 0]), (.012, .007, .012), K * .6, "head", 10, 6)
    for i, a in enumerate((-.5, -.2, .15)): f0 = o + R @ np.array([-rx - .02, .02, -.02 + i * .012]); c.tube("hair", [f0 + np.array([-.012 - .02 * t, .16 * t * np.cos(a), .16 * t * np.sin(a) - .05 * t * t]) for t in np.linspace(0, 1, 9)], np.array([.002, .008, .013, .015, .016, .015, .012, .007, .001]), lambda u, v: rgb("#f7f6f1") * (1 if v < .8 else .55), "head", 8, .22)
    return c

# ------------------------------------------------------------------ Rocco, kaskader
def rocco():
    c = Char(macro("male", {"young": 1}, "max", {"average": .8, "min": .2}, ("max", .1)) + [("chin/chin-width-incr", .6), ("chin/chin-cleft-incr", .8), ("expression/units/caucasian/mouth-corner-puller", .6)])
    c.hc = rgb("#1f1815"); S1, S2, O = rgb("#efeae0"), rgb("#2f6fb0"), rgb("#e07f22"); hip, nk = c.J["hips"][1], c.J["neck"][1]
    c.person(rgb("#c98d6a"), rgb("#97503f"), rgb("#4a3222"), lambda p, w: ((torso(w) + arms(w) > .5) & (p[:, 1] < nk - .0) & ~cuff(c, p, .92)) | (legs(w) > .5), rgb("#4a342a"), lambda P, e: ((P[:, 1] > e[0][1] - .03) & (P[:, 2] < c.J["head"][2] + .02) & (P[:, 1] > nk + .07)).astype(float) * .95)
    # kombinezon: bijel, plave pruge niz bokove i rukave, narančasti V na prsima
    zl, zu = c.J["upleg.L"][2], c.J["uparm.L"]
    def suit(p, w):
        if B(w[None], "uparm.L", "uparm.R", "loarm.L", "loarm.R")[0] > .5:
            s = "L" if p[0] > 0 else "R"; a, b = c.J[f"uparm.{s}"], c.J[f"hand.{s}"]; d = (b - a) / np.linalg.norm(b - a); t = (p - a) @ d; r = p - a - d * t; return S2 if r[1] > .032 else O if r[1] > .024 else S1
        if p[1] < hip - .02: return S2 if abs(p[0]) > abs(c.J["loleg.L"][0]) + .045 else O if abs(p[0]) > abs(c.J["loleg.L"][0]) + .034 else S1
        if p[2] > 0: v = nk - .1 - p[1] + abs(p[0]) * .9 - .2; return O if abs(v) < .018 else S2 if .018 <= v < .075 else S1
        return S1
    c.cloth(TIGHTS, lambda p, w: (legs(w) + torso(w) + arms(w) > .5) & (p[:, 1] < nk + .008) & (p[:, 1] > .2) & ~cuff(c, p, .9), .012, suit, 4, 2, .0026, .01)
    c.boots(S2 * .8, rgb("#e8e4da"), .28)
    P = np.concatenate([p[0] for p in c.parts["cloth"]]); ch = near(P); a0, a1 = belt(c, P, hip + .07, rgb("#20252b"), "hips", .03, .012); c.box("metal", (0, hip + .07, a1[2] + .016), (.045, .032, .008), rgb("#c9ccd0"), "hips", .006); c.box("hard", (0, hip + .07, a1[2] + .025), (.026, .018, .003), O, "hips", .003)
    # uspravni ovratnik i patentni zatvarač
    c.grid("cloth", lambda u, v: np.array([np.sin((u - .5) * 5.7) * (.074 + .014 * v), nk - .012 + .062 * v - .012 * np.cos((u - .5) * 5.7), c.J["neck"][2] + .014 + np.cos((u - .5) * 5.7) * (.078 + .012 * v)]), 30, 4, lambda u, v: S2 if v > .7 else S1, "chest", False); c.tube("metal", [ch(0, nk - .05 - .3 * t, .004) for t in np.linspace(0, 1, 9)], .005, rgb("#b9bcc0"), "chest", 6, .5)
    # štitnici za koljena i laktove, uže na leđima
    for s, x in (("L", 1), ("R", -1)):
        k = c.J[f"loleg.{s}"]; c.ell("hard", k + [0, .0, .045], (.058, .075, .034), rgb("#20252b"), f"loleg.{s}", 18, 12); c.ell("hard", k + [0, .005, .064], (.036, .046, .024), O, f"loleg.{s}", 14, 10)
        e = c.J[f"loarm.{s}"]; c.ell("hard", e + [x * .012, .006, -.03], (.05, .05, .034), rgb("#20252b"), f"loarm.{s}", 16, 10)
    bk = near(P)(0, nk - .2, 0, True)[2]
    for r in range(4): c.tube("cloth", [np.array([np.sin(t) * (.1 + .006 * r), nk - .22 + np.cos(t) * (.12 + .006 * r), bk - .022 - .014 * (r % 2)]) for t in np.linspace(0, 6.2832, 33)], .011, [rgb("#c9a86a"), rgb("#b8935a")][r % 2], "chest", 8)
    pc = np.array([0, nk - .22, bk - .05]); c.ell("hard", pc, (.05, .05, .03), rgb("#c2503a"), "chest", 18, 12); c.tube("hard", [pc, pc + [0, 0, -.06]], .01, rgb("#caa06a"), "chest")
    # kaciga s prugama, naočale i osmijeh
    o, rx, rz, up = hat_axes(c); hy = o[1] - .03; hz = o[2] - .004; HR = np.array([rx + .03, up + .055, rz + .03])
    def helm(u, v): a = (u - .5) * 6.2832; f = np.cos(a); lo = -.62 if f < .25 else -.62 + .74 * min(1, (f - .25) / .3); t = lo + (np.pi / 2 - lo) * v; return np.array([0, hy, hz]) + HR * np.array([np.cos(t) * np.sin(a), np.sin(t), np.cos(t) * np.cos(a)])
    def hcol(u, v): x = helm(u, v)[0]; return O if abs(x) < .012 else S2 if abs(x) < .034 else S1
    c.grid("hard", helm, 96, 24, hcol, "head"); c.grid("hard", lambda u, v: np.array([0, hy, hz]) + (helm(u, 0) - [0, hy, hz]) * (1 - .12 * v), 96, 2, rgb("#20252b"), "head")
    st = [np.array([np.sin(t) * (rx + .012), c.mouth[1] - .045 + (.075 + .0) * (1 - np.cos(t)) , hz + .02 + np.cos(t) * .045]) for t in np.linspace(-1.5, 1.5, 15)]; c.tube("leather", st, .007, rgb("#20252b"), "head", 8, .5)
    gy = c.eye[0][1] + .062; gz = hz + (rz + .035)
    for s in (-1, 1): m = np.array([s * .036, gy + .012, gz + .0]); c.ell("hard", m, (.036, .026, .016), rgb("#20252b"), "head", 20, 12); c.ell("glass", m + [0, .001, .007], (.029, .02, .012), rgb("#6fc6d8"), "head", 18, 12)
    c.tube("leather", [np.array([np.sin(t) * (rx + .034), gy + .01 + .01 * abs(np.sin(t)), hz + np.cos(t) * (rz + .032)]) for t in np.linspace(.35, 6.2832 - .35, 40)], .012, rgb("#20252b"), "head", 8, .4)
    c.brows(c.hc, .0052, .001, .006); return c

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); want = sys.argv[3:] or ["brko", "zorka", "stef", "ruza", "betty", "hank", "rocco"]
    for n in want: globals()[n]().write(n)
