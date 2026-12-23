"""
20_render_qmark_blender.py
------------------------
금빛 물음표만 다시 그린다. 옆으로 많이 돌면 느낌표처럼 보여서 조금만 돌린다.
  jelly 해파리, seal 물범, land 네발 동물, fish 물고기, gene_ok/gene_bad 이중 나선 조각, qmark 물음표, kelp 해초,
  rock_far/rock_near 바닥 바위. 바위는 어두운 판(_dark)과 빛을 받은 판(_lit)을 따로 그려 화면에서 조명으로 섞는다.
모형은 특정 종을 본뜬 것이 아니라 단순하게 만든 것이다.
실행: blender -b -P scripts/20_render_qmark_blender.py -- web/img/b3d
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

# ---- 빨간 물음표: 글꼴의 물음표는 갈고리가 약해서, 둥근 갈고리를 관으로 직접 만든다
view(2.6, 176, 200)
gm = mat("red", (0.92, 0.1, 0.1), 0.25, 0.15, 1, 0.2)
pts = []
for i in range(25):                                   # 왼쪽 위에서 시작해 시계 방향으로 4분의 3바퀴
    a = math.radians(170 - 250 * i / 24); pts.append((math.cos(a) * 0.46, 0, 0.5 + math.sin(a) * 0.46))
pts += [(0.06, 0, 0.0), (0.0, 0, -0.12), (0.0, 0, -0.36)]
hook = tube(pts, 0.14, gm); hook.data.use_fill_caps = True; hook.data.bevel_resolution = 6
for sp in hook.data.splines: sp.use_smooth = True
c1 = part((0.14, 0.14, 0.14), pts[0], gm, 16); c2 = part((0.14, 0.14, 0.14), pts[-1], gm, 16); dot = part((0.19, 0.19, 0.19), (0, 0, -0.8), gm, 24)
e = bpy.data.objects.new("e", None); scn.collection.objects.link(e)
for o in (hook, c1, c2, dot): o.parent = e
for f in range(12): e.rotation_euler = (0, 0, math.radians(-22 + 44 * (0.5 - 0.5 * math.cos(2 * math.pi * f / 12)))); shot("qmark_%02d" % f)
print("DONE")
