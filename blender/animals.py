"""The six suspects. Each function builds one animal at the origin, facing -Y."""
from clay_kit import *


# ---------- Margot ----------
def margot():
    # Pear body with an upturned tail
    body = meld("margot_body", [
        ball("a", (0, .02, .31), (.265, .285, .235), "duck"),
        ball("b", (0, -.03, .42), (.20, .20, .20), "duck"),
        ball("c", (0, -.01, .56), (.135, .13, .14), "duck"),
        ball("d", (0, .27, .36), (.12, .13, .09), "duck", (.7, 0, 0)),
        ball("e", (0, .37, .455), (.055, .10, .045), "duck", (.95, 0, 0)),
    ], "duck")

    head = meld("margot_head_mesh", [
        ball("a", (0, -.01, .82), (.265, .245, .235), "duck"),
        ball("b", (0, -.045, .75), (.245, .215, .165), "duck"),
        ball("c", (0, .0, .65), (.13, .125, .10), "duck"),
        ball("d", (.0, .01, 1.06), (.035, .04, .075), "duck", (.35, 0, 0)),
        ball("e", (.035, .04, 1.055), (.028, .032, .062), "duck", (-.55, .5, 0)),
        ball("f", (-.035, .035, 1.045), (.026, .03, .055), "duck", (-.35, -.6, 0)),
    ], "duck", voxel=.012, smooth=6)

    upper = meld("margot_beak", [
        ball("a", (0, -.275, .775), (.105, .115, .038), "beak", (.12, 0, 0)),
        ball("b", (0, -.355, .772), (.092, .06, .026), "beak", (-.18, 0, 0)),
        ball("c", (0, -.235, .80), (.062, .06, .045), "beak"),
    ], "beak", voxel=.007, smooth=5, tris=2200, dent=.002)
    lower = ball("margot_jaw", (0, -.275, .738), (.075, .09, .022), "beak", (.1, 0, 0), dent=.002)
    face = [upper, lower]
    for s in (-1, 1):
        face.append(ball("margot_eye", (s * .125, -.222, .858), (.036, .024, .044), "eye", (0, 0, s * .45)))
        face.append(ball("margot_glint", (s * .125 + .012, -.2455, .849), (.0085, .005, .0085), "glint", seg=12))
        # Heavy lids are what make her look unimpressed
        face.append(ball("margot_lid", (s * .126, -.220, .882), (.050, .040, .034), "lid", (.1, s * .16, s * .45)))
        face.append(ball("margot_cheek", (s * .185, -.193, .765), (.044, .014, .03), "blush", (-.1, 0, s * .75)))

    pearls = []
    for i in range(20):
        a = i / 20 * math.tau
        drop = .035 * max(0, -math.sin(a))
        pearls.append(ball("p", (.158 * math.cos(a), -.012 + .155 * math.sin(a) - drop * .5, .607 - drop),
                           .0265, "pearl", seg=14))
    pearls = join("margot_pearls", pearls)

    root_parts = [body, pearls]
    root = pivot("margot", (0, 0, 0), root_parts)
    pivot("margot_head", (0, 0, .62), [head] + face, root)
    for s, side in ((-1, "R"), (1, "L")):
        lobes = [ball("w", (s * .262, .01, .41), (.05, .125, .125), "duck", (0, s * -.18, 0))]
        for k in range(3):
            lobes.append(ball("w", (s * (.285 - k * .004), .10 + k * .035, .36 - k * .045 + .03),
                              (.032, .095, .042), "duck", (-.35, s * -.1, 0)))
        wing = meld("margot_wing_mesh_" + side, lobes, "duck", voxel=.009, smooth=4, tris=1800, dent=.003)
        pivot("margot_wing_" + side, (s * .22, -.02, .49), [wing], root)
        toes = [ball("f", (s * .115, -.10, .03), (.075, .085, .026), "beak")]
        for k in (-1, 0, 1):
            toes.append(ball("f", (s * .115 + k * .06, -.185 + abs(k) * .018, .026), (.027, .055, .023), "beak",
                             (0, 0, k * .45)))
        toes.append(ball("f", (s * .115, -.04, .08), (.03, .03, .07), "beak"))
        foot = meld("margot_foot_" + side, toes, "beak", voxel=.008, smooth=4, tris=1500, dent=.002)
        foot.parent = root
    root.location = (.42, -.12, .012)
    return root


