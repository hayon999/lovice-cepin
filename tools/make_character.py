"""Izrada likova za Lovice po Čepinu (Blender kao Python modul: pip install bpy).

Pokretanje:  python tools/make_character.py lovac models/lovac.glb
             python tools/make_character.py golub models/golub.glb

Lik ima kostur (hips, spine, chest, neck, head, ruke, noge) i animacije:
idle, walk, run (cijelo tijelo) te aim, carry, shoot, reload (gornji dio tijela).
Pad nakon pogotka radi igra sama. Puška je dijete kosti hand.R i zove se "Rifle".
Blender: lik gleda prema -Y, +X je njegova lijeva strana, Z je gore.
"""
import sys, math
import bpy, bmesh
from mathutils import Vector, Quaternion, Matrix

PRESETS = {
    "lovac": dict(height=1.78, hunch=0.0, hair=None, beard=None, skin=(0.86, 0.64, 0.5),
                  shirt=(0.55, 0.5, 0.42), coat=(0.2, 0.15, 0.11), pants=(0.22, 0.2, 0.17),
                  boots=(0.12, 0.08, 0.06), build=1.0),
    "golub": dict(height=1.95, hunch=1.0, hair=(0.07, 0.05, 0.04), beard=(0.08, 0.06, 0.05),
                  skin=(0.82, 0.6, 0.47), shirt=(0.36, 0.38, 0.33), coat=(0.13, 0.13, 0.14),
                  pants=(0.18, 0.17, 0.16), boots=(0.1, 0.07, 0.05), build=0.95),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, rgb, rough=0.8, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


def joints(P):
    """Zglobovi u metrima za lik visine P['height'] (A-poza)."""
    s = P["height"] / 1.8
    h = P["hunch"]
    J = {
        "pelvis": (0, 0, 0.98), "spine": (0, 0.0, 1.13), "chest": (0, 0.01 + 0.03 * h, 1.31),
        "neck": (0, -0.01 - 0.06 * h, 1.5 - 0.03 * h), "headbase": (0, -0.02 - 0.09 * h, 1.57 - 0.04 * h),
        "shoulder.L": (0.19, 0.01 + 0.02 * h, 1.44 - 0.02 * h), "elbow.L": (0.37, 0.02, 1.25), "wrist.L": (0.53, 0.0, 1.08), "hand.L": (0.6, -0.01, 1.01),
        "hip.L": (0.1, 0, 0.94), "knee.L": (0.11, -0.03, 0.52), "ankle.L": (0.11, 0.0, 0.09), "toe.L": (0.11, -0.15, 0.03),
    }
    for k in list(J):
        if k.endswith(".L"):
            x, y, z = J[k]
            J[k[:-2] + ".R"] = (-x, y, z)
    return {k: Vector((v[0] * s, v[1] * s, v[2] * s)) for k, v in J.items()}


def body_mesh(P, J):
    b = P["build"]
    s = P["height"] / 1.8
    names = ["pelvis", "spine", "chest", "neck", "headbase",
             "shoulder.L", "elbow.L", "wrist.L", "hand.L", "shoulder.R", "elbow.R", "wrist.R", "hand.R",
             "hip.L", "knee.L", "ankle.L", "toe.L", "hip.R", "knee.R", "ankle.R", "toe.R"]
    extra = []
    if P["hunch"] > 0:
        extra = [("hump", J["chest"] + Vector((0, 0.11 * s, 0.07 * s)))]
    verts = [J[n] for n in names] + [v for _, v in extra]
    idx = {n: i for i, n in enumerate(names)}
    for i, (n, _) in enumerate(extra):
        idx[n] = len(names) + i
    E = [("pelvis", "spine"), ("spine", "chest"), ("chest", "neck"), ("neck", "headbase"),
         ("chest", "shoulder.L"), ("shoulder.L", "elbow.L"), ("elbow.L", "wrist.L"), ("wrist.L", "hand.L"),
         ("chest", "shoulder.R"), ("shoulder.R", "elbow.R"), ("elbow.R", "wrist.R"), ("wrist.R", "hand.R"),
         ("pelvis", "hip.L"), ("hip.L", "knee.L"), ("knee.L", "ankle.L"), ("ankle.L", "toe.L"),
         ("pelvis", "hip.R"), ("hip.R", "knee.R"), ("knee.R", "ankle.R"), ("ankle.R", "toe.R")]
    if extra:
        E.append(("chest", "hump"))
    me = bpy.data.meshes.new("body")
    me.from_pydata([tuple(v) for v in verts], [(idx[a], idx[c]) for a, c in E], [])
    ob = bpy.data.objects.new("Body", me)
    bpy.context.collection.objects.link(ob)
    sk = ob.modifiers.new("skin", "SKIN")
    sk.use_smooth_shade = True
    R = {"pelvis": (0.155, 0.11), "spine": (0.14, 0.1), "chest": (0.175, 0.115), "neck": (0.055, 0.055), "headbase": (0.05, 0.05),
         "shoulder": (0.065, 0.06), "elbow": (0.045, 0.045), "wrist": (0.035, 0.03), "hand": (0.04, 0.022),
         "hip": (0.085, 0.085), "knee": (0.058, 0.058), "ankle": (0.045, 0.045), "toe": (0.045, 0.035), "hump": (0.14, 0.12)}
    sv = me.skin_vertices[0].data
    for n, i in idx.items():
        r = R[n.split(".")[0]]
        sv[i].radius = (r[0] * s * b, r[1] * s * b)
    sv[idx["pelvis"]].use_root = True
    ob.modifiers.new("sub", "SUBSURF").levels = 2
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    return ob


def add_sphere(name, loc, scale, segs=24, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    return o


def cut(o, keep):
    """Obriši vrhove za koje keep(co) vraća False."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bad = [v for v in bm.verts if not keep(o.matrix_world @ v.co)]
    bmesh.ops.delete(bm, geom=bad, context="VERTS")
    bm.to_mesh(o.data)
    bm.free()


def head_parts(P, J):
    s = P["height"] / 1.8
    c = J["headbase"] + Vector((0, -0.01 * s, 0.11 * s))
    parts = []
    head = add_sphere("Head", c, (0.095 * s, 0.11 * s, 0.12 * s))
    parts.append((head, "skin"))
    jaw = add_sphere("Jaw", c + Vector((0, -0.03 * s, -0.06 * s)), (0.075 * s, 0.08 * s, 0.06 * s))
    parts.append((jaw, "skin"))
    nose = add_sphere("Nose", c + Vector((0, -0.11 * s, -0.005 * s)), (0.018 * s, 0.03 * s, 0.035 * s), 12, 8)
    parts.append((nose, "skin"))
    for sx in (1, -1):
        ear = add_sphere("Ear", c + Vector((sx * 0.095 * s, 0.0, 0.0)), (0.015 * s, 0.03 * s, 0.04 * s), 12, 8)
        parts.append((ear, "skin"))
        eye = add_sphere("Eye", c + Vector((sx * 0.037 * s, -0.098 * s, 0.022 * s)), (0.014 * s, 0.01 * s, 0.012 * s), 10, 8)
        parts.append((eye, "eye"))
        brow = add_sphere("Brow", c + Vector((sx * 0.038 * s, -0.1 * s, 0.045 * s)), (0.028 * s, 0.012 * s, 0.009 * s), 10, 6)
        parts.append((brow, "hair" if P["hair"] else "brow"))
    if P["hair"]:
        hair = add_sphere("Hair", c + Vector((0, 0.005 * s, 0.012 * s)), (0.102 * s, 0.117 * s, 0.125 * s))
        cut(hair, lambda co: co.z > c.z + 0.02 * s - (0.07 * s if co.y > c.y + 0.02 * s else 0) and not (co.y < c.y - 0.07 * s and co.z < c.z + 0.07 * s))
        parts.append((hair, "hair"))
    if P["beard"]:
        beard = add_sphere("Beard", c + Vector((0, -0.032 * s, -0.062 * s)), (0.082 * s, 0.085 * s, 0.07 * s))
        cut(beard, lambda co: co.z < c.z - 0.03 * s and co.y < c.y + 0.03 * s)
        parts.append((beard, "hair"))
        mus = add_sphere("Moustache", c + Vector((0, -0.105 * s, -0.035 * s)), (0.035 * s, 0.012 * s, 0.01 * s), 10, 6)
        parts.append((mus, "hair"))
    return parts


def coat(P, J):
    """Kratki kaput do bokova kao cijev oko trupa."""
    s = P["height"] / 1.8
    b = P["build"]
    rings = [(J["chest"].z + 0.12 * s, 0.17, 0.12), (J["chest"].z, 0.19, 0.13), (J["spine"].z, 0.165, 0.12),
             (J["pelvis"].z, 0.175, 0.125), (J["pelvis"].z - 0.16 * s, 0.2, 0.14)]
    n = 28
    verts, faces = [], []
    for zi, (z, rx, ry) in enumerate(rings):
        cy = J["chest"].y if zi < 2 else 0
        for i in range(n):
            a = 2 * math.pi * i / n
            verts.append((math.sin(a) * rx * s * b, cy + math.cos(a) * ry * s * b * -1, z))
    for zi in range(len(rings) - 1):
        for i in range(n):
            if i == 0:  # otvoreni prednji dio kaputa
                continue
            a, b2 = zi * n + i, zi * n + (i + 1) % n
            faces.append((a, b2, b2 + n, a + n))
    me = bpy.data.meshes.new("coat")
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new("Coat", me)
    bpy.context.collection.objects.link(o)
    sol = o.modifiers.new("sol", "SOLIDIFY")
    sol.thickness = 0.012
    o.modifiers.new("sub", "SUBSURF").levels = 1
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.shade_smooth()
    return o


def armature(J):
    bpy.ops.object.armature_add(location=(0, 0, 0))
    arm = bpy.context.active_object
    arm.name = "Rig"
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.data.edit_bones
    eb.remove(eb[0])
    top = J["headbase"] + Vector((0, 0, 0.25))
    spec = [("hips", "pelvis", "spine", None), ("spine", "spine", "chest", "hips"), ("chest", "chest", "neck", "spine"),
            ("neck", "neck", "headbase", "chest"), ("head", "headbase", None, "neck")]
    for sd in ("L", "R"):
        spec += [(f"upper_arm.{sd}", f"shoulder.{sd}", f"elbow.{sd}", "chest"), (f"forearm.{sd}", f"elbow.{sd}", f"wrist.{sd}", f"upper_arm.{sd}"),
                 (f"hand.{sd}", f"wrist.{sd}", f"hand.{sd}", f"forearm.{sd}"),
                 (f"thigh.{sd}", f"hip.{sd}", f"knee.{sd}", "hips"), (f"shin.{sd}", f"knee.{sd}", f"ankle.{sd}", f"thigh.{sd}"),
                 (f"foot.{sd}", f"ankle.{sd}", f"toe.{sd}", f"shin.{sd}")]
    for name, a, b, parent in spec:
        bn = eb.new(name)
        bn.head = J[a]
        bn.tail = J[b] if b else top
        if name == "hips":
            bn.head = J["pelvis"] - Vector((0, 0, 0.1))
            bn.tail = J["spine"]
        if parent:
            bn.parent = eb[parent]
            bn.use_connect = False
    # kosti s.L/.R: ista orijentacija (roll) zbog lakšeg animiranja
    for bn in eb:
        bn.roll = 0
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def assign_materials(body, M, J, P):
    s = P["height"] / 1.8
    for m in M.values():
        body.data.materials.append(m)
    keys = list(M.keys())
    for f in body.data.polygons:
        c = body.matrix_world @ f.center
        if c.z < J["ankle.L"].z + 0.05 * s:
            k = "boots"
        elif c.z < J["pelvis"].z - 0.02 * s:
            k = "pants"
        elif abs(c.z - (J["pelvis"].z + 0.0)) < 0.03 * s:
            k = "belt"
        elif c.z > J["neck"].z - 0.01 * s:
            k = "skin"
        elif abs(c.x) > J["wrist.L"].x - 0.02 * s:
            k = "skin"
        else:
            k = "shirt"
        f.material_index = keys.index(k)


def weight_to_bone(o, bone):
    vg = o.vertex_groups.new(name=bone)
    vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")


def rifle(M):
    """Puška: kundak, sanduk, cijev. Ishodište je rukohvat, cijev ide prema -Y."""
    parts = []
    def box(name, loc, size, m):
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
        o = bpy.context.active_object
        o.scale = size
        bpy.ops.object.transform_apply(scale=True)
        o.data.materials.append(m)
        parts.append(o)
        return o
    def cyl(name, loc, r, depth, m):
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=r, depth=depth, location=loc, rotation=(math.pi / 2, 0, 0))
        o = bpy.context.active_object
        o.data.materials.append(m)
        bpy.ops.object.shade_smooth()
        parts.append(o)
        return o
    box("stock", (0, 0.2, -0.03), (0.04, 0.3, 0.09), M["wood"])
    box("grip", (0, 0.03, -0.035), (0.035, 0.08, 0.07), M["wood"])
    box("receiver", (0, -0.08, 0.0), (0.045, 0.2, 0.065), M["metal"])
    box("fore", (0, -0.33, -0.01), (0.042, 0.32, 0.045), M["wood"])
    cyl("barrel", (0, -0.5, 0.02), 0.012, 0.72, M["metal"])
    cyl("mag", (0, -0.42, -0.01), 0.011, 0.5, M["metal"])
    box("lever", (0, 0.0, -0.075), (0.012, 0.09, 0.03), M["metal"])
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    r = bpy.context.active_object
    r.name = "Rifle"
    return r


# ---------------- animacije ----------------
class Poser:
    def __init__(self, arm):
        self.arm = arm
        self.rest = {pb.name: pb.bone.matrix_local.to_quaternion() for pb in arm.pose.bones}
        for pb in arm.pose.bones:
            pb.rotation_mode = "QUATERNION"

    def clear(self):
        for pb in self.arm.pose.bones:
            pb.rotation_quaternion = Quaternion()
            pb.location = Vector()

    def rot(self, bone, axis, deg):
        """Okreni kost oko osi u prostoru lika (X lijevo, Y natrag, Z gore)."""
        q = Quaternion(Vector(axis), math.radians(deg))
        r = self.rest[bone]
        ql = r.inverted() @ q @ r
        pb = self.arm.pose.bones[bone]
        pb.rotation_quaternion = ql @ pb.rotation_quaternion

    def key(self, frame, bones=None, loc=False):
        for pb in self.arm.pose.bones:
            if bones and pb.name not in bones:
                continue
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            if loc and pb.name == "hips":
                pb.keyframe_insert("location", frame=frame)


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
UPPER = ["spine", "chest", "neck", "head", "upper_arm.L", "forearm.L", "hand.L", "upper_arm.R", "forearm.R", "hand.R"]


def arms_down(p, d=38):
    p.rot("upper_arm.L", Y, d)
    p.rot("upper_arm.R", Y, -d)
    p.rot("forearm.L", Y, d * 0.3)
    p.rot("forearm.R", Y, -d * 0.3)


def base(p, P):
    p.clear()
    arms_down(p)
    if P["hunch"]:
        p.rot("spine", X, -6)
        p.rot("head", X, 10)


def point(p, bone, d):
    """Usmjeri kost u smjeru d (prostor lika), zadržavajući položaj zgloba."""
    pb = p.arm.pose.bones[bone]
    bpy.context.view_layer.update()
    M = pb.matrix.copy()
    cur = (M.to_3x3() @ Vector((0, 1, 0))).normalized()
    q = cur.rotation_difference(Vector(d).normalized())
    pb.matrix = Matrix.Translation(M.translation) @ q.to_matrix().to_4x4() @ M.to_3x3().to_4x4()
    bpy.context.view_layer.update()


def arms(p, R, L):
    for b, d in zip(("upper_arm.R", "forearm.R", "hand.R"), R):
        point(p, b, d)
    for b, d in zip(("upper_arm.L", "forearm.L", "hand.L"), L):
        point(p, b, d)


def aim_pose(p, P, recoil=0.0):
    """Puška uz rame, cijev naprijed (-Y). Desna ruka na rukohvatu, lijeva drži cijev."""
    p.rot("spine", Z, -8)
    p.rot("chest", Z, -10 + recoil * 3)
    p.rot("head", Z, 16)
    p.rot("head", X, 8)
    if recoil:
        p.rot("chest", X, recoil * 7)
    r = recoil * 0.25
    arms(p, [(-0.5, -0.35 + r, -0.8), (0.6, -0.75, 0.28 + r), (0, -1, 0.02 + r)],
            [(-0.45, -0.65, -0.6 + r), (-0.55, -0.8, 0.15 + r), (-0.3, -0.9, 0.1)])


def carry_pose(p, P):
    """Puška nisko ispred tijela dok hoda ili trči."""
    arms(p, [(-0.3, -0.1, -0.95), (0.35, -0.85, 0.4), (0.15, -0.8, -0.55)],
            [(-0.3, -0.4, -0.86), (-0.5, -0.82, -0.25), (-0.3, -0.9, -0.2)])


def make_action(arm, name):
    act = bpy.data.actions.new(name)
    arm.animation_data_create()
    arm.animation_data.action = act
    return act


def locomotion(arm, p, P, name, period, thigh, knee, arm_sw, bob, lean):
    act = make_action(arm, name)
    n = 8
    for i in range(n + 1):
        t = i / n
        ph = 2 * math.pi * t
        base(p, P)
        s1 = math.sin(ph)
        p.rot("spine", X, -lean)
        p.rot("thigh.L", X, -thigh * s1)
        p.rot("thigh.R", X, thigh * s1)
        p.rot("shin.L", X, knee * max(0, math.sin(ph + 1.3)) + 5)
        p.rot("shin.R", X, knee * max(0, math.sin(ph + 1.3 + math.pi)) + 5)
        p.rot("foot.L", X, -8 * s1)
        p.rot("foot.R", X, 8 * s1)
        p.rot("upper_arm.L", X, arm_sw * s1)
        p.rot("upper_arm.R", X, -arm_sw * s1)
        p.rot("forearm.L", X, -15 - arm_sw * 0.4)
        p.rot("forearm.R", X, -15 - arm_sw * 0.4)
        p.rot("chest", Z, 6 * s1 * (thigh / 30))
        arm.pose.bones["hips"].location = Vector((0, -abs(math.cos(ph)) * bob, 0))
        p.key(1 + round(t * period * 30), loc=True)
    act.use_fake_user = True
    push(arm, act)


def push(arm, act):
    tr = arm.animation_data.nla_tracks.new()
    tr.name = act.name
    tr.strips.new(act.name, 1, act)
    arm.animation_data.action = None


def build(preset, out):
    P = PRESETS[preset]
    reset()
    J = joints(P)
    M = {"skin": mat("skin", P["skin"], 0.6), "shirt": mat("shirt", P["shirt"]), "pants": mat("pants", P["pants"]),
         "boots": mat("boots", P["boots"], 0.5), "belt": mat("belt", (0.15, 0.09, 0.05), 0.5),
         "eye": mat("eye", (0.03, 0.03, 0.03), 0.2), "brow": mat("brow", (0.45, 0.33, 0.25)),
         "hair": mat("hair", P["hair"] or (0.1, 0.08, 0.06), 0.9), "coat": mat("coat", P["coat"], 0.9),
         "wood": mat("wood", (0.33, 0.18, 0.08), 0.6), "metal": mat("metal", (0.12, 0.12, 0.13), 0.35, 0.8)}
    body = body_mesh(P, J)
    assign_materials(body, {k: M[k] for k in ("skin", "shirt", "pants", "boots", "belt")}, J, P)
    arm = armature(J)
    # tijelo: automatske težine
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    # kaput: automatske težine
    co = coat(P, J)
    co.data.materials.append(M["coat"])
    bpy.ops.object.select_all(action="DESELECT")
    co.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    # glava i dijelovi: kruto na kost head
    hp = head_parts(P, J)
    for o, mk in hp:
        o.data.materials.clear()
        o.data.materials.append(M[mk])
        weight_to_bone(o, "head")
        md = o.modifiers.new("arm", "ARMATURE")
        md.object = arm
        o.parent = arm
    # spoji sve u jedan mesh
    bpy.ops.object.select_all(action="DESELECT")
    for o in [body, co] + [o for o, _ in hp]:
        o.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    body.name = "Body"
    # puška na desnoj ruci, poravnata u pozi ciljanja
    p = Poser(arm)
    base(p, P)
    aim_pose(p, P)
    bpy.context.view_layer.update()
    hand = arm.pose.bones["hand.R"]
    hm = arm.matrix_world @ hand.matrix
    grip = hm @ Vector((0, hand.length * 0.7, 0))
    rf = rifle(M)
    rf.location = grip + Vector((0.0, 0.0, 0.0))
    bpy.context.view_layer.update()
    rf.parent = arm
    rf.parent_type = "BONE"
    rf.parent_bone = "hand.R"
    bpy.context.view_layer.update()
    rf.matrix_world = Matrix.Translation(grip)
    # animacije
    p.clear()
    locomotion(arm, p, P, "walk", 1.0, 28, 35, 22, 0.03, 3)
    locomotion(arm, p, P, "run", 0.66, 45, 75, 40, 0.07, 12)
    act = make_action(arm, "idle")
    for i, fr in enumerate((1, 31, 61)):
        base(p, P)
        p.rot("chest", X, 2 if i == 1 else 0)
        p.rot("upper_arm.L", Y, -2 if i == 1 else 0)
        p.rot("upper_arm.R", Y, 2 if i == 1 else 0)
        p.key(fr)
    push(arm, act)
    act = make_action(arm, "aim")
    for fr in (1, 31):
        base(p, P); aim_pose(p, P); p.key(fr, UPPER)
    push(arm, act)
    act = make_action(arm, "carry")
    for fr in (1, 31):
        base(p, P); carry_pose(p, P); p.key(fr, UPPER)
    push(arm, act)
    act = make_action(arm, "shoot")
    for fr, rc in ((1, 0), (3, 1), (9, 0.3), (15, 0)):
        base(p, P); aim_pose(p, P, rc); p.key(fr, UPPER)
    push(arm, act)
    act = make_action(arm, "reload")
    for fr, k in ((1, 0), (10, 1), (22, 1), (34, 1), (46, 1), (60, 0)):
        base(p, P)
        carry_pose(p, P)
        p.rot("head", X, 20 * k)
        pump = 1 if fr in (22, 46) else 0
        point(p, "forearm.L", (-0.75, -0.55 + 0.35 * pump * k, -0.2 + 0.1 * k))
        p.key(fr, UPPER)
    push(arm, act)
    p.clear()
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_animations=True, export_animation_mode="NLA_TRACKS",
                              export_apply=False, export_yup=True, export_skins=True, export_def_bones=False,
                              export_force_sampling=True, export_frame_range=False)
    print("OK", out)


if __name__ == "__main__":
    build(sys.argv[1], sys.argv[2])
