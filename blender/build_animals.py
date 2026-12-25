"""Builds all six suspects into blender/animals.glb (then `npm run models` shrinks it), plus a line-up picture for checking."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay_kit import *
from animals import CAST

scene.render.engine = "CYCLES"
scene.cycles.samples = 32
scene.world = bpy.data.worlds.new("w")
total = 0
# Name animals after the project folder to preview just those, without exporting
only = sys.argv[sys.argv.index("--") + 2:]
CAST = [m for m in CAST if not only or m.__name__ in only]
for make in CAST:
    before = set(scene.objects)
    root = make()
    root.location = (0, 0, 0)
    new = [o for o in scene.objects if o not in before]
    others = [o for o in scene.objects if o in before and o.type == "MESH"]
    meshes = [o for o in new if o.type == "MESH"]
    # Fuse same-coloured parts that move together
    groups = {}
    for o in meshes:
        groups.setdefault((o.parent.name, o.data.materials[0].name), []).append(o)
    for (parent, material), objs in groups.items():
        if len(objs) > 1:
            join(f"{parent}_{material}", objs)
    bpy.context.view_layer.update()
    meshes = [o for o in scene.objects if o not in before and o.type == "MESH"]
    for o in meshes:
        o.data.calc_loop_triangles()
        if len(o.data.loop_triangles) > 400:
            m = o.modifiers.new("slim", "DECIMATE")
            m.ratio = .5
            apply_all(o)
            finish(o, o.data.materials[0].name, 180)
    bake_ao(meshes, others, .2)
    n = 0
    for o in meshes:
        o.data.calc_loop_triangles()
        n += len(o.data.loop_triangles)
    total += n
    print("ANIMAL", root.name, "meshes", len(meshes), "tris", n)

glb = os.path.join(ROOT, "blender", "animals.glb")
if not only:
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", export_apply=True, export_texcoords=False, export_vertex_color="ACTIVE")

# Line-up
for i, make in enumerate(CAST):
    o = bpy.data.objects[make.__name__]
    o.location = ((i - (len(CAST) - 1) / 2) * .92, 0, 0)
    o.rotation_euler = (0, 0, .12 * (2.5 - i) + .15)
bpy.ops.mesh.primitive_plane_add(size=40)
finish(bpy.context.object, "tile_cream")
for m in MATS.values():
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Roughness"].default_value = min(b.inputs["Roughness"].default_value, .7)
bg = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND") if scene.world.node_tree else None
if bg:
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.85, .93, 1, 1), .8
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy, sun.data.angle, sun.rotation_euler = 3, .3, (.8, .25, .5)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.location, cam.rotation_euler, cam.data.lens = (0, -7.4, 1.35), (math.radians(85.5), 0, 0), 46
scene.collection.objects.link(sun)
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.resolution_x, scene.render.resolution_y = 1800, 640
scene.cycles.samples, scene.cycles.use_denoising = 16, True
scene.view_settings.view_transform = "Standard"
scene.render.filepath = os.path.join(ROOT, "blender", "line-up.png")
for o in scene.objects:
    if "_mood_" in o.name:
        o.hide_render = True
        for c in o.children:
            c.hide_render = True
if only:
    scene.render.resolution_x, cam.location.y = 700, -4.6
    scene.render.filepath = os.path.join(ROOT, "blender", "preview.png")
bpy.ops.render.render(write_still=True)
if only:
    sys.exit()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "animals.blend"))
print("BUILT tris", total, "KB", os.path.getsize(glb) // 1024)