# ---------- shared parts ----------
def chain(name, points, r0, r1, material, voxel=.01, steps=9, tris=900, smooth=4, flat=1.0):
    """A tapering rope of clay through a list of points."""
    pts = [Vector(p) for p in points]
    out = []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(steps):
            t = k / steps
            p = .5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
            u = (i + t) / (len(pts) - 1)
            r = r0 + (r1 - r0) * u
            out.append(ball("c", p, (r, r * flat, r), material, seg=12))
    out.append(ball("c", pts[-1], (r1, r1 * flat, r1), material, seg=12))
    return meld(name, out, material, voxel=voxel, smooth=smooth, tris=tris, dent=.002)


def eyes(who, x, y, z, r, turn=.4, look=0.0):
    out = []
    for s in (-1, 1):
        out.append(ball(who + "_eye", (s * x, y, z), (r, r * .62, r * 1.2), "eye", (0, 0, s * turn), seg=20))
        out.append(ball(who + "_glint", (s * x + r * .32, y - r * .62, z + r * .42), (r * .24, r * .14, r * .24), "glint", seg=10))
    return out


def arm(who, side, pts, r0, r1, material, extra=()):
    s = -1 if side == "R" else 1
    pts = [(s * p[0], p[1], p[2]) for p in pts]
    mesh = chain(f"{who}_arm_mesh_{side}", pts, r0, r1, material, voxel=.011, tris=1000)
    return pivot(f"{who}_arm_{side}", pts[0], [mesh, *extra])


def under(root, *kids):
    for c in kids:
        c.parent = root
        c.matrix_parent_inverse = root.matrix_world.inverted()


def webbed(who, side, material, x=.13, size=1.0, y=-.06):
    s = -1 if side == "R" else 1
    parts = [ball("f", (s * x, y - .05, .028), (.08 * size, .09 * size, .024), material)]
    for k in (-1, 0, 1):
        parts.append(ball("f", (s * x + k * .068 * size, y - (.15 - abs(k) * .02) * size, .024), (.026, .062 * size, .021), material, (0, 0, k * .5)))
    return meld(f"{who}_foot_{side}", parts, material, voxel=.009, smooth=4, tris=1000, dent=.002)


