"""The house in Blender, built from src/house-data.js, with two animated shots.

Run from the project folder:
  npm run blender          builds blender/house.blend
  npm run blender:render   also renders the animation to blender/house.mp4

Don't edit house.blend's geometry for lasting changes: the script overwrites
the file. Change src/house-data.js and run it again, or save a copy.

One timeline, two shots (markers switch the camera):
  Tour  the web page's camera path through both floors; the front door opens
        on the way in
  Day   the sun crossing the sky on 1 April, seen from the garden

The web model has X = length, Y = up, Z = width. Blender has Z up, so a web
point (x, y, z) is (x, -z, y) here.
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

with open(os.path.join(HERE, "house.json"), encoding="utf-8") as f:
    DATA = json.load(f)
HOUSE, OUTER, ROOF, STOREYS = DATA["house"], DATA["outer"], DATA["roof"], DATA["storeys"]
L, W, H = (HOUSE["inner"][k] for k in ("length", "width", "height"))
T = HOUSE["wallThickness"]
FPS = DATA["fps"]
DOOR_HEIGHT = DATA["doorHeight"]  # inner doorways

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def to_blender(p):
    return Vector((p[0], -p[2], p[1]))


# ---------- collections ----------

def collection(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or scene.collection).children.link(c)
    return c


# ---------- materials ----------

def linear(hex_color):
    """A web colour (sRGB) as the linear RGB Blender works in."""
    def channel(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(channel((hex_color >> s) & 255) for s in (16, 8, 0))


def material(name, color, roughness=0.8, **inputs):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    for key, value in inputs.items():
        bsdf.inputs[key].default_value = value
    mat.diffuse_color = (*color, 1)  # shown in the solid viewport
    return mat


def vary(mat, a, b, scale, stretch=(1, 1, 1)):
    """Blend the base colour between a and b with noise."""
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = stretch
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.3, 0.7
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*a, 1), (*b, 1)
    links.new(coord.outputs["Object"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
    links.new(noise.outputs[0], ramp.inputs[0])
    links.new(ramp.outputs[0], nodes["Principled BSDF"].inputs["Base Color"])


def glass_material():
    """Clear pane: see-through, with reflections at shallow angles."""
    mat = bpy.data.materials.new("Glass")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.remove(nodes["Principled BSDF"])
    clear, gloss = nodes.new("ShaderNodeBsdfTransparent"), nodes.new("ShaderNodeBsdfGlossy")
    gloss.inputs["Roughness"].default_value = 0.02
    fresnel, mix = nodes.new("ShaderNodeFresnel"), nodes.new("ShaderNodeMixShader")
    # From behind, Fresnel turns the IOR around, as if the ray were inside solid
    # glass, and the pane is black at shallow angles. Turn it back.
    geometry, ior = nodes.new("ShaderNodeNewGeometry"), nodes.new("ShaderNodeMapRange")
    ior.inputs["To Min"].default_value, ior.inputs["To Max"].default_value = 1.45, 1 / 1.45
    links.new(geometry.outputs["Backfacing"], ior.inputs["Value"])
    links.new(ior.outputs[0], fresnel.inputs["IOR"])
    links.new(fresnel.outputs[0], mix.inputs[0])
    links.new(clear.outputs[0], mix.inputs[1])
    links.new(gloss.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], nodes["Material Output"].inputs["Surface"])
    mat.diffuse_color = (0.6, 0.8, 0.9, 0.3)
    return mat


def shared_material(name, key):
    m = DATA["materials"][key]
    return material(name, linear(m["color"]), m["roughness"], Metallic=m["metalness"])


def finish_material(name):
    """A room finish (src/finishes.js): a colour, or an image that repeats. The
    faces' UVs are in meters, so they're divided by the size one image covers."""
    f = DATA["finishes"][name]
    mat = material(f"Finish {name}", linear(f.get("color", f.get("colors", [0])[len(f.get("colors", [0])) // 2])), f["roughness"])
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes["Principled BSDF"]
    if not f["files"]["color"]:
        return mat
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1 / f["size"][0], 1 / f["size"][1], 1)
    links.new(nodes.new("ShaderNodeUVMap").outputs[0], mapping.inputs["Vector"])

    def image(file, space):
        node = nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(os.path.join(HERE, "..", "public", "textures", file), check_existing=True)
        node.image.colorspace_settings.name = space
        if not node.image.packed_file:
            node.image.pack()  # so house.blend works without the files
        links.new(mapping.outputs["Vector"], node.inputs["Vector"])
        return node.outputs["Color"]

    links.new(image(f["files"]["color"], "sRGB"), bsdf.inputs["Base Color"])
    if f["files"]["relief"]:
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Distance"].default_value = f["relief"]
        links.new(image(f["files"]["relief"], "Non-Color"), bump.inputs["Height"])
        links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


SHARED = {
    "inner": shared_material("Inner wall", "inner"),
    "fixture": shared_material("Fixtures", "fixture"),
    "door": shared_material("Door", "door"),
    "door inside": shared_material("Door inside", "doorInside"),
    "handle": shared_material("Handle", "handle"),
    "frame": material("Window frame", linear(0xF2F2F0), 0.4),
    "oak": shared_material("Oak floor", "oak"),
    "pine": shared_material("Stairs", "pine"),
    "paving": material("Paving", linear(0xA9A59E), 0.9),
    "glass": glass_material(),
}
vary(SHARED["oak"], linear(0xA87D50), linear(0xC79E70), 6, (1, 12, 1))  # grain along the house
vary(SHARED["pine"], linear(0xAB7438), linear(0xCF9C60), 6, (1, 12, 1))
FINISHES = {name: finish_material(name) for name in DATA["finishes"]}
PART_MATERIALS = {
    key: material(f"Fixture {key}", linear(m["color"]), m["roughness"], Metallic=m["metalness"],
                  **({"Transmission Weight": 1} if "opacity" in m else {}))
    for key, m in DATA["fixtureMaterials"].items()
}
# Track spotlights: about 400 lumen in a 60 degree beam, on the same scale as
# the ceiling lamps further down.
SPOT = bpy.data.lights.new("Track spotlight", "SPOT")
SPOT.energy, SPOT.color, SPOT.shadow_soft_size = 0.8, (1.0, 0.72, 0.45), 0.025
SPOT.spot_size, SPOT.spot_blend = math.radians(60), 0.5
bulb = PART_MATERIALS["bulb"].node_tree.nodes["Principled BSDF"].inputs
bulb["Emission Color"].default_value, bulb["Emission Strength"].default_value = (1.0, 0.72, 0.45, 1), 20
vary(PART_MATERIALS["wood"], linear(0xDDBB95), linear(0xE8CCAB), 5, (8, 8, 0.6))  # upright grain
grass = material("Grass", linear(0xA8C49A), 1.0)
vary(grass, linear(0x7F9F6B), linear(0xA8C49A), 3)


# ---------- geometry ----------

def add_mesh(name, verts, faces, mat, coll, top_mat=None):
    """A solid with outward normals; `top_mat` covers its upward faces."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Merge the coplanar pieces the wall grid leaves behind.
    bmesh.ops.dissolve_limit(bm, angle_limit=0.001, verts=bm.verts, edges=bm.edges)
    bm.normal_update()
    if top_mat:
        for f in bm.faces:
            f.material_index = 1 if f.normal.z > 0.9 else 0
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    if top_mat:
        mesh.materials.append(top_mat)
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    return obj


