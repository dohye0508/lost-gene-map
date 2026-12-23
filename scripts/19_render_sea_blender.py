"""
19_render_sea_blender.py
------------------------
결과 분석 화면에 쓰는 바닷속 그림을 Blender로 그린다. 모두 투명 배경 그림이다.
  jelly 해파리, seal 물범, land 네발 동물, fish 물고기, gene_ok/gene_bad 이중 나선 조각, qmark 물음표, kelp 해초,
  rock_far/rock_near 바닥 바위. 바위는 어두운 판(_dark)과 빛을 받은 판(_lit)을 따로 그려 화면에서 조명으로 섞는다.
모형은 특정 종을 본뜬 것이 아니라 단순하게 만든 것이다.
실행: blender -b -P scripts/19_render_sea_blender.py -- web/img/b3d
"""
import bpy, math, sys, os, random
from mathutils import noise, Vector
out = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.engine = "CYCLES"; scn.cycles.samples = 40; scn.cycles.device = "CPU"
scn.render.film_transparent = True; scn.view_settings.view_transform = "Standard"
scn.render.image_settings.file_format = "PNG"; scn.render.image_settings.color_mode = "RGBA"
world = bpy.data.worlds.new("w"); scn.world = world; world.use_nodes = True
BG = world.node_tree.nodes["Background"]; BG.inputs[0].default_value = (0.75, 0.88, 1, 1); BG.inputs[1].default_value = 0.4
def mat(name, rgb, rough=0.4, emit=0.0, alpha=1.0, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal; b.inputs["Alpha"].default_value = alpha
    if emit:
        for k in ("Emission Color", "Emission"):
            if k in b.inputs: b.inputs[k].default_value = (*rgb, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m
sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 3.2; sun.angle = 0.5
so = bpy.data.objects.new("sun", sun); scn.collection.objects.link(so); so.rotation_euler = (math.radians(-35), math.radians(15), 0)
rim = bpy.data.lights.new("rim", "SUN"); rim.energy = 1.6; rim.color = (0.6, 0.85, 1)
ro = bpy.data.objects.new("rim", rim); scn.collection.objects.link(ro); ro.rotation_euler = (math.radians(120), math.radians(-30), 0)   # 뒤에서 오는 테두리 빛
cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"
co = bpy.data.objects.new("cam", cam); scn.collection.objects.link(co); scn.camera = co
co.location = (0, -20, 0); co.rotation_euler = (math.radians(90), 0, 0)
def view(scale, w, h, cx=0, cz=0): cam.ortho_scale = scale; scn.render.resolution_x, scn.render.resolution_y = w, h; co.location = (cx, -20, cz)
def part(scale, loc, m, seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=seg, ring_count=max(8, seg // 2), location=(0, 0, 0))
    o = bpy.context.object; bpy.ops.object.shade_smooth(); o.data.materials.append(m)
    for v in o.data.vertices: v.co.x = v.co.x * scale[0] + loc[0]; v.co.y = v.co.y * scale[1] + loc[1]; v.co.z = v.co.z * scale[2] + loc[2]
    return o
def tube(pts, r, m):
    c = bpy.data.curves.new("c", "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 3
    s = c.splines.new("POLY"); s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    o = bpy.data.objects.new("c", c); scn.collection.objects.link(o); o.data.materials.append(m); return o
def setpts(o, pts):
    for p, q in zip(o.data.splines[0].points, pts): p.co = (*q, 1)
def clear():
    for o in list(scn.collection.objects):
        if o.type in ("MESH", "CURVE", "FONT", "EMPTY"): bpy.data.objects.remove(o, do_unlink=True)
def shot(name): scn.render.filepath = out + "/" + name + ".png"; bpy.ops.render.render(write_still=True)
def bend(objs, base, f, N, amp=0.3, x0=0.25):
    ph = 2 * math.pi * f / N
    for o in objs:
        for v, b in zip(o.data.vertices, base[o.name]):
            u = max(0.0, (x0 - b.x) / 1.4); v.co.x, v.co.y, v.co.z = b.x, b.y, b.z + amp * u * u * math.sin(ph - u * 1.6)
        o.data.update()
snap = lambda objs: {o.name: [v.co.copy() for v in o.data.vertices] for o in objs}

# ---- 해파리: 갓이 오므라졌다 펴지고 촉수가 흔들린다
view(2.6, 240, 312, 0, -0.35)
jm, jt = mat("jelly", (1.0, 0.55, 0.8), 0.25, 0.55, 0.82), mat("jellyT", (1.0, 0.75, 0.9), 0.3, 0.8, 0.9)
dome = part((0.62, 0.62, 0.5), (0, 0, 0.3), jm, 40)
for v in dome.data.vertices:
    if v.co.z < 0.3: v.co.z = 0.3 - (0.3 - v.co.z) * 0.25
db = snap([dome]); tents = [tube([(0, 0, 0)] * 10, 0.022 + 0.012 * (i % 2), jt) for i in range(9)]
for f in range(12):
    ph = 2 * math.pi * f / 12; sq = 1 + 0.13 * math.sin(ph)
    for v, b in zip(dome.data.vertices, db[dome.name]): v.co.x, v.co.y, v.co.z = b.x * sq, b.y * sq, 0.3 + (b.z - 0.3) / sq
    dome.data.update()
    for i, t in enumerate(tents):
        a = i * 2.39996; r = 0.36 * sq * (0.45 + 0.55 * ((i * 37) % 10) / 10); L = 1.1 + 0.5 * ((i * 53) % 10) / 10
        setpts(t, [(math.cos(a) * r + 0.10 * math.sin(ph - k * 0.8 + i) * k / 4, math.sin(a) * r, 0.26 - L * k / 9) for k in range(10)])
    shot("jelly_%02d" % f)
clear()

# ---- 물범
view(2.6, 320, 160)
sk, sb, dk = mat("seal", (0.5, 0.48, 0.47), 0.4), mat("sealB", (0.86, 0.84, 0.8), 0.45), mat("eye", (0.02, 0.02, 0.03), 0.2)
body = part((1.0, 0.36, 0.34), (0, 0, 0), sk, 48)
for v in body.data.vertices:
    k = 1 - 0.75 * (-v.co.x) ** 1.3 if v.co.x < 0 else 1 - 0.25 * v.co.x ** 3
    v.co.y *= k; v.co.z *= k
body.data.materials.append(sb)
for p in body.data.polygons:
    if p.center.z < -0.08: p.material_index = 1
head = part((0.25, 0.23, 0.22), (0.86, 0, 0.06), sk); nose = part((0.09, 0.11, 0.08), (1.08, 0, 0.02), sb, 16); eye = part((0.032, 0.032, 0.032), (0.95, -0.2, 0.12), dk, 12)
flip = part((0.24, 0.045, 0.1), (0.3, -0.32, -0.2), sk, 24); hind = part((0.26, 0.2, 0.04), (-1.1, 0, 0), sk, 24)
O = [body, head, nose, eye, flip, hind]; B = snap(O)
for f in range(8): bend(O, B, f, 8, 0.3); shot("seal_%02d" % f)
clear()

# ---- 네발 동물: 제자리에서 걷는다
view(2.4, 240, 200, 0.05, -0.1)
lm, ld = mat("land", (0.86, 0.66, 0.36), 0.55), mat("landD", (0.55, 0.38, 0.2), 0.55)
part((0.62, 0.3, 0.32), (0, 0, 0.1), lm, 40); part((0.25, 0.22, 0.23), (0.68, 0, 0.36), lm); part((0.13, 0.12, 0.11), (0.9, 0, 0.3), ld, 16)
part((0.07, 0.03, 0.12), (0.62, -0.14, 0.6), ld, 12); part((0.07, 0.03, 0.12), (0.62, 0.14, 0.6), ld, 12); part((0.03, 0.03, 0.03), (0.8, -0.18, 0.42), dk, 12)
part((0.05, 0.05, 0.22), (-0.66, 0, 0.26), ld, 12)
legs = [part((0.085, 0.085, 0.34), (x, y, -0.36), ld if y > 0 else lm, 16) for x in (0.38, -0.38) for y in (-0.16, 0.16)]
LB = snap(legs)
for f in range(8):
    for i, o in enumerate(legs):
        s = math.sin(2 * math.pi * f / 8 + (0 if i in (0, 3) else math.pi)) * 0.5
        for v, b in zip(o.data.vertices, LB[o.name]): v.co.x = b.x + s * max(0.0, -0.05 - b.z) * 0.9; v.co.y = b.y; v.co.z = b.z
        o.data.update()
    shot("land_%02d" % f)
clear()

# ---- 작은 물고기
view(2.4, 144, 72)
fm, ff = mat("fish", (0.95, 0.72, 0.35), 0.25, 0, 1, 0.3), mat("fishF", (1.0, 0.5, 0.3), 0.4)
fb = part((0.8, 0.16, 0.3), (0.1, 0, 0), fm)
for v in fb.data.vertices:
    if v.co.x < 0: k = 1 - 0.7 * (-(v.co.x - 0.1) / 0.9) ** 1.2 if v.co.x < 0.1 else 1; v.co.z *= max(0.15, k); v.co.y *= max(0.15, k)
tail = part((0.18, 0.03, 0.3), (-0.82, 0, 0), ff, 16); fe = part((0.04, 0.04, 0.04), (0.62, -0.14, 0.07), dk, 10); fin = part((0.2, 0.03, 0.12), (0.05, 0, 0.3), ff, 12)
O = [fb, tail, fe, fin]; B = snap(O)
for f in range(8):
    ph = 2 * math.pi * f / 8
    for o in O:
        for v, b in zip(o.data.vertices, B[o.name]): u = max(0.0, (0.3 - b.x) / 1.2); v.co.x, v.co.z = b.x, b.z; v.co.y = b.y + 0.3 * u * u * math.sin(ph - u * 2)
        o.data.update()
    # 옆에서 보면 좌우 흔들림이 안 보이므로 조금 비스듬히 본다
    co.location = (-6, -19, 0); co.rotation_euler = (math.radians(90), 0, math.radians(-17.5)); shot("fish_%02d" % f)
co.location = (0, -20, 0); co.rotation_euler = (math.radians(90), 0, 0); clear()

# ---- 유전자 조각: 짧은 이중 나선. 멀쩡한 것과 가운데가 끊긴 것. 축을 따라 돈다
view(2.3, 176, 176)
def helix(bad, rot):
    bk = mat("bk", (0.95, 0.35, 0.3) if bad else (0.85, 0.93, 1.0), 0.25); cols = [(1, 0.82, 0.25), (0.3, 0.85, 0.95), (0.95, 0.45, 0.7), (0.45, 0.9, 0.55)]
    n = 9
    for i in range(n):
        if bad and i == 4: continue
        x = (i - (n - 1) / 2) * 0.2; a = rot + i * 0.62; tilt = (0.2 * (1 if i > 4 else -1)) if bad else 0; dz = (-0.1 * abs(i - 4) / 4 + 0.05) if bad else 0
        p = [Vector((x, math.cos(a + s) * 0.34, math.sin(a + s) * 0.34)) for s in (0, math.pi)]
        for q in p:
            q.z += dz + tilt * x * 0.9
            part((0.085, 0.085, 0.085), tuple(q), bk, 16)
        rm = mat("r", (0.35, 0.12, 0.12) if bad else cols[i % 4], 0.35)
        tube([tuple(p[0]), tuple(p[1])], 0.035, rm)
        if i < n - 1 and not (bad and i in (3, 4)):
            a2 = rot + (i + 1) * 0.62; x2 = x + 0.2; t2 = (0.2 * (1 if i + 1 > 4 else -1)) if bad else 0; dz2 = (-0.1 * abs(i + 1 - 4) / 4 + 0.05) if bad else 0
            for s in (0, math.pi):
                tube([(x, math.cos(a + s) * 0.34, math.sin(a + s) * 0.34 + dz + tilt * x * 0.9), (x2, math.cos(a2 + s) * 0.34, math.sin(a2 + s) * 0.34 + dz2 + t2 * x2 * 0.9)], 0.05, bk)
for bad in (0, 1):
    for f in range(8):
        helix(bad, 2 * math.pi * f / 8 / 1); shot(("gene_bad_%02d" if bad else "gene_ok_%02d") % f); clear()

# ---- 금빛 물음표
view(2.3, 176, 200)
gm = mat("gold", (1.0, 0.72, 0.18), 0.28, 0.12, 1, 0.55)
bpy.ops.object.text_add(location=(0, 0, 0)); t = bpy.context.object; t.data.body = "?"; t.data.extrude = 0.16; t.data.bevel_depth = 0.035; t.data.bevel_resolution = 3
t.data.align_x = "CENTER"; t.data.align_y = "CENTER"; t.data.size = 2.2; t.data.materials.append(gm)
e = bpy.data.objects.new("e", None); scn.collection.objects.link(e); t.parent = e; t.rotation_euler = (math.radians(90), 0, 0)
for f in range(12): e.rotation_euler = (0, 0, math.radians(-50 + 100 * (0.5 - 0.5 * math.cos(2 * math.pi * f / 12)))); shot("qmark_%02d" % f)
clear()

# ---- 해초: 띠 모양 줄기가 물결에 흔들린다
view(4.2, 220, 420, 0, 2.0)
km = [mat("kelp%d" % i, c, 0.5, 0.05) for i, c in enumerate([(0.1, 0.42, 0.25), (0.16, 0.5, 0.2), (0.07, 0.33, 0.28)])]
ks = []
for i in range(5):
    o = tube([(0, 0, 0)] * 14, 0.02, km[i % 3]); o.data.extrude = 0.08 + 0.03 * (i % 2); ks.append(o)
for f in range(12):
    ph = 2 * math.pi * f / 12
    for i, o in enumerate(ks):
        x0 = (i - 2) * 0.32; L = 2.6 + 1.2 * ((i * 7) % 5) / 5
        setpts(o, [(x0 + 0.22 * math.sin(ph + k * 0.45 + i * 1.3) * (k / 13) ** 1.3 + 0.1 * math.sin(k * 0.9 + i), 0.15 * i, L * k / 13) for k in range(14)])
    shot("kelp_%02d" % f)
clear()

# ---- 바닥 바위: 먼 층과 가까운 층. 어두운 판과 빛을 받은 판
def rocks(seed, tint):
    random.seed(seed); rm = [mat("rock%d" % i, c, 0.85) for i, c in enumerate(tint)]
    for i in range(16):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1, location=(0, 0, 0)); o = bpy.context.object; bpy.ops.object.shade_smooth()
        sx, sz = random.uniform(0.9, 2.3), random.uniform(0.5, 1.7); ox = -8.6 + i * 1.15 + random.uniform(-0.4, 0.4); oy = random.uniform(-1, 1.5)
        for v in o.data.vertices:
            d = noise.noise(Vector((v.co.x * 1.6 + i * 7 + seed, v.co.y * 1.6, v.co.z * 1.6))) * 0.38 + noise.noise(Vector((v.co.x * 5 + i, v.co.y * 5, v.co.z * 5 + seed))) * 0.08
            k = 1 + d; v.co.x = v.co.x * k * sx + ox; v.co.y = v.co.y * k * 1.2 + oy; v.co.z = v.co.z * k * sz - 0.35
        o.data.materials.append(rm[i % len(rm)])
    cm = [mat("coral%d" % i, c, 0.5, 0.08) for i, c in enumerate([(0.95, 0.4, 0.45), (1.0, 0.62, 0.25), (0.75, 0.45, 0.9), (0.35, 0.8, 0.75)])]
    for i in range(11):                                      # 산호: 가지가 갈라져 올라간다
        bx = random.uniform(-8, 8); bz = random.uniform(0.1, 0.7); m = cm[i % 4]
        for j in range(random.randint(3, 6)):
            a = random.uniform(-0.9, 0.9); L = random.uniform(0.35, 0.8); p1 = (bx + math.sin(a) * L, -1.4 + random.uniform(-0.3, 0.3), bz + math.cos(a) * L)
            tube([(bx, -1.4, bz - 0.3), ((bx + p1[0]) / 2 + random.uniform(-0.08, 0.08), -1.4, (bz + p1[2]) / 2), p1], random.uniform(0.045, 0.08), m)
            part((0.09, 0.09, 0.09), p1, m, 12)
for name, seed, tint in (("rock_far", 3, [(0.2, 0.3, 0.42), (0.16, 0.26, 0.4)]), ("rock_near", 11, [(0.3, 0.28, 0.3), (0.24, 0.26, 0.32), (0.34, 0.3, 0.26)])):
    rocks(seed, tint); view(16, 1600, 300, 0, 0.75); scn.cycles.samples = 48
    sun.energy = 0.0; rim.energy = 0.5; BG.inputs[1].default_value = 0.22; shot(name + "_dark")
    sun.energy = 4.5; sun.color = (1, 0.9, 0.7); rim.energy = 1.2; BG.inputs[1].default_value = 0.4; shot(name + "_lit")
    sun.color = (1, 1, 1); sun.energy = 3.2; rim.energy = 1.6; clear()
print("DONE")