# ---------- Gerald, a damp and nervous frog ----------
def gerald():
    body = meld("gerald_body", [
        ball("a", (0, .02, .27), (.255, .235, .215), "frog"),
        ball("b", (0, -.01, .44), (.185, .17, .16), "frog"),
        ball("c", (.235, .02, .17), (.12, .19, .145), "frog", (0, 0, -.35)),
        ball("d", (-.235, .02, .17), (.12, .19, .145), "frog", (0, 0, .35)),
    ], "frog", tris=4500)
    belly = ball("gerald_belly", (0, -.115, .31), (.175, .125, .175), "frog_belly", dent=.004)
    head = meld("gerald_head_mesh", [
        ball("a", (0, 0, .70), (.30, .235, .185), "frog"),
        ball("b", (0, -.04, .64), (.27, .225, .13), "frog"),
        ball("c", (.165, -.045, .865), (.108, .10, .108), "frog"),
        ball("d", (-.165, -.045, .865), (.108, .10, .108), "frog"),
    ], "frog", voxel=.012, smooth=6, tris=4500)
    chin = ball("gerald_chin", (0, -.095, .60), (.215, .165, .085), "frog_belly", dent=.003)
    face = [chin]
    for s in (-1, 1):
        face.append(ball("gerald_white", (s * .168, -.098, .878), (.079, .069, .083), "white", seg=24))
        # Both eyes slide the same way: he has just heard something
        face.append(ball("gerald_eye", (s * .168 + .022, -.156, .872), (.034, .016, .044), "eye", seg=18))
        face.append(ball("gerald_glint", (s * .168 + .034, -.171, .889), (.010, .005, .010), "glint", seg=8))
        face.append(ball("gerald_nostril", (s * .035, -.232, .735), (.009, .006, .007), "frog_dark", seg=8))
    face.append(chain("gerald_mouth", [(-.185, -.19, .655), (-.10, -.238, .672), (-.03, -.254, .652), (.04, -.254, .670), (.11, -.236, .650), (.185, -.19, .664)],
                      .009, .009, "frog_dark", voxel=.005, tris=500, smooth=2))
    for x, y, z, r in ((-.07, -.205, .815, .020), (.255, -.10, .755, .024), (-.262, -.09, .69, .018)):
        face.append(meld("gerald_drop", [ball("w", (x, y, z), r, "water", seg=14), ball("w", (x, y + .004, z + r * 1.1), (r * .5, r * .5, r * .9), "water", seg=12)],
                         "water", voxel=.004, smooth=3, tris=220, dent=0))
    bow = [ball("gerald_bow", (s * .062, -.20, .527), (.062, .026, .042), "bow", (0, s * .25, 0), dent=.003) for s in (-1, 1)]
    bow.append(ball("gerald_bow", (0, -.215, .527), (.024, .024, .026), "bow", seg=14))
    spots = [ball("gerald_spot", p, (.034, .034, .012), "frog_dark", r, seg=14) for p, r in (((.13, .17, .42), (-.9, .4, 0)), ((-.09, .20, .36), (-1.1, -.2, 0)), ((.02, .215, .29), (-1.3, 0, 0)))]
    root = pivot("gerald", (0, 0, 0), [body, belly, *bow, *spots])
    pivot("gerald_head", (0, 0, .56), [head] + face, root)
    # Wringing his hands
    for side, z in (("R", .345), ("L", .325)):
        s = -1 if side == "R" else 1
        fingers = [ball("gerald_finger", (s * (-.012) + k * .024, -.315, z + .018 - abs(k) * .008), (.015, .024, .015), "frog", seg=12) for k in (-1, 0, 1)]
        under(root, arm("gerald", side, [(.165, -.02, .47), (.255, -.10, .37), (.15, -.25, z), (.01, -.285, z)], .046, .036, "frog", fingers))
        under(root, webbed("gerald", side, "frog", .20, 1.15, -.09))
    puddle = ball("gerald_puddle", (.05, -.03, .004), (.40, .36, .007), "water", dent=.012)
    under(root, puddle)
    return root