BOX_FACES = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]


def box(name, x, y, z, mat, coll, place=to_blender, **kw):
    """A box from ranges (min, max) along each web axis, or a wall's axes."""
    verts = [place((a, b, c)) for a in x for b in y for c in z]
    return add_mesh(name, verts, BOX_FACES, mat, coll, **kw)


def prism(name, profile, z0, z1, mat, coll):
    """A profile in the web X-Y plane, extruded along Z."""
    n = len(profile)
    verts = [to_blender((x, y, z)) for z in (z0, z1) for x, y in profile]
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return add_mesh(name, verts, faces, mat, coll)


def loft(name, ring_a, ring_b, mat, coll, **kw):
    """A solid between two matching outlines of web points (x, y, z)."""
    n = len(ring_a)
    faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return add_mesh(name, [to_blender(p) for p in (*ring_a, *ring_b)], faces, mat, coll, **kw)


def flat_solid(name, outline, y0, y1, mat, coll, **kw):
    """A flat solid from an outline [[x, z], ...] between two heights."""
    return loft(name, [(x, y0, z) for x, z in outline], [(x, y1, z) for x, z in outline], mat, coll, **kw)


def wall(name, length, height, holes, mat, coll, place):
    """One solid wall with rectangular holes, in a wall's own axes:
    u along it, h up, d from the inner face (0) to the outer face (T)."""
    us = sorted({0, length, *(round(v, 6) for h in holes for v in h[:2])})
    hs = sorted({0, height, *(round(v, 6) for h in holes for v in h[2:])})

    def solid(i, j):
        if not (0 <= i < len(us) - 1 and 0 <= j < len(hs) - 1):
            return False
        u, h = (us[i] + us[i + 1]) / 2, (hs[j] + hs[j + 1]) / 2
        return not any(a < u < b and c < h < e for a, b, c, e in holes)

    verts, index, faces = [], {}, []

    def v(i, j, d):
        if (i, j, d) not in index:
            index[i, j, d] = len(verts)
            verts.append(place((us[i], hs[j], d * T)))
        return index[i, j, d]

    for i in range(len(us) - 1):
        for j in range(len(hs) - 1):
            if not solid(i, j):
                continue
            for d in (0, 1):
                faces.append((v(i, j, d), v(i + 1, j, d), v(i + 1, j + 1, d), v(i, j + 1, d)))
            # Close the sides that border a hole or the wall's end.
            for di, dj, a, b in ((-1, 0, (i, j), (i, j + 1)), (1, 0, (i + 1, j), (i + 1, j + 1)),
                                 (0, -1, (i, j), (i + 1, j)), (0, 1, (i, j + 1), (i + 1, j + 1))):
                if not solid(i + di, j + dj):
                    faces.append((v(*a, 0), v(*b, 0), v(*b, 1), v(*a, 1)))
    return add_mesh(name, verts, faces, mat, coll)


