"""
22_render_land_blender.py
------------------------
육상 포유류를 대표하는 코끼리 모형을 다시 그린다. 걷는 8장.
  jelly 해파리, seal 물범, land 네발 동물, fish 물고기, gene_ok/gene_bad 이중 나선 조각, qmark 물음표, kelp 해초,
  rock_far/rock_near 바닥 바위. 바위는 어두운 판(_dark)과 빛을 받은 판(_lit)을 따로 그려 화면에서 조명으로 섞는다.
모형은 특정 종을 본뜬 것이 아니라 단순하게 만든 것이다.
실행: blender -b -P scripts/22_render_land_blender.py -- web/img/b3d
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

# ---- 코끼리: 몸통, 머리, 큰 귀, 코, 엄니, 굵은 다리. 제자리에서 걷고 코와 귀가 흔들린다
scn.cycles.samples = 64; scn.cycles.use_denoising = False
view(3.0, 300, 240, 0.12, -0.02)
sk, sd, iv, dk = mat("el", (0.62, 0.6, 0.66), 0.6), mat("elD", (0.46, 0.44, 0.52), 0.6), mat("ivory", (0.98, 0.95, 0.85), 0.3), mat("eye", (0.02, 0.02, 0.03), 0.2)
pk = mat("earIn", (0.86, 0.66, 0.7), 0.6)
def sub(o, lv=2):
    m = o.modifiers.new("s", "SUBSURF"); m.levels = lv; m.render_levels = lv
bodyo = part((0.78, 0.5, 0.56), (-0.1, 0, 0.12), sk, 48)
for v in bodyo.data.vertices:
    if v.co.x < -0.1: v.co.z -= 0.10 * ((-0.1 - v.co.x) / 0.78) ** 2          # 엉덩이는 조금 처진다
heado = part((0.42, 0.4, 0.44), (0.72, 0, 0.42), sk, 40)
brow = part((0.2, 0.3, 0.16), (0.78, 0, 0.74), sk, 24)
eyes = [part((0.04, 0.04, 0.045), (0.98, -0.3, 0.5), dk, 12)]
tusk = [tube([(0.92 + 0.38 * k / 8, y * (1 + 0.15 * k / 8), 0.2 - 0.2 * math.sin(k / 8 * 2.2) + 0.1 * (k / 8) ** 2) for k in range(9)], 0.045, iv) for y in (-0.2, 0.2)]
for t in tusk:
    t.data.use_fill_caps = True; t.data.bevel_resolution = 5; t.data.splines[0].use_smooth = True
    for i, p in enumerate(t.data.splines[0].points): p.radius = 1.0 - 0.09 * i
tail = tube([(-0.84, 0, 0.3), (-0.98, 0, 0.1), (-1.0, 0, -0.2)], 0.03, sd); tuft = part((0.05, 0.05, 0.08), (-1.0, 0, -0.26), sd, 12)
legs = [part((0.17, 0.17, 0.5), (x, y, -0.52), sk if y < 0 else sd, 24) for x in (0.36, -0.5) for y in (-0.26, 0.26)]
for o in legs:
    for v in o.data.vertices:
        if v.co.z < -0.8: v.co.z = -0.8 - (-0.8 - v.co.z) * 0.25; v.co.x *= 1.0                     # 발바닥은 평평하게
toes = [part((0.05, 0.03, 0.04), (x + 0.12 + dx, -0.4, -0.94), iv, 8) for x in (0.36, -0.5) for dx in (-0.07, 0.0, 0.07)]
LB = snap(legs)
ear = part((0.36, 0.05, 0.46), (0.42, -0.42, 0.46), sd, 32); ear2 = part((0.36, 0.05, 0.46), (0.42, 0.42, 0.46), sd, 32)
earin = part((0.27, 0.03, 0.36), (0.42, -0.46, 0.45), pk, 24)
EB = snap([ear, earin])
trunk = tube([(0, 0, 0)] * 9, 0.13, sk); trunk.data.use_fill_caps = True; trunk.data.bevel_resolution = 6; trunk.data.splines[0].use_smooth = True
for i, p in enumerate(trunk.data.splines[0].points): p.radius = 1.0 - 0.07 * i
for f in range(8):
    ph = 2 * math.pi * f / 8
    for i, o in enumerate(legs):
        s = math.sin(ph + (0 if i in (0, 3) else math.pi)) * 0.42
        for v, b in zip(o.data.vertices, LB[o.name]): v.co.x = b.x + s * max(0.0, -0.1 - b.z) * 0.8; v.co.y = b.y; v.co.z = b.z + max(0.0, s) * max(0.0, -0.4 - b.z) * 0.2
        o.data.update()
    for o in (ear, earin):
        for v, b in zip(o.data.vertices, EB[o.name]): v.co.x = b.x; v.co.z = b.z; v.co.y = b.y - 0.10 * (0.5 + 0.5 * math.sin(ph)) * max(0.0, 0.6 - b.x) * 2
        o.data.update()
    sw = 0.12 * math.sin(ph)
    setpts(trunk, [(1.02 + 0.03 * k + sw * (k / 8) ** 2 + (0.16 * ((k - 5) / 3) ** 2 if k > 5 else 0), -0.02, 0.36 - 0.15 * k + (0.05 * (k - 6) if k > 6 else 0)) for k in range(9)])
    for i, p in enumerate(trunk.data.splines[0].points): p.radius = 1.0 - 0.07 * i
    for i, o in enumerate(toes): o.hide_render = True
    shot("land_%02d" % f)
print("DONE")