# ---------- Odette, a flamingo who believes this is theatre ----------
def odette():
    body = meld("odette_body", [
        ball("a", (0, .02, .70), (.175, .235, .165), "pink", (.25, 0, 0)),
        ball("b", (0, -.12, .75), (.12, .12, .12), "pink"),
        ball("c", (0, .21, .77), (.085, .14, .07), "pink", (.55, 0, 0)),
        ball("d", (.055, .30, .83), (.035, .10, .03), "pink", (.7, 0, -.25)),
        ball("e", (-.055, .30, .83), (.035, .10, .03), "pink", (.7, 0, .25)),
        ball("f", (0, .32, .86), (.035, .11, .03), "pink", (.85, 0, 0)),
    ], "pink", tris=3800)
    neck = chain("odette_neck", [(0, -.13, .76), (0, -.235, .86), (0, -.20, 1.0), (0, -.075, 1.10), (0, -.04, 1.22)], .072, .052, "pink", tris=1400)
    head = meld("odette_head_mesh", [
        ball("a", (0, -.05, 1.31), (.135, .15, .13), "pink"),
        ball("b", (0, -.14, 1.285), (.09, .08, .08), "pink"),
    ], "pink", voxel=.01, smooth=6, tris=2600)
    beak = chain("odette_beak", [(0, -.17, 1.30), (0, -.27, 1.29), (0, -.33, 1.235)], .062, .044, "trim", voxel=.008, tris=900)
    tip = chain("odette_beaktip", [(0, -.325, 1.245), (0, -.35, 1.195), (0, -.335, 1.155)], .045, .016, "beak_tip", voxel=.007, tris=500)
    face = [beak, tip]
    for s in (-1, 1):
        face.append(ball("odette_eye", (s * .102, -.145, 1.335), (.020, .024, .031), "eye", (0, 0, s * .9), seg=18))
        face.append(ball("odette_glint", (s * .112, -.166, 1.346), (.006, .006, .006), "glint", seg=8))
        face.append(ball("odette_lid", (s * .103, -.142, 1.356), (.027, .033, .020), "pink_deep", (.1, s * .3, s * .9), seg=18))
        for k in range(3):
            face.append(chain("odette_lash", [(s * .118, -.150 + k * .016, 1.352), (s * .142, -.165 + k * .022, 1.366 + k * .004), (s * .158, -.168 + k * .027, 1.388 + k * .003)],
                              .005, .003, "eye", voxel=.003, steps=4, tris=120, smooth=1))
        face.append(ball("odette_cheek", (s * .115, -.115, 1.278), (.014, .030, .020), "pink_deep", (0, 0, s * .35), seg=14))
    # Plume
    face.append(torus("odette_band", (0, -.035, 1.405), .062, .013, "gold", (.35, 0, 0)))
    for k, (x, tilt) in enumerate(((-.045, -.35), (0, 0), (.045, .35))):
        face.append(ball("odette_plume", (x * 1.4, .005 + abs(x) * .3, 1.475 - abs(x) * .4), (.026, .014, .070), "pink_deep" if k == 1 else "trim", (-.25, tilt, 0), seg=16, dent=.002))
    root = pivot("odette", (0, 0, 0), [body, neck])
    pivot("odette_head", (0, -.04, 1.22), [head] + face, root)
    for side in ("R", "L"):
        s = -1 if side == "R" else 1
        lobes = []
        if side == "R":
            # Flung out, mid-monologue
            base = [(-.16, -.02, .80), (-.27, -.05, .92), (-.36, -.07, 1.06)]
            for i, p in enumerate(base):
                lobes.append(ball("w", p, (.06 - i * .008, .045, .09), "pink", (0, -.65, 0)))
            for k in range(4):
                lobes.append(ball("w", (-.38 - k * .012, -.065, 1.12 - k * .072), (.028, .022, .085), "pink", (0, -.75 - k * .28, 0)))
        else:
            lobes.append(ball("w", (.175, .03, .74), (.045, .155, .10), "pink", (.2, .12, 0)))
            for k in range(3):
                lobes.append(ball("w", (.19, .13 + k * .035, .72 - k * .035), (.028, .095, .036), "pink", (.25, .1, 0)))
        wing = meld("odette_wing_mesh_" + side, lobes, "pink", voxel=.009, smooth=4, tris=1500, dent=.003)
        under(root, pivot("odette_arm_" + side, (s * .15, -.02, .79), [wing]))
        leg = chain("odette_leg_" + side, [(s * .07, .03, .60), (s * .075, .015, .36), (s * .08, .04, .30), (s * .08, .0, .06)], .024, .021, "pink_deep", voxel=.008, tris=700)
        knee = ball("odette_knee", (s * .079, .034, .315), .034, "pink_deep", seg=14)
        under(root, leg, knee, webbed("odette", side, "pink_deep", .085, .85, .03))
    return root