def wall_frame(origin, turn):
    """Maps a wall's own axes (u, h, d) to Blender. `turn` is about the vertical."""
    c, s = round(math.cos(turn)), round(math.sin(turn))
    ox, oz = origin
    return lambda p: to_blender((ox + p[0] * c + p[2] * s, p[1], oz - p[0] * s + p[2] * c))


def door_leaf(name, door, mid, sill, face, place, coll, angle):
    """A door and its handles, on a hinge: turn the hinge's Z to open it.
    `face` is the wall face it opens toward. A glazed door is a frame and pane."""
    th = door.get("leafThickness", 0.05)
    right = door.get("hinge") != "left"
    d = -1 if right else 1
    width, height = door["width"], door["height"]
    hinge_u = mid + door.get("center", 0) + (width / 2 if right else -width / 2)
    origin = place((hinge_u, sill, face))
    hinge = bpy.data.objects.new(f"{name} hinge", None)
    hinge.empty_display_size = 0.3
    hinge.location = origin
    coll.objects.link(hinge)

    def local(p):
        return place((hinge_u + p[0], sill + p[1], face + p[2])) - origin

    outward = 1 if door.get("opens") != "inward" else -1
    mid_d = -outward * th / 2

    def panel(part, a, b, h0, h1, depth, mat):
        return box(f"{name} {part}", sorted((d * a, d * b)), (h0, h1), (mid_d - depth / 2, mid_d + depth / 2), mat, coll, local)

    if door.get("glazed"):
        f = 0.1
        parts = [panel("leaf", *r, th, SHARED["door"]) for r in (
            (0, f, 0, height), (width - f, width, 0, height), (f, width - f, 0, f), (f, width - f, height - f, height))]
        pane = panel("glass", f, width - f, f, height - f, 0.006, SHARED["glass"])
        pane.visible_shadow = False
        parts.append(pane)
    else:
        rects, p = [(0, width, 0, height)], door.get("pane")
        if p:  # a small window with bars (also in src/house.js)
            a, b, lo, hi = (width - p["width"]) / 2, (width + p["width"]) / 2, p["bottom"], p["top"]
            rects = [(0, a, 0, height), (b, width, 0, height), (a, b, 0, lo), (a, b, hi, height)]
            for i in range(1, p["columns"]):
                x = a + (b - a) * i / p["columns"]
                rects.append((x - p["bar"] / 2, x + p["bar"] / 2, lo, hi))
            for i in range(1, p["rows"]):
                y = lo + (hi - lo) * i / p["rows"]
                rects.append((a, b, y - p["bar"] / 2, y + p["bar"] / 2))
        parts = [panel("leaf", *r, th, SHARED["door"]) for r in rects]
        if p:
            pane = panel("glass", a, b, lo, hi, 0.006, SHARED["glass"])
            pane.visible_shadow = False
            parts.append(pane)
        if door.get("whiteInside"):
            inner = mid_d - outward * (th / 2 + 0.002)
            parts += [box(f"{name} inside", sorted((d * r[0], d * r[1])), r[2:], (inner - 0.002, inner + 0.002),
                          SHARED["door inside"], coll, local) for r in rects]
    hu = d * (width - 0.12)
    for side in (1, -1):
        c = mid_d + side * (th / 2 + 0.035)
        parts.append(box(f"{name} handle", (hu - 0.07, hu + 0.07), (1.0375, 1.0625), (c - 0.0125, c + 0.0125),
                         SHARED["handle"], coll, local))
    for p in parts:
        p.parent = hinge
    sign = outward * (1 if right else -1)
    hinge["open_angle"] = math.radians(door.get("openAngle", 0)) * sign
    hinge.rotation_euler.z = hinge["open_angle"] * angle
    return hinge


