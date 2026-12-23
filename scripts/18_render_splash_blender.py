"""
18_render_splash_blender.py
---------------------------
Blender로 세 가지를 그린다.
1) splash_{0,1,2}_00..14.png : 물에 들어갈 때 튀는 물방울. 입자 물리(중력, 초기 속도, 무작위)를 Blender가 계산한 결과를 옆에서 찍었다.
2) ball.png : 색 위에 곱해서 입체감을 주는 공 음영.
3) cell.png : 색 위에 곱해서 입체감을 주는 모서리 둥근 칸 음영.
실행: blender -b -P scripts/18_render_splash_blender.py -- web/img/b3d
"""
import bpy, math, sys, os
out = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.engine = "CYCLES"; scn.cycles.samples = 40; scn.cycles.device = "CPU"
scn.render.film_transparent = True; scn.view_settings.view_transform = "Standard"
scn.render.image_settings.file_format = "PNG"; scn.render.image_settings.color_mode = "RGBA"
world = bpy.data.worlds.new("w"); scn.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]; bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 0.22
def mat(name, rgb, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough
    return m
sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 2.2; sun.angle = 0.4
so = bpy.data.objects.new("sun", sun); scn.collection.objects.link(so); so.rotation_euler = (math.radians(50), math.radians(-25), 0)
cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"
co = bpy.data.objects.new("cam", cam); scn.collection.objects.link(co); scn.camera = co
co.rotation_euler = (math.radians(90), 0, 0)

# ---- 2) 공, 3) 칸
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=64, ring_count=32); ball = bpy.context.object; bpy.ops.object.shade_smooth()
ball.data.materials.append(mat("white", (1, 1, 1), 0.3))
cam.ortho_scale = 2.0; co.location = (0, -10, 0); scn.render.resolution_x = scn.render.resolution_y = 128
scn.render.filepath = out + "/ball.png"; bpy.ops.render.render(write_still=True)
ball.hide_render = True
bpy.ops.mesh.primitive_cube_add(size=2.0); cube = bpy.context.object; cube.scale = (1, 0.3, 1)
bv = cube.modifiers.new("b", "BEVEL"); bv.width = 0.22; bv.segments = 8; bpy.ops.object.shade_smooth(); cube.data.materials.append(mat("white2", (1, 1, 1), 0.35))
scn.render.filepath = out + "/cell.png"; bpy.ops.render.render(write_still=True)
cube.hide_render = True

# ---- 1) 물방울: 입자 물리. 씨앗을 바꿔 세 벌을 만들고, 움직임 번짐으로 물줄기처럼 늘인다.
bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=16, ring_count=8, location=(300, 50, 0)); drop = bpy.context.object; bpy.ops.object.shade_smooth()
wm = bpy.data.materials.new("water"); wm.use_nodes = True
nt = wm.node_tree; nt.nodes.clear()
o = nt.nodes.new("ShaderNodeOutputMaterial"); mix = nt.nodes.new("ShaderNodeMixShader"); tr = nt.nodes.new("ShaderNodeBsdfTransparent"); em_ = nt.nodes.new("ShaderNodeEmission")
em_.inputs[0].default_value = (0.86, 0.96, 1.0, 1); em_.inputs[1].default_value = 1.0; mix.inputs[0].default_value = 0.8
nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(em_.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], o.inputs[0])
drop.data.materials.append(wm)
bpy.ops.mesh.primitive_circle_add(radius=0.5, fill_type="NGON", location=(0, 0, 0)); em = bpy.context.object
em.modifiers.new("p", "PARTICLE_SYSTEM"); psys = em.particle_systems[0]; ps = psys.settings
ps.count = 420; ps.frame_start = 1; ps.frame_end = 4; ps.lifetime = 60; ps.emit_from = "FACE"
ps.normal_factor = 3.4; ps.factor_random = 2.0; ps.physics_type = "NEWTON"; ps.mass = 1.0
ps.render_type = "OBJECT"; ps.instance_object = drop; ps.particle_size = 0.03; ps.size_random = 0.9
em.show_instancer_for_render = False
scn.gravity = (0, 0, -9.8); scn.render.fps = 24
scn.render.use_motion_blur = True; scn.render.motion_blur_shutter = 1.6; scn.cycles.samples = 48
cam.ortho_scale = 4.4; co.location = (0, -10, 1.0); scn.render.resolution_x = scn.render.resolution_y = 256
N = 15
for v in range(3):
    psys.seed = 11 + v * 7; ps.normal_factor = 3.0 + v * 0.5; ps.factor_random = 1.7 + v * 0.35
    for f in range(1, 2 * N + 1):
        scn.frame_set(f)
        if f % 2: continue
        scn.render.filepath = out + "/splash_%d_%02d.png" % (v, f // 2 - 1); bpy.ops.render.render(write_still=True)
print("done")
