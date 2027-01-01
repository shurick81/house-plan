"""Realistic stills of the living room, rendered with Cycles (traced light).

Run from the project folder, after npm run blender:
  blender -b blender/house.blend -P blender/stills.py

Writes blender/still-morning.png (10:00), still-afternoon.png (15:30) and
still-evening.png (21:30, lamps only), all on 1 April. house.blend isn't changed.
"""
import json
import math
import os

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(HERE, "house.json"), encoding="utf-8") as f:
    DATA = json.load(f)
inner = DATA["house"]["inner"]
scene = bpy.context.scene
sun = bpy.data.objects["Sun"]
tree = scene.world.node_tree
sky = next(n for n in tree.nodes if n.type == "TEX_SKY")

# These lights are set by hand here, so drop their animation.
for block in (scene, sun, sun.data, tree):
    block.animation_data_clear()
scene.timeline_markers.clear()


def point(u, v, h):
    """The floor plans' frame: u from the left wall, v from the garden wall."""
    return Vector((v - inner["length"] / 2, u - inner["width"] / 2, h))


cam = bpy.data.objects.new("Still camera", bpy.data.cameras.new("Still camera"))
scene.collection.objects.link(cam)
cam.data.lens, cam.data.clip_start = 20, 0.05
cam.location = point(5.6, 5.3, 1.5)
cam.rotation_euler = (point(2.6, 0.6, 0.95) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for device in prefs.devices:
    device.use = True
scene.cycles.device = "GPU"
scene.cycles.samples = 128
scene.cycles.use_denoising = True
scene.cycles.max_bounces = scene.cycles.diffuse_bounces = 8
scene.render.resolution_x, scene.render.resolution_y = 1280, 720

# Name, sun strength, exposure (the eye adapts: the evening is far darker)
for name, strength, exposure in (("morning", 4.0, 2.5), ("afternoon", 4.0, 1.5), ("evening", 0.0, 5.0)):
    s = DATA["stills"][name]
    x, y, z = s["direction"]
    direction = Vector((x, -z, y))
    sun.location, sun.data.energy, sun.data.color = direction * 60, strength, (1, 0.95, 0.88)
    sky.sun_elevation = math.radians(s["elevation"])
    sky.sun_rotation = math.atan2(direction.x, direction.y)
    scene.view_settings.exposure = exposure
    scene.render.filepath = os.path.join(HERE, f"still-{name}.png")
    bpy.ops.render.render(write_still=True)
    print(f"Wrote still-{name}.png (sun {s['elevation']:.0f} degrees up, bearing {s['azimuth']:.0f})")