def window(name, u0, u1, h0, h1, place, coll, bar=True):
    """Frame and pane. The web model leaves windows as plain holes."""
    f, d0, d1 = 0.06, T * 0.45, T * 0.8
    wall_hole = [(u0, u0 + f, h0, h1), (u1 - f, u1, h0, h1), (u0 + f, u1 - f, h0, h0 + f), (u0 + f, u1 - f, h1 - f, h1)]
    if bar and u1 - u0 > 1.3:  # wide windows get a bar in the middle
        m = (u0 + u1) / 2
        wall_hole.append((m - f / 2, m + f / 2, h0 + f, h1 - f))
    for a, b, c, e in wall_hole:
        box(f"{name} frame", (a, b), (c, e), (d0, d1), SHARED["frame"], coll, place)
    mid = (d0 + d1) / 2
    pane = box(f"{name} glass", (u0 + f, u1 - f), (h0 + f, h1 - f), (mid - 0.003, mid + 0.003), SHARED["glass"], coll, place)
    pane.visible_shadow = False


def build_house(root, palette, doors_open, ours):
    """The whole house, sorted into collections so storeys can be hidden."""
    prefix = root.name
    colors = DATA["palettes"][palette]
    wall_mat = material(f"{prefix} wall", linear(colors["wall"]), 0.8)
    slab_mat = material(f"{prefix} slab", linear(colors["slab"]), 0.9)
    roof_mat = material(f"{prefix} roof", linear(colors["roof"]), 0.9)
    shell = collection(f"{prefix}: outer walls", root)
    roof_coll = collection(f"{prefix}: roof", root)
    storey_colls = [collection(f"{prefix}: {s['name'].lower()}", root) for s in STOREYS]
    hinges = {}

    half_x, half_z = OUTER["length"] / 2, OUTER["width"] / 2
    walls = {
        "front": (OUTER["length"], wall_frame((-half_x, W / 2), 0)),
        "back": (OUTER["length"], wall_frame((half_x, -W / 2), math.pi)),
        "right": (W, wall_frame((L / 2, W / 2), math.pi / 2)),
        "left": (W, wall_frame((-L / 2, -W / 2), -math.pi / 2)),
    }
    for side, (length, place) in walls.items():
        openings = HOUSE["openings"][side]
        spans = []
        for o in openings:
            u0 = length / 2 + o["center"] - o["width"] / 2
            spans.append((u0, u0 + o["width"], o["sill"], o["sill"] + o["height"]))
        wall(f"wall-{side}", length, H, spans, wall_mat, shell, place)
        for o, (u0, u1, h0, h1) in zip(openings, spans):
            if o["type"] == "recess":
                storey = next(s for s in STOREYS if s["floor"] <= o["sill"] < s["floor"] + s["ceilingHeight"])
                top, back = storey["floor"] + storey["ceilingHeight"], T - o["depth"]
                door, mid = o["door"], (u0 + u1) / 2
                du = o["width"] / 2 + T + door["center"] - door["width"] / 2

                def back_place(p, place=place, u0=u0, h0=h0, back=back):
                    return place((u0 - T + p[0], h0 + p[1], back - T + p[2]))
                holes = [(du, du + door["width"], 0, door["height"])]
                for w in o.get("windows", []):
                    wu = o["width"] / 2 + T + w["center"] - w["width"] / 2
                    holes.append((wu, wu + w["width"], w["sill"], w["sill"] + w["height"]))
                    if not ours:  # ours is a detailed fixture
                        window("Window", *holes[-1], back_place, shell)
                wall("recess-back-wall", o["width"] + 2 * T, top - h0, holes, wall_mat, shell, back_place)
                for a, b in ((u0 - T, u0), (u1, u1 + T)):
                    box("recess-side-wall", (a, b), (h0, top), (back, 0), wall_mat, shell, place)
                if top > h1:
                    box("recess-soffit", (u0, u1), (h1, top), (back, 0), wall_mat, shell, place)
                hinges["front"] = door_leaf("Front door", door, mid, h0, back, place, shell, doors_open)
            elif o["type"] == "door" and o.get("hinge"):
                key = "patio" if h0 == 0 else "balcony"
                face = 0 if o.get("opens") == "inward" else T
                hinges[key] = door_leaf(f"{key.capitalize()} door", o, length / 2, h0, face, place, shell, doors_open)
            else:
                window("Window", u0, u1, h0, h1, place, shell, o.get("bar", True))

    # Floors. The ground floor slab is new here: the web model has grass there.
    box("ground-slab", (-half_x, half_x), (-0.3, 0), (-half_z, half_z), slab_mat, storey_colls[0], top_mat=SHARED["oak"])
    for s, below, outline, coll in zip(HOUSE["storeys"], STOREYS, DATA["slabs"], storey_colls[1:]):
        y = below["floor"] + below["ceilingHeight"]
        flat_solid(f"slab-above-{s['name']}", outline, y, y + s["slabThickness"],
                   slab_mat, coll, top_mat=SHARED["oak"])
    stairs = DATA["stairs"]
    for s in stairs["steps"]:
        under = s["top"] - stairs["board"]
        flat_solid("stair-riser", s["outline"], s["bottom"], under, SHARED["pine"], storey_colls[0])
        flat_solid("stair-tread", s["tread"], under, s["top"], SHARED["pine"], storey_colls[0])
    if ours:
        detailed_fixture({"name": "Stairs", "parts": stairs["parts"]}, storey_colls[0])
    box("attic-floor", (-half_x, half_x), (H, OUTER["height"]), (-half_z, half_z), slab_mat, roof_coll)

    # Gable roof and the triangles closing the attic
    eave, under, v = ROOF["halfSpan"] + ROOF["overhang"], ROOF["eaveUnderside"], ROOF["verticalThickness"]
    prism("roof", [(-eave, under), (0, ROOF["ridgeUnderside"]), (eave, under),
                   (eave, under + v), (0, ROOF["ridgeTop"]), (-eave, under + v)], -half_z, half_z, roof_mat, roof_coll)
    gable = [(-ROOF["halfSpan"], ROOF["wallTop"]), (ROOF["halfSpan"], ROOF["wallTop"]), (0, ROOF["ridgeUnderside"])]
    prism("gable-front", gable, W / 2, W / 2 + T, wall_mat, roof_coll)
    prism("gable-back", gable, -W / 2 - T, -W / 2, wall_mat, roof_coll)

    for s, coll in zip(STOREYS, storey_colls):
        floor, top = s["floor"], s["floor"] + s["ceilingHeight"]
        for x0, z0, x1, z1 in s["walls"]:
            box("inner-wall", (x0, x1), (floor, top), (z0, z1), SHARED["inner"], coll)
        for x0, z0, x1, z1 in s["lintels"]:
            box("inner-lintel", (x0, x1), (floor + DOOR_HEIGHT, top), (z0, z1), SHARED["inner"], coll)
        for f in s["fixtures"]:
            if ours and f["parts"]:
                detailed_fixture(f, coll)
                continue
            if f["overhead"]:
                continue
            x0, z0, x1, z1 = f["rect"]
            box(f"fixture-{f['name']}", (x0, x1), (floor, floor + f["height"]), (z0, z1), SHARED["fixture"], coll)
        # Patio and balcony.
        # The neighbours' patios are unknown, so they get grass.
        for zone in s["outside"]:
            if floor == 0 and not ours:
                continue
            if zone["parts"]:
                detailed_fixture(zone, coll)
                continue
            for x0, z0, x1, z1 in zone["rects"]:
                box(zone["name"], (x0, x1), (floor - 0.2, floor), (z0, z1), SHARED["paving"], coll)
        if ours:
            room_finishes(DATA["surfaces"][STOREYS.index(s)], coll)
            for lab in s["labels"]:
                room_label(lab, floor, labels_coll)
    return hinges


