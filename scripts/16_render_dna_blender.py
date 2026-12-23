"""
16_render_dna_blender.py
------------------------
Blender로 B형 DNA 이중나선 두 바퀴(21염기쌍)와 리보솜 두 소단위를 그려 투명 배경 그림으로 저장한다.
이중나선은 오른나사, 한 바퀴 10.5염기쌍, 염기쌍 간격 0.34 nm, 반지름 1.0 nm. 두 가닥의 각도 차는 2.25 rad(큰 홈과 작은 홈).
가로대(염기쌍)와 뼈대를 따로 그려서, 웹에서 가로대에만 실제 서열의 색을 입힌다.
실행: blender -b -P scripts/16_render_dna_blender.py -- web/img/b3d
"""
import bpy, math, sys
from mathutils import Vector
import os
out = os.path.abspath(sys.argv[sys.argv.index("--") + 1])     # 상대 경로는 Blender가 드라이브 뿌리로 읽는다
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.engine = "CYCLES"; scn.cycles.samples = 64; scn.cycles.device = "CPU"
scn.render.film_transparent = True; scn.view_settings.view_transform = "Standard"
scn.render.image_settings.file_format = "PNG"; scn.render.image_settings.color_mode = "RGBA"
world = bpy.data.worlds.new("w"); scn.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); world.node_tree.nodes["Background"].inputs[1].default_value = 0.22

def mat(name, rgb, rough=0.4):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    return m
def sphere(p, r, m, col):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=p, segments=24, ring_count=12)
    o = bpy.context.object; bpy.ops.object.shade_smooth(); o.data.materials.append(m); col.append(o); return o
def rod(a, b, r, m, col):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, location=(a + b) / 2, vertices=16)
    o = bpy.context.object; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = d.to_track_quat("Z", "Y")
    bpy.ops.object.shade_smooth(); o.data.materials.append(m); col.append(o); return o

P, R, TURN, OFF, N = 0.34, 1.0, 2 * math.pi / 10.5, 2.25, 21
mb, mr = mat("backbone", (0.88, 0.88, 0.88), 0.3), mat("rung", (0.9, 0.9, 0.9), 0.5)
back, rung = [], []
pt = lambda i, off: ((i + 0.5) * P, R * math.cos(i * TURN + off), R * math.sin(i * TURN + off))
for i in range(-N, 2 * N):
    a, b = pt(i, 0), pt(i, OFF)
    sphere(a, 0.17, mb, back); sphere(b, 0.17, mb, back)
    rod(a, pt(i + 1, 0), 0.105, mb, back); rod(b, pt(i + 1, OFF), 0.105, mb, back)
    rod(a, b, 0.12, mr, rung)

sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 2.3; sun.angle = 0.35
so = bpy.data.objects.new("sun", sun); scn.collection.objects.link(so); so.rotation_euler = (math.radians(38), math.radians(-28), 0)
cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"; cam.ortho_scale = N * P
co = bpy.data.objects.new("cam", cam); scn.collection.objects.link(co); scn.camera = co
co.location = (N * P / 2, 0, 10)
scn.render.resolution_x, scn.render.resolution_y = N * 48, 384          # 염기쌍 하나가 48픽셀
def shot(name, hold):
    for o in back + rung: o.is_holdout = o in hold
    scn.render.filepath = out + "/" + name; bpy.ops.render.render(write_still=True)
shot("dna_rung.png", back); shot("dna_back.png", rung)

# ---- 리보솜: 큰 소단위와 작은 소단위. 울퉁불퉁한 덩어리로 그린다.
for o in back + rung: o.hide_render = True
tex = bpy.data.textures.new("lump", "CLOUDS"); tex.noise_scale = 0.75
def blob(r, sc, rgb):
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, subdivisions=5, location=(0, 0, 0))
    o = bpy.context.object; o.scale = sc; bpy.ops.object.shade_smooth()
    d = o.modifiers.new("d", "DISPLACE"); d.texture = tex; d.strength = 0.42; d.texture_coords = "LOCAL"
    o.data.materials.append(mat("m" + str(r), rgb, 0.55)); return o
big, small = blob(1.2, (1.2, 0.95, 1), (0.90, 0.50, 0.02)), blob(0.95, (1.3, 0.62, 1), (0.92, 0.22, 0.16))
cam.ortho_scale = 3.6; co.location = (0, 0, 10); scn.render.resolution_x = scn.render.resolution_y = 512
for o, name in ((big, "ribo_large.png"), (small, "ribo_small.png")):
    big.hide_render = o is not big; small.hide_render = o is not small
    scn.render.filepath = out + "/" + name; bpy.ops.render.render(write_still=True)
print("done")
