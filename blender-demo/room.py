"""Demo interior: a 4 x 4 m room with a window, a floor lamp and a chair.

Run from the project folder:
  /Applications/Blender.app/Contents/MacOS/Blender -b -P blender-demo/room.py

Writes, next to this script:
  room.blend      the scene, to open and explore in Blender
  room-day.png    afternoon sun through the window, lamp off
  room-evening.png  dusk outside, lamp on
  ../public/room/room.glb  the geometry and materials, for the web page room.html
"""
import math
import os

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))

# Room inside size, meters
W, D, H = 4.0, 4.0, 2.6
T = 0.2  # wall thickness
# Window in the back wall (y = D)
WIN_X0, WIN_X1 = 1.2, 2.8
WIN_Z0, WIN_Z1 = 0.9, 2.2

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ---------- helpers ----------

def material(name, color, roughness=0.5, **inputs):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    for key, value in inputs.items():
        bsdf.inputs[key].default_value = value
    return mat


def box(name, x0, x1, y0, y1, z0, z1, mat, bevel=0.0):
    """An axis-aligned box from corner to corner."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.active_object
    obj.name = name
    obj.location = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    obj.scale = (x1 - x0, y1 - y0, z1 - z0)
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
    return obj


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


# ---------- materials ----------

wall_mat = material("Wall paint", (0.85, 0.83, 0.79), 0.9)
ceiling_mat = material("Ceiling", (0.9, 0.9, 0.9), 0.9)
frame_mat = material("Window frame", (0.95, 0.95, 0.95), 0.4)
oak_mat = material("Oak", (0.55, 0.36, 0.2), 0.45)
metal_mat = material("Black metal", (0.02, 0.02, 0.02), 0.35, Metallic=1.0)
glass_mat = material("Glass", (1, 1, 1), 0.0, **{"Transmission Weight": 1.0, "IOR": 1.5})

# Floor: oak planks, 18 cm wide, from a wave texture
floor_mat = material("Oak floor", (0.5, 0.33, 0.18), 0.35)
nodes, links = floor_mat.node_tree.nodes, floor_mat.node_tree.links
bsdf = nodes["Principled BSDF"]
coord = nodes.new("ShaderNodeTexCoord")
planks = nodes.new("ShaderNodeTexWave")
planks.wave_type = "BANDS"
planks.bands_direction = "X"
planks.inputs["Scale"].default_value = 1.0 / 0.18 / math.pi / 2 * 6  # ~planks per meter
planks.inputs["Distortion"].default_value = 0.0
grain = nodes.new("ShaderNodeTexNoise")
grain.inputs["Scale"].default_value = 40
ramp = nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = (0.36, 0.22, 0.11, 1)
ramp.color_ramp.elements[1].color = (0.62, 0.43, 0.25, 1)
mix = nodes.new("ShaderNodeMath")
mix.operation = "MULTIPLY_ADD"
mix.inputs[1].default_value = 0.35
links.new(coord.outputs["Object"], planks.inputs["Vector"])
links.new(coord.outputs["Object"], grain.inputs["Vector"])
links.new(grain.outputs["Fac"], mix.inputs[0])
links.new(planks.outputs["Fac"], mix.inputs[2])
links.new(mix.outputs[0], ramp.inputs["Fac"])
links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

# Lamp shade: fabric that lets warm light through
shade_mat = bpy.data.materials.new("Linen shade")
shade_mat.use_nodes = True
sn, sl = shade_mat.node_tree.nodes, shade_mat.node_tree.links
sn.remove(sn["Principled BSDF"])
diffuse = sn.new("ShaderNodeBsdfDiffuse")
diffuse.inputs["Color"].default_value = (0.9, 0.85, 0.75, 1)
translucent = sn.new("ShaderNodeBsdfTranslucent")
translucent.inputs["Color"].default_value = (1.0, 0.85, 0.6, 1)
shade_mix = sn.new("ShaderNodeMixShader")
shade_mix.inputs["Fac"].default_value = 0.6
sl.new(diffuse.outputs[0], shade_mix.inputs[1])
sl.new(translucent.outputs[0], shade_mix.inputs[2])
sl.new(shade_mix.outputs[0], sn["Material Output"].inputs["Surface"])


# ---------- room ----------

box("Floor", -T, W + T, -T, D + T, -T, 0, floor_mat)
box("Ceiling", -T, W + T, -T, D + T, H, H + T, ceiling_mat)
box("Wall left", -T, 0, 0, D, 0, H, wall_mat)
box("Wall right", W, W + T, 0, D, 0, H, wall_mat)
box("Wall front", -T, W + T, -T, 0, 0, H, wall_mat)
# Back wall, built around the window opening
box("Wall back left", -T, WIN_X0, D, D + T, 0, H, wall_mat)
box("Wall back right", WIN_X1, W + T, D, D + T, 0, H, wall_mat)
box("Wall back below", WIN_X0, WIN_X1, D, D + T, 0, WIN_Z0, wall_mat)
box("Wall back above", WIN_X0, WIN_X1, D, D + T, WIN_Z1, H, wall_mat)
# Baseboard
box("Baseboard", 0, W, D - 0.012, D, 0, 0.07, frame_mat)

# Window: frame, a mullion in the middle, glass, a sill
F = 0.05  # frame profile
fy0, fy1 = D + 0.08, D + 0.14
box("Frame bottom", WIN_X0, WIN_X1, fy0, fy1, WIN_Z0, WIN_Z0 + F, frame_mat)
box("Frame top", WIN_X0, WIN_X1, fy0, fy1, WIN_Z1 - F, WIN_Z1, frame_mat)
box("Frame left", WIN_X0, WIN_X0 + F, fy0, fy1, WIN_Z0, WIN_Z1, frame_mat)
box("Frame right", WIN_X1 - F, WIN_X1, fy0, fy1, WIN_Z0, WIN_Z1, frame_mat)
mid = (WIN_X0 + WIN_X1) / 2
box("Mullion", mid - F / 2, mid + F / 2, fy0, fy1, WIN_Z0, WIN_Z1, frame_mat)
glass = box("Glass", WIN_X0, WIN_X1, D + 0.105, D + 0.115, WIN_Z0, WIN_Z1, glass_mat)
glass.visible_shadow = False  # let sunlight pass; glass caustics are slow and noisy
box("Sill", WIN_X0 - 0.05, WIN_X1 + 0.05, D - 0.04, D + 0.08, WIN_Z0 - 0.025, WIN_Z0, frame_mat, 0.005)


# ---------- chair (45 x 45 cm, seat at 45 cm) ----------

cx, cy = 1.6, 2.5  # seat center
s, leg = 0.45, 0.035
x0, x1, y0, y1 = cx - s / 2, cx + s / 2, cy - s / 2, cy + s / 2
parts = [
    box("Chair seat", x0, x1, y0, y1, 0.42, 0.45, oak_mat, 0.008),
    box("Chair back", x0, x1, y1 - 0.03, y1, 0.62, 0.85, oak_mat, 0.008),
]
for i, (lx, ly) in enumerate([(x0, y0), (x1 - leg, y0), (x0, y1 - leg), (x1 - leg, y1 - leg)]):
    top = 0.85 if ly > cy else 0.42  # back legs rise to hold the backrest
    parts.append(box(f"Chair leg {i}", lx, lx + leg, ly, ly + leg, 0, top, oak_mat, 0.005))
bpy.ops.object.select_all(action="DESELECT")
for p in parts:
    p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
chair = bpy.context.active_object
chair.name = "Chair"
# Turn it a little towards the window
bpy.context.scene.cursor.location = (cx, cy, 0)
bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
chair.rotation_euler.z = math.radians(200)


# ---------- floor lamp (1.6 m) ----------

lx, ly = 0.55, 3.1
bpy.ops.mesh.primitive_cylinder_add(radius=0.15, depth=0.02, location=(lx, ly, 0.01))
bpy.context.active_object.name = "Lamp base"
bpy.context.active_object.data.materials.append(metal_mat)
bpy.ops.mesh.primitive_cylinder_add(radius=0.012, depth=1.45, location=(lx, ly, 0.745))
bpy.context.active_object.name = "Lamp pole"
bpy.context.active_object.data.materials.append(metal_mat)
bpy.ops.mesh.primitive_cone_add(
    vertices=64, radius1=0.24, radius2=0.15, depth=0.3,
    end_fill_type="NOTHING", location=(lx, ly, 1.45),
)
shade = bpy.context.active_object
shade.name = "Lamp shade"
shade.data.materials.append(shade_mat)
shade.modifiers.new("Thickness", "SOLIDIFY").thickness = 0.004
bpy.ops.object.shade_smooth()

bulb_data = bpy.data.lights.new("Lamp bulb", "POINT")
bulb_data.shadow_soft_size = 0.04
bulb_data.color = (1.0, 0.72, 0.42)  # about 2700 K
bulb = bpy.data.objects.new("Lamp bulb", bulb_data)
bulb.location = (lx, ly, 1.42)
scene.collection.objects.link(bulb)


# ---------- sun and sky ----------

SUN_ELEVATION, SUN_AZIMUTH = 32, 20  # degrees; azimuth 0 = straight in through the window
sun_data = bpy.data.lights.new("Sun", "SUN")
sun_data.angle = math.radians(0.53)
sun = bpy.data.objects.new("Sun", sun_data)
scene.collection.objects.link(sun)
el, az = math.radians(SUN_ELEVATION), math.radians(SUN_AZIMUTH)
towards_sun = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
sun.rotation_euler = (-towards_sun).to_track_quat("-Z", "Y").to_euler()

world = bpy.data.worlds.new("Sky")
scene.world = world
world.use_nodes = True
wn = world.node_tree.nodes
sky = wn.new("ShaderNodeTexSky")
for kind in ("MULTIPLE_SCATTERING", "NISHITA", "HOSEK_WILKIE"):
    try:
        sky.sky_type = kind
        break
    except TypeError:
        pass
if hasattr(sky, "sun_disc"):
    sky.sun_disc = False  # the sun lamp does the direct light
if hasattr(sky, "sun_elevation"):
    sky.sun_elevation = el
    sky.sun_rotation = math.radians(90) - az
background = wn["Background"]
world.node_tree.links.new(sky.outputs["Color"], background.inputs["Color"])


# ---------- camera ----------

cam_data = bpy.data.cameras.new("Camera")
cam_data.lens = 20
cam = bpy.data.objects.new("Camera", cam_data)
cam.location = (3.6, 0.35, 1.45)
scene.collection.objects.link(cam)
look_at(cam, (1.4, 3.4, 1.0))
scene.camera = cam


# ---------- render settings ----------

scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for device in prefs.devices:
    device.use = True
scene.cycles.device = "GPU"
scene.cycles.samples = 256
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 8
scene.render.resolution_x, scene.render.resolution_y = 1600, 900
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"


def render(path, sun_strength, sky_strength, bulb_watts, exposure):
    sun_data.energy = sun_strength
    background.inputs["Strength"].default_value = sky_strength
    bulb_data.energy = bulb_watts
    scene.view_settings.exposure = exposure
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("Wrote", path)


# Day: sun through the window, lamp off
render(os.path.join(HERE, "room-day.png"), sun_strength=4.0, sky_strength=0.35, bulb_watts=0, exposure=0.0)
# Evening: dim blue dusk outside, lamp on
sun_data.color = (1.0, 0.55, 0.3)
render(os.path.join(HERE, "room-evening.png"), sun_strength=0.0, sky_strength=0.02, bulb_watts=60, exposure=0.5)

# Save the day setup, so opening the file shows daylight
sun_data.color = (1, 1, 1)
sun_data.energy = 4.0
background.inputs["Strength"].default_value = 0.35
bulb_data.energy = 60
scene.view_settings.exposure = 0.0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "room.blend"))

# For the web page (room.html), served by Vite from public/
web_dir = os.path.join(HERE, "..", "public", "room")
os.makedirs(web_dir, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(web_dir, "room.glb"), export_lights=True)
print("Done")