def detailed_fixture(f, coll):
    """A fixture from its parts: boxes, round tubes and curved solids (see src/fixtures.js)."""
    for p in f["parts"]:
        name = f"{f['name']} {p['name']}"
        if "light" in p:
            # A spotlight shines along its own -Z: straight down, unless aimed.
            data = SPOT
            if "beam" in p:
                data = SPOT.copy()
                data.spot_size = math.radians(p["beam"])
            light = bpy.data.objects.new(name, data)
            light.location = to_blender(p["light"])
            if "aim" in p:
                light.rotation_euler = (to_blender(p["aim"]) - light.location).to_track_quat("-Z", "Y").to_euler()
            coll.objects.link(light)
            continue
        mat = PART_MATERIALS[p["material"]]
        if "rings" in p:
            n, rings = len(p["rings"][0]), p["rings"]
            last = (len(rings) - 1) * n
            faces = [tuple(range(n)), tuple(range(last + n - 1, last - 1, -1))]
            faces += [(r + i, r + (i + 1) % n, r + n + (i + 1) % n, r + n + i) for r in range(0, last, n) for i in range(n)]
            obj = add_mesh(name, [to_blender(q) for ring in rings for q in ring], faces, mat, coll)
            obj.data.shade_smooth()
            obj.data.set_sharp_from_angle(angle=math.radians(35))
            if p["material"] == "clear-glass":
                obj.visible_shadow = False  # the light goes through
        elif "cylinder" in p:
            x, z = p["cylinder"]
            rings = [[(x + r * math.cos(a), y, z + r * math.sin(a)) for a in (math.tau * i / 24 for i in range(24))]
                     for r, y in zip((p["radius"], p["topRadius"]), p["y"])]
            obj = loft(name, *rings, mat, coll)
            if p["material"] == "bulb":
                obj.visible_shadow = obj.visible_diffuse = False  # the spotlight does the lighting
        elif "tube" in p:
            curve = bpy.data.curves.new(name, "CURVE")
            curve.dimensions = "3D"
            curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = p["radius"], 4, True
            spline = curve.splines.new("POLY")
            spline.points.add(len(p["tube"]) - 1)
            for point, at in zip(spline.points, p["tube"]):
                point.co = (*to_blender(at), 1)
            spline.use_smooth = True
            curve.materials.append(mat)
            coll.objects.link(bpy.data.objects.new(name, curve))
        else:
            x0, z0, x1, z1 = p["box"]
            obj = box(name, (x0, x1), p["y"], (z0, z1), mat, coll)
            if p["material"] == "frosted":
                obj.visible_shadow = False  # the light comes in


