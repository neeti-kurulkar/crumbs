"""Finishes the kitchen by hand, so to speak: softens it, wobbles it and bakes its shadows.

Reads blender/room.json, which the running page writes with crumbs.save().
Writes blender/kitchen.glb. Run `npm run models` afterwards to shrink it for players.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clay_kit import *

data = json.load(open(os.path.join(ROOT, "blender", "room.json")))
PALETTE["room"] = "FFFFFF"
fixed, moving = [], []


def bend(p):
    """How far the gentle warp moves a point. Nothing on the floor moves."""
    k = max(0, min(1, p.z / .15))
    return (noise.noise_vector(p * 1.15) * .015 + noise.noise_vector(p * 4.2 + Vector((5, 2, 9))) * .003) * k


for i, piece in enumerate(data["pieces"]):
    at = piece["at"]
    verts = [(at[k], -at[k + 2], at[k + 1]) for k in range(0, len(at), 3)]
    me = bpy.data.meshes.new(f"piece_{i}")
    me.from_pydata(verts, [], [(k, k + 1, k + 2) for k in range(0, len(verts), 3)])
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    # Long flat stretches need points in the middle to bend and to hold shadows
    big = max(max(v[a] for v in verts) - min(v[a] for v in verts) for a in range(3))
    for _ in range(5):
        long = [e for e in bm.edges if e.calc_length() > (.26 if big > 3 else .42)]
        if not long:
            break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(f"piece_{i}", me)
    scene.collection.objects.link(o)
    # The same gentle warp everywhere keeps doors sitting in their frames and pots on their
    # sills. Walls stay true, and things resting on the floor stay on it.
    for v in me.vertices if len(verts) > 3000 or big < 3 else ():
        v.co += bend(v.co)
    finish(o, "room", 58)
    (moving if piece["moves"] else fixed).append(o)

# Stand-ins for the floor and ceiling, only there to cast shade
extra = []
for z, name in ((0, "floor"), (2.6, "ceiling")):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(3.5, -3, z))
    p = bpy.context.object
    p.scale = (7, 6, 1)
    extra.append(p)

def bake_together(objs, hidden, distance, strength):
    """Bake many pieces in one go: join copies, bake those, then hand the colours back."""
    copies = []
    for n, o in enumerate(objs):
        c = o.copy()
        c.data = o.data.copy()
        scene.collection.objects.link(c)
        for name, value in (("pid", [n] * len(c.data.vertices)), ("vid", range(len(c.data.vertices)))):
            c.data.attributes.new(name, "INT", "POINT").data.foreach_set("value", list(value))
        o.hide_render = True
        copies.append(c)
    lump = join("lump", copies)
    bake_ao([lump], hidden, distance)
    me = lump.data
    pid, vid = [0] * len(me.vertices), [0] * len(me.vertices)
    me.attributes["pid"].data.foreach_get("value", pid)
    me.attributes["vid"].data.foreach_get("value", vid)
    shade = [0.0] * (4 * len(me.vertices))
    me.color_attributes["Color"].data.foreach_get("color", shade)
    out = [[1.0] * (4 * len(o.data.vertices)) for o in objs]
    for k, (p, v) in enumerate(zip(pid, vid)):
        out[p][4 * v:4 * v + 4] = [1 - strength * (1 - c) for c in shade[4 * k:4 * k + 4]]
    for o, colours in zip(objs, out):
        ca = o.data.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
        ca.data.foreach_set("color", colours)
        o.data.color_attributes.active_color = ca
        o.hide_render = False
    bpy.data.objects.remove(lump)


scene.render.engine = "CYCLES"
scene.cycles.samples = 40
scene.world = bpy.data.worlds.new("w")
bake_together(fixed, moving, .5, .66)
bake_together(moving, fixed + extra, .045, .4)
for p in extra:
    bpy.data.objects.remove(p)
root = bpy.data.objects.new("room", None)
scene.collection.objects.link(root)
root["signature"] = data["signature"]
# Labels stay in the page, which needs to know how far to move them
shift = []
for k in range(0, len(data["labels"]), 3):
    x, y, z = data["labels"][k:k + 3]
    d = bend(Vector((x, -z, y)))
    shift += [round(d.x, 4), round(d.z, 4), round(-d.y, 4)]
root["labels"] = json.dumps(shift)
raw = sum(len(p["at"]) // 9 for p in data["pieces"])
tris = 0
for o in fixed + moving:
    o.parent = root
    o.data.calc_loop_triangles()
    tris += len(o.data.loop_triangles)
glb = os.path.join(ROOT, "blender", "kitchen.glb")
bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", export_apply=True, export_texcoords=False, export_vertex_color="ACTIVE", export_extras=True)
print("BUILT", len(fixed), "fixed", len(moving), "moving, tris", raw, "->", tris, "KB", os.path.getsize(glb) // 1024)
