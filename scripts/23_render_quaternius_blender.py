"""
23_render_quaternius_blender.py
-------------------------------
Quaternius의 LowPoly Animated Animals(CC0, https://quaternius.itch.io/lowpoly-animated-animals)에 들어 있는
걷기 동작을 옆에서 본 그림 24장으로 그린다. 모형과 동작은 그대로 쓰고 조명과 카메라만 맞춘다.
실행: blender -b --disable-autoexec -P scripts/23_render_quaternius_blender.py -- assets/quaternius web/img/b3d
"""
import bpy, math, sys, os
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]; src, out = os.path.abspath(a[0]), os.path.abspath(a[1])
N = 24   # 동작 전체를 똑같은 간격으로 나눈다
for name in (a[2:] or ["Cow", "Horse", "Zebra", "Pig", "Sheep", "Llama", "Pug"]):   # 돼지, 양, 라마, 퍼그는 FBX에 걷기가 빠져 있어 묶음의 .blend에서 읽는다
    bpy.ops.wm.read_factory_settings(use_empty=True); scn = bpy.context.scene
    scn.render.engine = "CYCLES"; scn.cycles.samples = 32; scn.cycles.device = "CPU"; scn.cycles.use_denoising = False
    scn.render.film_transparent = True; scn.view_settings.view_transform = "Standard"
    scn.render.image_settings.file_format = "PNG"; scn.render.image_settings.color_mode = "RGBA"
    w = bpy.data.worlds.new("w"); scn.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.8, 0.9, 1, 1); bg.inputs[1].default_value = 0.55
    bl = os.path.join(src, "blends", name + ".blend")
    if os.path.exists(bl):
        with bpy.data.libraries.load(bl) as (frm, to): to.objects = list(frm.objects); to.actions = list(frm.actions)
        for o in to.objects:
            if o and o.type in ("MESH", "ARMATURE"): scn.collection.objects.link(o)
    else: bpy.ops.import_scene.fbx(filepath=os.path.join(src, name + ".fbx"))
    arm = next((o for o in scn.objects if o.type == "ARMATURE"), None); meshes = [o for o in scn.objects if o.type == "MESH"]
    for m in bpy.data.materials:                      # 가져온 재질의 투명도가 0으로 들어오는 경우가 있어 불투명으로 맞춘다
        if m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED":
                    al = n.inputs["Alpha"]
                    for l in list(al.links): m.node_tree.links.remove(l)
                    al.default_value = 1.0
            print("MAT", name, m.name)
    acts = [x.name for x in bpy.data.actions]; print("ACTIONS", name, acts)
    walk = next((x for x in bpy.data.actions if x.name.lower().endswith("walk")), None)
    if arm and walk:
        if not arm.animation_data: arm.animation_data_create()
        arm.animation_data.action = walk
        try:
            if getattr(walk, "slots", None) and len(walk.slots): arm.animation_data.action_slot = walk.slots[0]
        except Exception as e: print("slot", e)
    f0, f1 = (walk.frame_range if walk else (1, 1)); print("RANGE", name, f0, f1, scn.render.fps)
    if arm and walk:                                  # 동작 뒤쪽에 멈춰 서 있는 구간이 붙어 있으면 잘라 낸다
        def pose(f):
            scn.frame_set(f); bpy.context.view_layer.update(); return [c for pb in arm.pose.bones for c in pb.matrix.translation]
        P = {f: pose(f) for f in range(int(f0), int(f1) + 1)}; dist = lambda a, b: max(abs(x - y) for x, y in zip(a, b))
        L = int(f1)
        while L > int(f0) + 4 and dist(P[L - 1], P[int(f1)]) < 1e-4: L -= 1
        # 처음 자세로 돌아오는 가장 이른 프레임을 한 걸음 주기로 삼는다
        ref = P[int(f0)]; span = max(dist(P[f], ref) for f in P) or 1
        per = next((f for f in range(int(f0) + 6, L + 1) if dist(P[f], ref) < span * 0.04), L)
        print("CYCLE", name, "moving until", L, "period ends", per); f1 = float(per)
    scn.frame_set(int(f0)); bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for o in meshes:
        ev = o.evaluated_get(dg); me = ev.to_mesh(); pts += [ev.matrix_world @ v.co for v in me.vertices]; ev.to_mesh_clear()
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    c = (mn + mx) / 2; size = mx - mn; print("BBOX", name, tuple(round(v, 2) for v in size))
    along_y = size.y > size.x                          # 몸이 y축으로 길면 옆에서 보려고 x쪽에서 본다
    span = max(size.y if along_y else size.x, size.z) * 1.25
    cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"; cam.ortho_scale = span; co = bpy.data.objects.new("cam", cam); scn.collection.objects.link(co); scn.camera = co
    if along_y: co.location = (c.x + 50, c.y, c.z); co.rotation_euler = (math.radians(90), 0, math.radians(90))
    else: co.location = (c.x, c.y - 50, c.z); co.rotation_euler = (math.radians(90), 0, 0)
    cam.clip_end = 500
    for nm, e, rot, col in (("sun", 3.4, (-35, 15, 0), (1, 1, 1)), ("rim", 1.5, (120, -30, 0), (0.6, 0.85, 1))):
        L = bpy.data.lights.new(nm, "SUN"); L.energy = e; L.color = col; lo = bpy.data.objects.new(nm, L); scn.collection.objects.link(lo)
        r = [math.radians(v) for v in rot]; lo.rotation_euler = (r[0], r[1], r[2] + (math.radians(90) if along_y else 0))
    scn.render.resolution_x, scn.render.resolution_y = 260, 260
    for i in range(N):
        ff = f0 + (f1 - f0) * i / N; scn.frame_set(int(ff), subframe=ff - int(ff)); scn.render.filepath = os.path.join(out, "q_%s_%02d.png" % (name.lower(), i)); bpy.ops.render.render(write_still=True)
print("DONE")
