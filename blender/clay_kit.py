"""Shared clay-modelling tools for every Crumbs Blender script.

Run scripts as: blender -b --factory-startup -P blender/<script>.py -- <project folder>
Blender units are metres, Z is up, characters face -Y.
"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, noise

ROOT = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------- materials ----------
PALETTE = {
    "wall": "FADB8C", "trim": "FFF3DC", "sage": "8FAE8B", "sage_dark": "7A9A78",
    "counter": "FBEBD0", "tile_cream": "F7E6C8", "tile_terra": "D98563",
    "fridge": "A9CFD0", "metal": "D9B36A", "wood": "B9794A", "wood_dark": "95592F",
    "rug": "D77F86", "rug_light": "F0B7AE", "slab": "C9A27A",
    "duck": "FFFFFF", "glint": "FFFFFF", "beak": "F58A1F", "eye": "1B1412", "lid": "A98BD0",
    "blush": "F6A39B", "pearl": "FFF6F0",
    "sponge": "EDB458", "cream": "FFF4DF", "icing": "F07F9C", "berry": "D8303A",
    "leaf": "5E9A4B", "plate": "7FB6C4", "candle": "6CC0C9", "flame": "FFC23C",
    "frog": "86BE62", "frog_dark": "5E9A48", "frog_belly": "D9E8A8", "white": "FFFFFF", "water": "9CCBE4", "bow": "D8444A",
    "pink": "F58FAE", "pink_deep": "E0628C", "beak_tip": "3A2A2C", "gold": "E3B04B",
    "bear": "A06A42", "bear_light": "D9AE7E", "bear_dark": "6B4128", "apron": "F6EBD2", "apron_dark": "D97B6C",
    "mouse": "B4AEC4", "mouse_light": "DCD6E4", "mouse_pink": "F2A7B0", "button": "F2B632",
    "goat": "EEDDB8", "goat_light": "FFF6E2", "horn": "C9A27A", "hoof": "54403A", "goat_eye": "F3C95A", "paper": "FFFDF4", "tie": "4E86B8",
    "mug_a": "E9705A", "mug_b": "5F9EA8", "mug_c": "F2B84B", "pot": "C96A48",
}
MATS = {}


def srgb(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in v] + [1]


def mat(name):
    if name not in MATS:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        b.inputs["Base Color"].default_value = srgb(PALETTE[name])
        b.inputs["Roughness"].default_value = {"eye": .12, "pearl": .25, "water": .08}.get(name, .78)
        MATS[name] = m
    return MATS[name]


# ---------- helpers ----------
def activate(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def apply_all(o):
    activate(o)
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o


def wonk(o, amp, freq=1.3, seed=0.0):
    """Push vertices around with smooth noise so nothing is perfectly straight."""
    s = Vector((seed, seed * 1.7, seed * .6))
    for v in o.data.vertices:
        v.co += noise.noise_vector((o.location + v.co) * freq + s) * amp


def finish(o, material, angle=50):
    o.data.materials.clear()
    o.data.materials.append(mat(material))
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    o.data.set_sharp_from_angle(angle=math.radians(angle))
    return o


def ball(name, loc, scale, material, rot=(0, 0, 0), seg=28, dent=.0):
    if isinstance(scale, (int, float)):
        scale = (scale,) * 3
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    apply_all(o)
    if dent:
        wonk(o, dent, 7, loc[0] * 9 + 3)
    return finish(o, material, 180)


def box(name, loc, size, material, bevel=.04, cuts=5, amp=.012, rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * .45), segments=4, profile=.5, affect="EDGES")
    if cuts:
        long_edges = [e for e in bm.edges if e.calc_length() > .25]
        bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=cuts, use_grid_fill=True)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    apply_all(o)
    wonk(o, amp)
    return finish(o, material)


def lathe(name, loc, profile, material, seg=40, a0=0.0, a1=360.0, amp=.006):
    """Spin a (radius, height) outline. A partial angle gives a capped wedge."""
    full = abs(a1 - a0) >= 359.9
    n = seg if full else seg + 1
    verts, faces, k = [], [], len(profile)
    for i in range(n):
        a = math.radians(a0 + (a1 - a0) * i / seg)
        verts += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    for i in range(seg):
        j = (i + 1) % n
        for p in range(k - 1):
            faces.append((i * k + p, j * k + p, j * k + p + 1, i * k + p + 1))
    if not full:
        faces += [tuple(reversed(range(k))), tuple(range((n - 1) * k, n * k))]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    o.location = loc
    wonk(o, amp, 3)
    return finish(o, material, 45)


def torus(name, loc, major, minor, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(location=loc, rotation=rot, major_radius=major, minor_radius=minor,
                                     major_segments=28, minor_segments=12)
    o = bpy.context.object
    o.name = name
    apply_all(o)
    return finish(o, material, 180)


def join(name, objs):
    activate(objs[0])
    for o in objs:
        o.select_set(True)
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    return o


def meld(name, objs, material, voxel=.014, smooth=10, tris=7000, dent=.006):
    """Fuse overlapping shapes as if they were squashed together from one lump."""
    o = join(name, objs)
    m = o.modifiers.new("r", "REMESH")
    m.mode, m.voxel_size = "VOXEL", voxel
    m = o.modifiers.new("s", "SMOOTH")
    m.factor, m.iterations = .5, smooth
    apply_all(o)
    wonk(o, dent, 8, 2)
    o.data.calc_loop_triangles()
    count = len(o.data.loop_triangles)
    if count > tris:
        m = o.modifiers.new("d", "DECIMATE")
        m.ratio = tris / count
        apply_all(o)
    return finish(o, material, 180)


def pivot(name, loc, children, parent=None):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    e.location = loc
    bpy.context.view_layer.update()
    for c in children:
        c.parent = e
        c.matrix_parent_inverse = e.matrix_world.inverted()
    if parent:
        e.parent = parent
        e.matrix_parent_inverse = parent.matrix_world.inverted()
    bpy.context.view_layer.update()
    return e


# ---------- baked contact shadows, stored as vertex colours ----------
def bake_ao(objs, hidden, distance):
    for o in hidden:
        o.hide_render = True
    scene.world.light_settings.distance = distance
    for o in objs:
        ca = o.data.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
        o.data.color_attributes.active_color = ca
        o.data.color_attributes.render_color_index = 0
        activate(o)
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
        ca = o.data.color_attributes["Color"]
        for d in ca.data:
            k = min(1, d.color[0] * 1.08) ** 1.15
            # Shade towards warm brown rather than grey
            d.color = (.30 + .70 * k, .17 + .83 * k, .13 + .87 * k, 1)
    for o in hidden:
        o.hide_render = False