# ---------- Bruno, who looks after everyone ----------
def bruno():
    body = meld("bruno_body", [
        ball("a", (0, .02, .46), (.36, .315, .34), "bear"),
        ball("b", (0, 0, .76), (.275, .245, .25), "bear"),
        ball("t", (0, .325, .36), (.075, .07, .075), "bear"),
    ], "bear", voxel=.018, tris=4500)
    head = meld("bruno_head_mesh", [
        ball("a", (0, 0, 1.18), (.295, .26, .25), "bear"),
        ball("b", (0, -.02, 1.09), (.285, .245, .17), "bear"),
        ball("c", (.215, .01, 1.375), (.095, .055, .095), "bear"),
        ball("d", (-.215, .01, 1.375), (.095, .055, .095), "bear"),
    ], "bear", voxel=.014, smooth=7, tris=4500)
    muzzle = meld("bruno_muzzle", [ball("m", (0, -.235, 1.095), (.125, .085, .088), "bear_light"), ball("m", (0, -.215, 1.06), (.095, .075, .07), "bear_light")],
                  "bear_light", voxel=.009, smooth=5, tris=1500, dent=.003)
    face = [muzzle, ball("bruno_nose", (0, -.318, 1.137), (.044, .026, .030), "eye", seg=20)]
    # A small, steady smile
    face.append(chain("bruno_mouth", [(-.062, -.300, 1.074), (-.032, -.317, 1.052), (0, -.321, 1.046), (.032, -.317, 1.052), (.062, -.300, 1.074)],
                      .008, .008, "bear_dark", voxel=.004, tris=350, smooth=2))
    face += eyes("bruno", .118, -.238, 1.205, .031, .4)
    # Flour, from the bread
    for x, y, z, r in ((.165, -.212, 1.14, .030), (.185, -.203, 1.165, .017), (-.02, -.341, 1.150, .014)):
        face.append(ball("bruno_flour", (x, y, z), (r, r * .35, r * .75), "white", (0, 0, .6 if x > .1 else 0), seg=14, dent=.003))
    tears = []
    for s in (-1, 1):
        face.append(ball("bruno_ear", (s * .215, -.036, 1.375), (.056, .022, .056), "bear_light", seg=20))
        face.append(chain("bruno_brow", [(s * .078, -.245, 1.316), (s * .120, -.236, 1.314), (s * .160, -.212, 1.290)], .013, .011, "bear_dark", voxel=.006, tris=260, smooth=2))
        face.append(ball("bruno_cheek", (s * .20, -.178, 1.115), (.04, .014, .028), "blush", (0, 0, s * .8), seg=16))
        tears.append(meld("bruno_tear", [ball("w", (s * .150, -.245, 1.140), .022, "water", seg=14), ball("w", (s * .148, -.240, 1.166), (.011, .011, .020), "water", seg=12)],
                         "water", voxel=.004, smooth=3, tris=240, dent=0))
    root = pivot("bruno", (0, 0, 0), [body])
    top = pivot("bruno_head", (0, 0, .98), [head] + face, root)
    # Extras a case can switch on. Hidden unless it does.
    pivot("bruno_mood_sad", (0, 0, .98), tears, top)
    # Apron: a bib and skirt pressed onto his front, with a pocket and ties
    apron = body.copy()
    apron.data = body.data.copy()
    apron.name = "bruno_apron"
    scene.collection.objects.link(apron)
    for v, n in [(v, v.normal.copy()) for v in apron.data.vertices]:
        v.co += n * .017
    pattern = meld("cut", [box("c", (0, -.27, .40), (.50, .5, .40), "apron", .11, 3, 0), box("c", (0, -.27, .72), (.29, .5, .34), "apron", .06, 3, 0)], "apron", voxel=.014, smooth=8, tris=5000, dent=0)
    m = apron.modifiers.new("b", "BOOLEAN")
    m.operation, m.object, m.solver = "INTERSECT", pattern, "EXACT"
    apply_all(apron)
    bpy.data.objects.remove(pattern)
    finish(apron, "apron", 60)
    trim = [chain("bruno_strap", [(s * .118, -.212, .865), (s * .150, -.165, .935), (s * .135, -.06, 1.0), (s * .05, .05, 1.02)], .019, .018, "apron", voxel=.008, tris=420) for s in (-1, 1)]
    waist = lambda s, deg: (s * .366 * math.cos(math.radians(deg)), .02 + .322 * math.sin(math.radians(deg)), .53)
    trim += [chain("bruno_tie", [waist(s, d) for d in (-47, -20, 8, 36, 64, 90)], .017, .017, "apron", voxel=.008, tris=520) for s in (-1, 1)]
    trim += [ball("bruno_bow", (s * .07, .355, .555), (.068, .022, .045), "apron", (0, s * .35, 0), seg=16, dent=.003) for s in (-1, 1)]
    trim.append(meld("bruno_pocket", [ball("k", (0, -.326, .47), (.105, .022, .062), "apron_dark"), ball("k", (0, -.318, .43), (.095, .024, .055), "apron_dark")], "apron_dark", voxel=.008, smooth=4, tris=600, dent=.003))
    under(root, apron, *trim)
    spoon = [chain("bruno_spoon", [(-.190, -.345, .65), (-.235, -.350, .84), (-.275, -.350, .98)], .015, .014, "wood", voxel=.006, tris=420, smooth=3),
             ball("bruno_spoon", (-.292, -.350, 1.035), (.050, .022, .068), "wood", (0, -.28, 0), seg=18, dent=.002)]
    under(root, arm("bruno", "R", [(.235, -.02, .84), (.345, -.12, .68), (.27, -.28, .70), (.205, -.325, .755)], .088, .072, "bear", spoon))
    under(root, arm("bruno", "L", [(.235, -.02, .84), (.36, -.03, .68), (.375, -.075, .52), (.355, -.10, .44)], .088, .078, "bear"))
    for side in ("R", "L"):
        s = -1 if side == "R" else 1
        foot = meld("bruno_foot_" + side, [ball("f", (s * .17, -.09, .085), (.12, .165, .085), "bear"), ball("f", (s * .17, .0, .16), (.12, .13, .13), "bear")], "bear", voxel=.014, smooth=6, tris=1200)
        pads = [ball("bruno_pad", (s * .17, -.248, .085), (.055, .016, .045), "bear_light", seg=16)]
        pads += [ball("bruno_pad", (s * .17 + k * .042, -.236, .148 - abs(k) * .012), (.018, .012, .016), "bear_light", seg=12) for k in (-1, 0, 1)]
        under(root, foot, *pads)
    return root