def room_finishes(surfaces, coll):
    """The faces covering walls, floors and ceilings (src/surfaces.js)."""
    for name, faces in surfaces.items():
        mesh = bpy.data.meshes.new(f"finish-{name}")
        mesh.from_pydata([to_blender(c) for f in faces for c in f["corners"]], [],
                         [tuple(range(4 * i, 4 * i + 4)) for i in range(len(faces))])
        uv = mesh.uv_layers.new(name="Meters")
        for i, p in enumerate(p for f in faces for p in f["uv"]):
            uv.data[i].uv = p
        mesh.materials.append(FINISHES[name])
        coll.objects.link(bpy.data.objects.new(f"finish-{name}", mesh))


def room_label(lab, floor, coll):
    """Room name lying on the floor, readable with the entrance at the bottom.
    Shown in the viewport only, not in renders."""
    for text, size, offset in ((lab["name"], 0.24, 0.05), (lab["sub"], 0.13, -0.2)):
        curve = bpy.data.curves.new(text, "FONT")
        curve.body = text
        curve.align_x = "CENTER"
        curve.size = min(size, lab["width"] / max(len(text), 1) * 1.7)
        obj = bpy.data.objects.new(f"Label {text}", curve)
        x, z = lab["at"]
        obj.location = (x - offset, -z, floor + 0.02)
        obj.rotation_euler.z = math.radians(90)
        obj.hide_render = True
        coll.objects.link(obj)


our_coll = collection("Our house")
labels_coll = collection("Room names")
hinges = build_house(our_coll, "ours", 1, True)

