"""The instant photo from The Good Teapot: who was really upstairs for the film.

Run: blender -b --factory-startup -P blender/build_photo_film_night.py -- <project folder>
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay_kit import *
import animals


def place(make, x, y, z, turn):
    root = make()
    bpy.context.view_layer.update()
    root.location, root.rotation_euler = (x, y, z), (0, 0, turn)
    return root


def family(o):
    yield o
    for c in o.children:
        yield from family(c)


PALETTE.update({"sofa": "5F9EA8", "sofa_dark": "4F8992", "rugx": "D77F86", "wallx": "E9C27A", "floorx": "B9794A", "cushion": "E2604A", "bowlx": "FFFAF0", "popx": "FFF0C2"})
# Sofa
box("seat", (0, .12, .20), (1.75, .75, .26), "sofa", .09)
box("back", (0, .47, .52), (1.85, .22, .72), "sofa_dark", .09)
for s in (-1, 1):
    box("armrest", (s * .95, .12, .32), (.20, .80, .46), "sofa_dark", .09)
place(animals.margot, -.40, .02, .30, .10)
place(animals.odette, .42, .05, .30, -.12)
g = place(animals.gerald, -.03, .80, .42, .0)
for o in family(g):
    if "puddle" in o.name:
        o.hide_render = True
place(animals.pip, -1.12, -.48, 0, .35)
# Popcorn, with Pip in charge of it
lathe("bowl", (-.72, -.62, 0), [(0, 0), (.10, 0), (.19, .15), (.175, .15), (.09, .02), (0, .02)], "bowlx", 32)
for i in range(60):
    a, r = i * 2.4, .15 * math.sqrt(i / 60)
    ball("pop", (-.72 + math.cos(a) * r, -.62 + math.sin(a) * r, .15 + .045 * (1 - i / 60) + (i % 3) * .008), .021, "popx", seg=8, dent=.004)
# The cushion at the back, on its own little bench, with nobody on it
box("bench", (1.28, 1.02, .42), (.72, .5, .84), "floorx", .05)
meld("cushion", [ball("c", (1.28, .98, .93), (.29, .25, .10), "cushion"), ball("c", (1.28, .98, .97), (.20, .17, .09), "cushion")], "cushion", voxel=.012, smooth=6, tris=2500)
ball("button", (1.28, .90, 1.045), (.026, .026, .014), "trim", seg=14)
# Room
box("floor", (0, 0, -.06), (7, 6, .1), "floorx", .01, 0, 0)
box("wall", (0, 1.75, 1.5), (7, .1, 3.6), "wallx", .01, 6, .01)
lathe("rug", (-.1, -.55, 0), [(0, 0), (1.35, 0), (1.35, .012), (0, .014)], "rugx", 56)

scene.render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.use_denoising = 64, True
scene.world = bpy.data.worlds.new("w")
bg = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value, bg.inputs[1].default_value = (.55, .65, 1, 1), .28


def lamp(name, kind, at, energy, colour, size, aim=(0, .3, .8)):
    d = bpy.data.lights.new(name, kind)
    d.energy, d.color = energy, colour
    if kind == "AREA":
        d.size = size
    o = bpy.data.objects.new(name, d)
    o.location = at
    o.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)


# Light from the film, a camera flash, and a lamp over the back row
lamp("film", "AREA", (-.6, -3.2, 1.1), 55, (.62, .78, 1), 1.6)
lamp("flash", "AREA", (.3, -3.6, 1.9), 70, (1, .93, .82), .5)
lamp("back", "AREA", (1.5, .3, 2.7), 26, (1, .78, .5), .6, (1.28, 1.0, .9))
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.location = (.12, -4.6, 1.35)
cam.rotation_euler = (Vector((.12, .3, .84)) - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 43
scene.collection.objects.link(cam)
scene.camera = cam
scene.view_settings.view_transform = "Standard"
scene.render.resolution_x, scene.render.resolution_y = 960, 720
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 88
for o in scene.objects:
    if "_mood_" in o.name:
        for c in family(o):
            c.hide_render = True
scene.render.filepath = os.path.join(ROOT, "public", "photos", "film-night.jpg")
bpy.ops.render.render(write_still=True)
print("PHOTO done")