# ---------- Pip, a mouse who knows too much ----------
def pip():
    body = meld("pip_body", [
        ball("a", (0, .02, .235), (.20, .19, .185), "mouse"),
        ball("b", (0, -.01, .38), (.14, .13, .13), "mouse"),
    ], "mouse", tris=3200)
    belly = ball("pip_belly", (0, -.075, .25), (.13, .125, .145), "mouse_light", dent=.003)
    head = meld("pip_head_mesh", [
        ball("a", (0, 0, .62), (.215, .20, .185), "mouse"),
        ball("b", (0, -.15, .575), (.10, .12, .08), "mouse"),
    ], "mouse", voxel=.012, smooth=7, tris=3600)
    face = [ball("pip_nose", (0, -.278, .592), (.031, .026, .026), "mouse_pink", seg=18)]
    face += eyes("pip", .098, -.176, .665, .030, .45)
    for s in (-1, 1):
        ear = meld("pip_ear", [ball("e", (s * .235, .035, .84), (.185, .040, .185), "mouse", (.05, s * .25, s * -.12)), ball("e", (s * .13, .03, .74), (.06, .035, .07), "mouse")],
                   "mouse", voxel=.011, smooth=5, tris=1500, dent=.004)
        face += [ear, ball("pip_earin", (s * .238, -.002, .842), (.138, .018, .138), "mouse_pink", (.05, s * .25, s * -.12), dent=.003)]
        for k in range(3):
            face.append(chain("pip_whisker", [(s * .06, -.225, .575 + k * .012), (s * .15, -.225, .570 + k * .026), (s * .225, -.20, .555 + k * .044)], .005, .0035, "bear_dark", voxel=.0032, steps=26, tris=130, smooth=1))
        face.append(ball("pip_tooth", (s * .0135, -.232, .517), (.013, .008, .022), "white", seg=12))
    # One raised eyebrow
    face.append(chain("pip_brow", [(.055, -.198, .738), (.098, -.182, .757), (.140, -.155, .748)], .010, .008, "bear_dark", voxel=.005, tris=200, smooth=2))
    face.append(chain("pip_brow", [(-.060, -.200, .712), (-.100, -.184, .714), (-.140, -.157, .706)], .010, .008, "bear_dark", voxel=.005, tris=200, smooth=2))
    tail = chain("pip_tail", [(0, .18, .12), (.05, .31, .06), (.17, .37, .07), (.25, .32, .16), (.22, .27, .26)], .024, .010, "mouse_pink", voxel=.007, tris=900)
    big = lathe("pip_button", (0, 0, 0), [(0, 0), (.085, 0), (.098, .012), (.098, .026), (.086, .036), (.070, .026), (0, .026)], "button", 32, amp=.001)
    big.rotation_euler = (math.pi / 2 - .15, 0, 0)
    big.location = (0, -.235, .33)
    apply_all(big)
    holes = [ball("pip_hole", (x, -.263 - z * .15, .333 + z), (.012, .006, .012), "bear_dark", seg=10) for x in (-.022, .022) for z in (-.022, .022)]
    strap = chain("pip_strap", [(-.12, -.055, .455), (-.03, -.145, .385), (.09, -.150, .285), (.175, -.075, .20)], .014, .014, "wood_dark", voxel=.006, tris=500, smooth=3)
    bag = meld("pip_bag", [ball("b", (.205, .0, .165), (.045, .085, .068), "wood"), ball("b", (.215, .0, .20), (.042, .088, .035), "wood")], "wood", voxel=.009, smooth=4, tris=700, dent=.003)
    stud = ball("pip_stud", (.262, -.005, .19), (.008, .022, .022), "bow", seg=14)
    root = pivot("pip", (0, 0, 0), [body, belly, tail, strap, bag, stud])
    pivot("pip_head", (0, 0, .46), [head] + face, root)
    under(root, arm("pip", "R", [(.115, -.03, .41), (.175, -.12, .34), (.10, -.235, .30)], .036, .032, "mouse", [big, *holes]))
    under(root, arm("pip", "L", [(.115, -.03, .41), (.175, -.12, .34), (.10, -.235, .30)], .036, .032, "mouse"))
    for side in ("R", "L"):
        s = -1 if side == "R" else 1
        foot = meld("pip_foot_" + side, [ball("f", (s * .095, -.09, .034), (.056, .105, .032), "mouse_pink")] + [ball("f", (s * .095 + k * .03, -.185, .026), (.017, .026, .017), "mouse_pink", seg=12) for k in (-1, 0, 1)],
                    "mouse_pink", voxel=.008, smooth=3, tris=700, dent=.002)
        under(root, foot)
    return root


