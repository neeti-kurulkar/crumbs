"""Builds the original style test: Margot, a kitchen corner and the cake."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay_kit import *
from animals import margot


# ---------- kitchen ----------
X0, X1, Y0, Y1, H = -1.75, 1.75, -1.55, 1.75, 2.35


def cupboard(x, w):
    y = Y1 - .31
    parts = [box("cup", (x, y, .47), (w - .015, .58, .76), "sage", .035)]
    parts.append(box("cupdoor", (x, y - .305, .47), (w - .11, .05, .62), "sage", .025, amp=.006))
    parts.append(box("cuppanel", (x, y - .335, .47), (w - .25, .03, .46), "sage_dark", .014, amp=.006))
    parts.append(ball("cupknob", (x + w * .5 - .11, y - .37, .62), .032, "metal", seg=16))
    return parts


def kitchen():
    out = [box("slab", ((X0 + X1) / 2 - .06, (Y0 + Y1) / 2 + .06, -.13), (X1 - X0 + .16, Y1 - Y0 + .16, .22), "slab", .07)]
    n = 6
    tw, th = (X1 - X0) / n, (Y1 - Y0) / n
    for i in range(n):
        for j in range(n):
            out.append(box("tile", (X0 + tw * (i + .5), Y0 + th * (j + .5), -.01 + random.uniform(-.003, .003)),
                           (tw - .012, th - .012, .045), "tile_cream" if (i + j) % 2 else "tile_terra", .014, 10, .004))

    back = box("wall_back", ((X0 + X1) / 2 - .06, Y1 + .07, H / 2 - .1), (X1 - X0 + .16, .14, H + .2), "wall", .05, 28, .045)
    left = box("wall_left", (X0 - .07, (Y0 + Y1) / 2, H / 2 - .1), (.14, Y1 - Y0 + .02, H + .2), "wall", .05, 28, .045)
    cut = box("cut", (X0 - .07, .1, 1.5), (.6, .98, .92), "wall", .12, 0, 0)
    m = left.modifiers.new("b", "BOOLEAN")
    m.operation, m.object, m.solver = "DIFFERENCE", cut, "EXACT"
    apply_all(left)
    finish(left, "wall")
    bpy.data.objects.remove(cut)
    out += [back, left]

    # Window frame, sill and curtains
    wx = X0 - .03
    for dy in (-.5, 0, .5):
        out.append(box("frame", (wx, .1 + dy, 1.5), (.11 if dy else .06, .075 if dy else .045, 1.0), "trim", .02))
    for dz in (-.47, 0, .47):
        out.append(box("frame", (wx, .1, 1.5 + dz), (.11 if dz else .06, 1.06, .075 if dz else .045), "trim", .02))
    out.append(box("sill", (X0 + .06, .1, 1.0), (.24, 1.2, .06), "trim", .025))
    for s in (-1, 1):
        folds = [ball("c", (X0 + .06, .1 + s * (.44 + k * .065), 1.62 - k * .02), (.055, .062, .46), "rug_light", seg=36)
                 for k in range(4)]
        out.append(meld("curtain", folds, "rug_light", voxel=.012, smooth=8, tris=5000))
    out.append(box("rail", (X0 + .07, .1, 2.09), (.05, 1.6, .05), "wood", .024))
    for dy in (-.72, .92):
        out.append(ball("railend", (X0 + .07, dy, 2.09), .05, "wood", seg=16))
    # Plant on the sill
    out.append(lathe("pot", (X0 + .09, .32, 1.03), [(0, 0), (.06, 0), (.085, .12), (.095, .12), (.095, .15), (0, .15)], "pot"))
    for k in range(7):
        a = k / 7 * math.tau
        out.append(ball("leaf", (X0 + .09 + .05 * math.cos(a), .32 + .06 * math.sin(a), 1.25 + .025 * (k % 2)),
                        (.022, .034, .09), "leaf", (-.55 * math.sin(a), .55 * math.cos(a), 0), 14))

    # Skirting on the left wall
    out.append(box("skirt", (X0 + .025, (Y0 + Y1) / 2 - .02, .09), (.05, Y1 - Y0 - .05, .15), "trim", .02))

    # Cupboards, counter, splashback
    for k in range(4):
        out += cupboard(X0 + .33 + k * .62, .62)
    out.append(box("plinth", (X0 + 1.26, Y1 - .27, .05), (2.46, .46, .10), "sage_dark", .02))
    out.append(box("counter", (X0 + 1.27, Y1 - .33, .89), (2.54, .70, .09), "counter", .038, 8))
    for k in range(9):
        out.append(box("splash", (X0 + .15 + k * .283, Y1 - .012, 1.06), (.265, .04, .24),
                       "trim" if k % 2 else "tile_terra", .014, 0, .004))

    # Fridge
    fx, fy = X1 - .39, Y1 - .36
    out.append(box("fridge", (fx, fy, .86), (.72, .64, 1.62), "fridge", .13, 5, .02))
    out.append(box("fridgedoor", (fx, fy - .34, 1.36), (.67, .09, .56), "fridge", .042, 4, .01))
    out.append(box("fridgedoor", (fx, fy - .34, .58), (.67, .09, .94), "fridge", .042, 4, .01))
    out.append(box("handle", (fx - .24, fy - .41, 1.27), (.05, .06, .24), "metal", .024))
    out.append(box("handle", (fx - .24, fy - .41, .86), (.05, .06, .30), "metal", .024))
    for x in (-.25, .25):
        out.append(ball("fridgefoot", (fx + x, fy - .24, .05), (.06, .06, .05), "metal", seg=16))
    out.append(box("note", (fx + .12, fy - .392, 1.40), (.16, .014, .19), "trim", .006, 0, .003, (0, .1, 0)))
    out.append(ball("magnet", (fx + .11, fy - .405, 1.485), (.028, .02, .028), "berry", seg=14))

    # Shelf with mugs and jars
    out.append(box("shelf", (X0 + 1.15, Y1 - .16, 1.62), (1.75, .30, .07), "wood", .03, 6, .018))
    for x in (.5, 1.8):
        out.append(box("bracket", (X0 + x, Y1 - .10, 1.53), (.06, .17, .13), "wood_dark", .025))
    for k, c in enumerate(("mug_a", "mug_b", "mug_c")):
        x, y, z = X0 + .48 + k * .27, Y1 - .17, 1.655
        out.append(lathe("mug", (x, y, z), [(0, 0), (.07, 0), (.082, .02), (.08, .15), (.066, .155), (.062, .03), (0, .03)], c))
        out.append(torus("mughandle", (x + .092, y, z + .08), .042, .015, c, (math.pi / 2, 0, 0)))
    jar = [(0, 0), (.085, 0), (.10, .03), (.10, .19), (.075, .22), (0, .22)]
    out.append(lathe("jar", (X0 + 1.42, Y1 - .17, 1.655), jar, "trim"))
    out.append(ball("jarlid", (X0 + 1.42, Y1 - .17, 1.885), (.085, .085, .035), "wood", seg=20))
    out.append(lathe("jar", (X0 + 1.70, Y1 - .17, 1.655), [(r, z * .75) for r, z in jar], "plate"))
    out.append(ball("jarlid", (X0 + 1.70, Y1 - .17, 1.83), (.085, .085, .035), "wood", seg=20))

    # Teapot on the counter
    tx, ty, tz = X0 + 1.55, Y1 - .36, .93
    out.append(meld("teapot", [
        ball("t", (tx, ty, tz + .13), (.155, .155, .13), "mug_b"),
        ball("t", (tx + .17, ty, tz + .13), (.09, .032, .032), "mug_b", (0, -.55, 0)),
        ball("t", (tx + .235, ty, tz + .185), (.045, .026, .026), "mug_b", (0, -1.0, 0)),
    ], "mug_b", voxel=.009, smooth=5, tris=3000, dent=.003))
    out.append(torus("teahandle", (tx - .165, ty, tz + .14), .07, .019, "mug_b", (math.pi / 2, 0, 0)))
    out.append(ball("tealid", (tx, ty, tz + .255), (.075, .075, .026), "mug_b", seg=20))
    out.append(ball("teaknob", (tx, ty, tz + .295), .026, "metal", seg=14))

    # Rug
    out.append(lathe("rug", (-.08, -.35, .012), [(0, 0), (1.02, 0), (1.05, .015), (1.02, .032), (0, .032)], "rug", 56, amp=.012))
    out.append(lathe("rugring", (-.08, -.35, .012), [(.74, .02), (.74, .041), (.84, .041), (.84, .02)], "rug_light", 56, amp=.012))

    # Suspicious stool
    sx, sy = .0, .72
    out.append(lathe("stool", (sx, sy, .44), [(0, 0), (.17, 0), (.195, .025), (.19, .06), (.16, .075), (0, .07)], "wood"))
    for k in range(3):
        a = k / 3 * math.tau + .4
        out.append(ball("stoolleg", (sx + .125 * math.cos(a), sy + .125 * math.sin(a), .235), (.03, .03, .235), "wood_dark",
                        (-.17 * math.sin(a), .17 * math.cos(a), 0), 16))
    return out


# ---------- cake ----------
def cake():
    cx, cy = -.52, -.62
    out = [lathe("table", (cx, cy, .43), [(0, 0), (.36, 0), (.405, .03), (.40, .065), (.37, .08), (0, .08)], "wood", 48)]
    out.append(lathe("tableleg", (cx, cy, .04), [(0, 0), (.21, 0), (.20, .05), (.075, .10), (.055, .25), (.10, .40), (0, .40)], "wood_dark"))
    out.append(lathe("stand", (cx, cy, .505), [(0, 0), (.13, 0), (.12, .02), (.04, .045), (.04, .09), (.27, .105),
                                              (.30, .13), (.28, .14), (0, .13)], "plate", 48))
    # The missing slice faces the camera
    a0, a1 = -18, 288
    z = .637
    for h, r, m in ((.085, .222, "sponge"), (.024, .229, "cream"), (.085, .222, "sponge")):
        out.append(lathe("cakelayer", (cx, cy, z), [(0, 0), (r - .008, 0), (r, .008), (r, h - .008), (r - .008, h), (0, h)],
                         m, 44, a0, a1, .004))
        z += h
    icing = [lathe("i", (cx, cy, z - .008), [(0, 0), (.232, 0), (.244, .014), (.240, .034), (.215, .046), (0, .046)],
                   "icing", 44, a0 + 1, a1 - 1, .003)]
    for k in range(13):
        a = math.radians(a0 + 9 + k * (a1 - a0 - 18) / 12)
        d = random.uniform(.035, .085)
        icing.append(ball("i", (cx + .232 * math.cos(a), cy + .232 * math.sin(a), z - d * .5), (.024, .024, d * .62 + .01), "icing", seg=14))
    out.append(meld("icing", icing, "icing", voxel=.0075, smooth=4, tris=7000, dent=.002))
    z += .04
    for k in range(6):
        a = math.radians(a0 + 24 + k * (a1 - a0 - 48) / 5)
        x, y = cx + .165 * math.cos(a), cy + .165 * math.sin(a)
        out.append(ball("dollop", (x, y, z + .008), (.042, .042, .024), "cream", seg=16, dent=.004))
        out.append(ball("berry", (x, y, z + .045), (.030, .030, .036), "berry", seg=16, dent=.003))
        out.append(ball("berryleaf", (x, y, z + .079), (.020, .020, .007), "leaf", seg=10))
    out.append(lathe("candle", (cx - .02, cy + .03, z - .01), [(0, 0), (.015, 0), (.015, .15), (.010, .155), (0, .155)], "candle", 16, amp=0))
    out.append(ball("flame", (cx - .02, cy + .03, z + .185), (.016, .016, .032), "flame", seg=14))
    # A trail from the cake to a certain duck
    trail = []
    for k in range(26):
        t = random.random()
        size = random.uniform(.010, .021)
        trail.append(ball("t", (cx + .22 + t * .62 + random.uniform(-.06, .06), cy - .10 + t * .22 + random.uniform(-.11, .11),
                                .052), (size, size, size * .75), "sponge", seg=8, dent=.004))
    for k in range(6):
        a = math.radians(random.uniform(290, 340))
        r = random.uniform(.32, .37)
        trail.append(ball("t", (cx + r * math.cos(a), cy + r * math.sin(a), .518), random.uniform(.009, .016), "sponge", seg=8, dent=.004))
    out.append(join("crumbs", trail))
    return out


margot()
pivot("kitchen", (0, 0, 0), kitchen())
pivot("cake", (0, 0, 0), cake())


# One mesh per material inside static groups keeps draw calls low
def merge_static(group):
    root = bpy.data.objects[group]
    by = {}
    for c in list(root.children):
        activate(c)
        bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        by.setdefault(c.data.materials[0].name, []).append(c)
    for m, objs in by.items():
        join(f"{group}_{m}", objs).parent = root


merge_static("kitchen")
merge_static("cake")


scene.render.engine = "CYCLES"
scene.cycles.samples = 96
scene.world = bpy.data.worlds.new("w")
meshes = [o for o in scene.objects if o.type == "MESH"]
duck = [o for o in meshes if o.name.startswith("margot")]
rest = [o for o in meshes if o not in duck]
# The rug lies flat on the tiles, so it would only smear a dark ring onto them
rug = [o for o in rest if o.name == "kitchen_rug"]
tiles = [o for o in rest if "_tile_" in o.name]
bake_ao(tiles, duck + rug, .5)
bake_ao([o for o in rest if o not in tiles], duck, .5)
bake_ao(duck, rest, .16)

os.makedirs(os.path.join(ROOT, "old"), exist_ok=True)
glb = os.path.join(ROOT, "old", "style-test.glb")
bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", export_apply=True, export_texcoords=False,
                          export_vertex_color="ACTIVE")
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "style-test.blend"))
tris = 0
for o in scene.objects:
    if o.type == "MESH":
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
print("BUILT", "meshes", sum(o.type == "MESH" for o in scene.objects), "tris", tris, "KB", os.path.getsize(glb) // 1024)
