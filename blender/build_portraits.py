"""Pictures of the six suspects for the case file, all at the same scale so heights compare.

Run on the built animals: blender -b blender/animals.blend -P blender/build_portraits.py -- <project folder>
"""
import bpy, math, os, sys

ROOT = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
NAMES = ["gerald", "margot", "odette", "bruno", "pip", "colin"]
scene = bpy.context.scene
for o in scene.objects:
    if o.type == "MESH" and o.parent is None:
        o.hide_render = True


def family(o):
    yield o
    for c in o.children:
        yield from family(c)


cam = scene.camera
cam.data.type, cam.data.ortho_scale = "ORTHO", 1.66
cam.location, cam.rotation_euler = (0, -6, .79), (math.radians(90), 0, 0)
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = 380, 520
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.cycles.samples, scene.cycles.use_denoising = 32, True
for name in NAMES:
    for n in NAMES:
        for o in family(bpy.data.objects[n]):
            o.hide_render = n != name or "_mood_" in o.name or (o.parent is not None and "_mood_" in o.parent.name)
    root = bpy.data.objects[name]
    root.location, root.rotation_euler = (0, 0, 0), (0, 0, .22)
    scene.render.filepath = os.path.join(ROOT, "blender", "portraits", name + ".png")
    bpy.ops.render.render(write_still=True)
print("PORTRAITS done")