# ---------- Colin, a goat with a napkin problem ----------
def colin():
    body = meld("colin_body", [
        ball("a", (0, .02, .46), (.245, .225, .25), "goat"),
        ball("b", (0, .01, .68), (.225, .205, .22), "goat"),
        ball("c", (0, 0, .87), (.165, .155, .15), "goat"),
        ball("t", (0, .24, .60), (.045, .055, .085), "goat", (-.5, 0, 0)),
        *[ball("w", (x, -.165 - (i % 2) * .012, z), (.055, .045, .075), "goat", (.25, 0, x)) for i, (x, z) in enumerate(((-.09, .80), (0, .77), (.09, .80), (-.05, .70), (.05, .70)))],
    ], "goat", voxel=.014, smooth=6, tris=4500)
    head = meld("colin_head_mesh", [
        ball("a", (0, 0, 1.17), (.175, .165, .175), "goat"),
        ball("b", (0, -.12, 1.07), (.125, .155, .125), "goat"),
        ball("c", (0, -.02, 1.33), (.075, .07, .05), "goat"),
        ball("d", (.045, -.045, 1.345), (.045, .045, .045), "goat"),
        ball("e", (-.04, -.05, 1.35), (.045, .045, .05), "goat"),
    ], "goat", voxel=.012, smooth=6, tris=4000)
    muzzle = meld("colin_muzzle", [ball("m", (0, -.215, 1.045), (.108, .078, .085), "goat_light"), ball("m", (.02, -.205, .99), (.085, .07, .048), "goat_light")], "goat_light", voxel=.009, smooth=5, tris=1300, dent=.003)
    face = [muzzle]
    for s in (-1, 1):
        face.append(ball("colin_nostril", (s * .032, -.288, 1.075), (.013, .008, .009), "hoof", (0, s * .5, 0), seg=10))
        # Sideways pupils, pointing at nothing in particular
        face.append(ball("colin_eyeball", (s * .128, -.105, 1.205), (.044, .040, .046), "goat_eye", (0, 0, s * .8), seg=20))
        face.append(ball("colin_eye", (s * .152, -.133, 1.205), (.027, .010, .0125), "eye", (0, 0, s * .8), seg=16))
        face.append(ball("colin_lid", (s * .129, -.104, 1.226), (.050, .046, .032), "goat", (.05, 0, s * .8), seg=18))
        ear = meld("colin_ear", [ball("e", (s * .215, .01, 1.175), (.095, .024, .046), "goat", (0, s * .45, 0)), ball("e", (s * .15, .01, 1.20), (.05, .03, .035), "goat")], "goat", voxel=.009, smooth=4, tris=600, dent=.003)
        face += [ear, ball("colin_earin", (s * .225, -.012, 1.168), (.062, .012, .026), "mouse_pink", (0, s * .45, 0), seg=16)]
        face.append(chain("colin_horn", [(s * .075, .0, 1.30), (s * .095, .015, 1.40), (s * .125, .07, 1.47), (s * .145, .14, 1.475)], .042, .014, "horn", voxel=.008, tris=900, smooth=2))
        for k in range(3):
            t = .25 + k * .2
            face.append(torus("colin_ring", (s * (.082 + k * .013), .008 + k * .020, 1.36 + k * .042), .036 - k * .005, .006, "hoof" if False else "horn", (-.25 - k * .35, s * .2, 0)))
    face.append(meld("colin_beard", [ball("b", (0, -.185, .925), (.045, .035, .05), "goat_light"), ball("b", (.008, -.19, .875), (.028, .024, .05), "goat_light"), ball("b", (-.004, -.182, .835), (.014, .013, .035), "goat_light")],
                     "goat_light", voxel=.008, smooth=3, tris=600, dent=.003))
    # The napkin. Part of it, anyway
    paper = box("colin_paper", (.105, -.315, 1.0), (.17, .007, .125), "paper", .003, 5, .012, (.25, .35, .35))
    face.append(paper)
    face.append(chain("colin_mouth", [(-.07, -.262, 1.008), (0, -.283, 1.012), (.08, -.258, 1.004)], .006, .006, "hoof", voxel=.004, tris=250, smooth=2))
    knot = ball("colin_tie", (0, -.205, .855), (.034, .026, .032), "tie", seg=16)
    tie = meld("colin_tie", [ball("k", (.012, -.238, .775), (.032, .014, .07), "tie", (.12, .1, 0)), ball("k", (.026, -.258, .675), (.045, .015, .075), "tie", (.1, .15, 0)), ball("k", (.036, -.262, .60), (.026, .013, .035), "tie", (0, .15, 0))],
               "tie", voxel=.008, smooth=4, tris=700, dent=.003)
    collar = torus("colin_collar", (0, -.01, .885), .172, .017, "tie", (.18, 0, 0))
    root = pivot("colin", (0, 0, 0), [body, knot, tie, collar])
    pivot("colin_head", (0, 0, .98), [head] + face, root)
    for side in ("R", "L"):
        s = -1 if side == "R" else 1
        hoof = ball("colin_hoof", (s * .295, -.105, .515), (.052, .056, .05), "hoof", seg=18, dent=.002)
        under(root, arm("colin", side, [(.185, .0, .82), (.275, -.02, .70), (.295, -.085, .56)], .062, .050, "goat", [hoof]))
        leg = chain("colin_leg_" + side, [(s * .12, .01, .34), (s * .125, .0, .20), (s * .125, -.01, .11)], .088, .066, "goat", voxel=.012, tris=800)
        toes = [ball("colin_hoof", (s * .125 + k * .031, -.035, .052), (.037, .068, .052), "hoof", (0, 0, k * .12), seg=18, dent=.002) for k in (-1, 1)]
        under(root, leg, *toes)
    return root


CAST = [gerald, margot, odette, bruno, pip, colin]