# The neighbours are one house, instanced, so they cost almost no memory.
neighbour = bpy.data.collections.new("Neighbour")
scene.collection.children.link(neighbour)
build_house(neighbour, "neighbour", 0, False)
scene.collection.children.unlink(neighbour)
row_coll = collection("Neighbours")
for i, n in enumerate(DATA["neighbours"]):
    (x, z), (sx, sz) = n["at"], n["scale"]
    inst = bpy.data.objects.new(f"Neighbour {i + 1}", None)
    inst.instance_type = "COLLECTION"
    inst.instance_collection = neighbour
    inst.location = to_blender((x, 0, z))
    inst.scale = (sx, sz, 1)  # -1 mirrors the house
    row_coll.objects.link(inst)

# Ceiling lamps (assumed): warm white, about 1500 lumen each on the same scale
# as the sun (4.0 here stands for about 100,000 lux). So they hardly show by
# day, as in reality, and light the rooms in the evening.
LAMP_WATTS, LAMP_RADIUS = 0.2, 0.1
WARM_WHITE = (1.0, 0.72, 0.45)
lamps_coll = collection("Lamps", our_coll)
globe_mat = material("Lamp globe", (1, 1, 1), 0.5, **{
    "Emission Color": (*WARM_WHITE, 1), "Emission Strength": LAMP_WATTS / (4 * math.pi ** 2 * LAMP_RADIUS ** 2)})
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=LAMP_RADIUS)
for f in bm.faces:
    f.smooth = True
globe_mesh = bpy.data.meshes.new("Lamp globe")
bm.to_mesh(globe_mesh)
bm.free()
globe_mesh.materials.append(globe_mat)
lamp_data = bpy.data.lights.new("Ceiling lamp", "POINT")  # shared: change one, change all
lamp_data.energy, lamp_data.color, lamp_data.shadow_soft_size = LAMP_WATTS, WARM_WHITE, LAMP_RADIUS
for lamp in DATA["lamps"]:
    light = bpy.data.objects.new("Ceiling lamp", lamp_data)
    globe = bpy.data.objects.new("Lamp globe", globe_mesh)
    globe.visible_shadow = globe.visible_diffuse = False  # the point light does the lighting
    for o in (light, globe):
        o.location = to_blender(lamp["at"])
        lamps_coll.objects.link(o)

site = collection("Site")
# 2 cm below the floors, so the two surfaces don't flicker where they meet
ground = add_mesh("Ground", [(-1000, -1000, -0.02), (1000, -1000, -0.02), (1000, 1000, -0.02), (-1000, 1000, -0.02)],
                  [(0, 1, 2, 3)], grass, site)
if ground.data.polygons[0].normal.z < 0:
    ground.data.flip_normals()


# ---------- animation ----------

def fcurves(datablock):
    anim = datablock.animation_data
    return [fc for layer in anim.action.layers for strip in layer.strips
            for bag in strip.channelbags if bag.slot == anim.action_slot for fc in bag.fcurves]


def set_interpolation(datablock, mode, only=None):
    for fc in fcurves(datablock):
        for k in fc.keyframe_points:
            if only is None or round(k.co.x) in only:
                k.interpolation = mode


TOUR, SUN_DAY = DATA["tour"], DATA["sunDay"]
TOUR_START, TOUR_END = 1, len(TOUR)
DAY_START, DAY_END = TOUR_END + 1, TOUR_END + len(SUN_DAY)
scene.render.fps = FPS
scene.frame_start, scene.frame_end = TOUR_START, DAY_END

shots = collection("Cameras")


def camera(name, target_name):
    data = bpy.data.cameras.new(name)
    data.sensor_fit = "VERTICAL"
    data.angle = math.radians(45)  # as on the web page
    data.clip_start, data.clip_end = 0.05, 3000
    cam = bpy.data.objects.new(name, data)
    target = bpy.data.objects.new(target_name, None)
    target.empty_display_size = 0.4
    for o in (cam, target):
        shots.objects.link(o)
    track = cam.constraints.new("TRACK_TO")
    track.target, track.track_axis, track.up_axis = target, "TRACK_NEGATIVE_Z", "UP_Y"
    return cam, target


# Tour: a key every 6 frames (0.25 s), so the path stays easy to edit.
tour_cam, tour_target = camera("Tour camera", "Tour look-at")
for i in range(0, len(TOUR), 6):
    tour_cam.location = to_blender(TOUR[i]["position"])
    tour_target.location = to_blender(TOUR[i]["target"])
    for o in (tour_cam, tour_target):
        o.keyframe_insert("location", frame=TOUR_START + i)

