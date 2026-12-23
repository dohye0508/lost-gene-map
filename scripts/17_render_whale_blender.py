"""
17_render_whale_blender.py
--------------------------
Blender로 헤엄치는 고래(꼬리를 위아래로 젓는 12장)와 유전자 조각(둥근 육면체)을 그려 투명 배경 그림으로 저장한다.
고래는 특정 종이 아니라 이빨고래를 단순하게 본뜬 모형이다.
실행: blender -b -P scripts/17_render_whale_blender.py -- web/img/b3d
"""
import bpy, bmesh, math, sys, os
out = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.engine = "CYCLES"; scn.cycles.samples = 48; scn.cycles.device = "CPU"
scn.render.film_transparent = True; scn.view_settings.view_transform = "Standard"
scn.render.image_settings.file_format = "PNG"; scn.render.image_settings.color_mode = "RGBA"
world = bpy.data.worlds.new("w"); scn.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.88, 1, 1); world.node_tree.nodes["Background"].inputs[1].default_value = 0.35
def mat(name, rgb, rough=0.4):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    return m
sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 3.0; sun.angle = 0.5
so = bpy.data.objects.new("sun", sun); scn.collection.objects.link(so); so.rotation_euler = (math.radians(-35), math.radians(15), 0)   # 위쪽 앞에서 비춘다
cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"; cam.ortho_scale = 2.6
co = bpy.data.objects.new("cam", cam); scn.collection.objects.link(co); scn.camera = co
co.location = (-0.08, -10, 0); co.rotation_euler = (math.radians(90), 0, 0)          # 옆에서 본다. 머리는 +x, 등은 +z

def part(scale, loc, m, seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=seg, ring_count=24, location=(0, 0, 0))
    o = bpy.context.object; bpy.ops.object.shade_smooth(); o.data.materials.append(m)
    for v in o.data.vertices: v.co.x = v.co.x * scale[0] + loc[0]; v.co.y = v.co.y * scale[1] + loc[1]; v.co.z = v.co.z * scale[2] + loc[2]
    return o
skin, belly, dark = mat("skin", (0.36, 0.58, 0.88), 0.35), mat("belly", (0.92, 0.95, 0.98), 0.4), mat("eye", (0.02, 0.02, 0.03), 0.2)
body = part((1.0, 0.36, 0.36), (0, 0, 0), skin)
for v in body.data.vertices:                         # 머리는 뭉툭하게, 꼬리 쪽은 가늘게. 배는 조금 처지게.
    k = 1 - 0.6 * (-v.co.x) ** 1.4 if v.co.x < 0 else 1 + 0.12 * v.co.x
    v.co.y *= k; v.co.z *= k
    if v.co.z < 0: v.co.z *= 1.12
body.data.materials.append(belly)
for p in body.data.polygons:
    if p.center.z < -0.06 and p.center.x > -0.75: p.material_index = 1
fluke = part((0.20, 0.40, 0.045), (-1.08, 0, 0), skin, 32)
pec = part((0.20, 0.05, 0.10), (0.30, -0.33, -0.20), skin, 24); pec.rotation_euler = (0, math.radians(25), 0)
dorsal = part((0.15, 0.03, 0.14), (-0.12, 0, 0.36), skin, 24)
for v in dorsal.data.vertices: v.co.x -= (v.co.z - 0.36) * 0.9
eye = part((0.034, 0.034, 0.034), (0.70, -0.262, 0.05), dark, 12)
pec2 = part((0.20, 0.05, 0.10), (0.30, 0.33, -0.20), skin, 24); pec2.rotation_euler = (0, math.radians(25), 0)   # 반대쪽 지느러미와 눈. 고래를 돌려 보려면 양쪽이 다 있어야 한다.
eye2 = part((0.034, 0.034, 0.034), (0.70, 0.262, 0.05), dark, 12)
objs = [body, fluke, pec, dorsal, eye, pec2, eye2]
base = {o.name: [v.co.copy() for v in o.data.vertices] for o in objs}
scn.render.resolution_x, scn.render.resolution_y = 416, 208
N = 12
for f in range(N):
    ph = 2 * math.pi * f / N
    for o in objs:
        for v, b in zip(o.data.vertices, base[o.name]):
            u = max(0.0, (0.25 - b.x) / 1.4)          # 몸 뒤쪽일수록 많이 휜다
            v.co.x, v.co.y, v.co.z = b.x, b.y, b.z + 0.34 * u * u * math.sin(ph - u * 1.6)
        o.data.update()
    scn.render.filepath = out + "/whale_%02d.png" % f; bpy.ops.render.render(write_still=True)

# ---- 돌림판: 카메라를 고래 둘레로 15도씩 돌려 가며 찍는다. 0은 오른쪽을 보는 옆모습, 6은 정면, 12는 왼쪽을 보는 옆모습.
for yi in range(13):
    th = math.radians(15 * yi)
    co.location = (-0.08 * math.cos(th) + 10 * math.sin(th), -0.08 * math.sin(th) - 10 * math.cos(th), 0); co.rotation_euler = (math.radians(90), 0, th)
    so.rotation_euler = (math.radians(-35), math.radians(15), th)
    for f in range(6):
        ph = 2 * math.pi * f / 6
        for o in objs:
            for v, b in zip(o.data.vertices, base[o.name]):
                u = max(0.0, (0.25 - b.x) / 1.4)
                v.co.x, v.co.y, v.co.z = b.x, b.y, b.z + 0.34 * u * u * math.sin(ph - u * 1.6)
            o.data.update()
        scn.render.filepath = out + "/whale_t%02d_%02d.png" % (yi, f); bpy.ops.render.render(write_still=True)
co.location = (-0.08, -10, 0); co.rotation_euler = (math.radians(90), 0, 0); so.rotation_euler = (math.radians(-35), math.radians(15), 0)

# ---- 유전자 조각: 모서리가 둥근 육면체
for o in objs: o.hide_render = True
bpy.ops.mesh.primitive_cube_add(size=1.0); cube = bpy.context.object
bv = cube.modifiers.new("b", "BEVEL"); bv.width = 0.14; bv.segments = 6; bpy.ops.object.shade_smooth()
cube.data.materials.append(mat("tile", (0.93, 0.93, 0.95), 0.25)); cube.rotation_euler = (math.radians(20), math.radians(-12), math.radians(28))
cam.ortho_scale = 1.9; co.location = (0, -10, 0); scn.render.resolution_x = scn.render.resolution_y = 160
world.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
scn.render.filepath = out + "/tile.png"; bpy.ops.render.render(write_still=True)
print("done")