# The front door swings open while the camera walks from 8 m to 3.5 m away.
hinge = hinges["front"]
xs = [p["position"][0] - L / 2 for p in TOUR]
open_from = TOUR_START + next(i for i, x in enumerate(xs) if x < 8)
open_to = TOUR_START + next(i for i, x in enumerate(xs) if x < 3.5)
for frame, amount in ((open_from, 0), (open_to, 1)):
    hinge.rotation_euler.z = hinge["open_angle"] * amount
    hinge.keyframe_insert("rotation_euler", index=2, frame=frame)

# Day: a fixed camera above the garden.
day_cam, day_target = camera("Day camera", "Day look-at")
day_cam.location = to_blender((-27, 7.5, 13))
day_target.location = to_blender((-5, 4.2, -1.5))

for name, frame, cam in (("Tour", TOUR_START, tour_cam), ("Day", DAY_START, day_cam)):
    marker = scene.timeline_markers.new(name, frame=frame)
    marker.camera = cam
scene.camera = tour_cam


# ---------- sun and sky ----------

def smoothstep(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


sun_data = bpy.data.lights.new("Sun", "SUN")
sun_data.angle = math.radians(0.53)
sun = bpy.data.objects.new("Sun", sun_data)
site.objects.link(sun)
sun_target = bpy.data.objects.new("Sun aims here", None)
site.objects.link(sun_target)
aim = sun.constraints.new("TRACK_TO")
aim.target, aim.track_axis, aim.up_axis = sun_target, "TRACK_NEGATIVE_Z", "UP_Y"

world = bpy.data.worlds.new("Sky")
scene.world = world
world.use_nodes = True
sky = world.node_tree.nodes.new("ShaderNodeTexSky")
sky.sky_type = "MULTIPLE_SCATTERING"
sky.sun_disc = False  # the sun lamp gives the direct light
background = world.node_tree.nodes["Background"]
world.node_tree.links.new(sky.outputs[0], background.inputs["Color"])
SUN_ENERGY, SKY_STRENGTH = 4.0, 0.07
background.inputs["Strength"].default_value = SKY_STRENGTH
WARM, WHITE = Vector(linear(0xFFB06A)), Vector((1, 1, 1))


def key_sun(state, frame):
    direction, elevation = to_blender(state["direction"]), state["elevation"]
    sun.location = direction * 60
    sun.keyframe_insert("location", frame=frame)
    # Fade around the horizon and warm up when low, as on the web page.
    sun_data.energy = SUN_ENERGY * smoothstep(-1, 3, elevation)
    sun_data.color = WARM.lerp(WHITE, smoothstep(2, 20, elevation))
    sun_data.keyframe_insert("energy", frame=frame)
    sun_data.keyframe_insert("color", frame=frame)
    sky.sun_elevation = math.radians(elevation)
    # The sky's rotation runs clockwise from +Y, seen from above.
    rotation = math.atan2(direction.x, direction.y)
    if key_sun.last is not None:  # keep turning the same way past 360°
        rotation += 2 * math.pi * round((key_sun.last - rotation) / (2 * math.pi))
    key_sun.last = rotation
    sky.sun_rotation = rotation
    sky.keyframe_insert("sun_elevation", frame=frame)
    sky.keyframe_insert("sun_rotation", frame=frame)


key_sun.last = None
key_sun(DATA["tourSun"], TOUR_START)
key_sun.last = None
for i in range(0, len(SUN_DAY), 4):
    key_sun(SUN_DAY[i], DAY_START + i)
for block in (sun, sun_data, world.node_tree):
    set_interpolation(block, "LINEAR")
    set_interpolation(block, "CONSTANT", only={TOUR_START})  # jump, don't glide, between shots


# ---------- render settings ----------

scene.render.engine = "CYCLES" if "--cycles" in ARGS else "BLENDER_EEVEE"
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
# Like an eye adjusting: brighter once the camera is through the door.
inside = TOUR_START + next(i for i, x in enumerate(xs) if x < 0)
for frame, exposure in ((TOUR_START, 0.4), (inside - 12, 0.4), (inside + 24, 1.5), (TOUR_END, 1.5), (DAY_START, 0.4)):
    scene.view_settings.exposure = exposure
    scene.keyframe_insert("view_settings.exposure", frame=frame)
set_interpolation(scene, "LINEAR")
scene.eevee.taa_render_samples = 32
scene.eevee.use_raytracing = True
scene.cycles.samples = 64
scene.cycles.use_denoising = True
if scene.render.engine == "CYCLES":
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = True
    scene.cycles.device = "GPU"

scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "house.blend"))
