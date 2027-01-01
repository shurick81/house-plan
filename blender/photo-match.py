"""A room as in one of the seller's photos, rendered with Cycles for the web
page's photo comparison.

Run from the project folder, after npm run blender:
  blender -b blender/house.blend -P blender/photo-match.py -- <view>

<view> is a key in src/photo-view.js, such as kitchen.
Writes public/views/<view name>-render.jpg. house.blend isn't changed. The camera comes
from src/photo-view.js. The light is an even white sky, as on the photo's
overcast day. The assumed ceiling lamps are left out, unless the view has `lamps`.
For a quick test: add  <width> <samples> <output file>
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if not ARGS:
    sys.exit("Which view? Add  -- <view>, a key in src/photo-view.js")
WIDTH, SAMPLES = (int(a) for a in ARGS[1:3]) if len(ARGS) > 1 else (1800, 64)

with open(os.path.join(HERE, "house.json"), encoding="utf-8") as f:
    VIEW = next(v for v in json.load(f)["photoViews"] if v["key"] == ARGS[0])
OUTPUT = ARGS[3] if len(ARGS) > 3 else os.path.join(HERE, "..", "public", "views", f"{VIEW['name']}-render.jpg")
scene = bpy.context.scene
tree = scene.world.node_tree
for block in (scene, bpy.data.objects["Sun"].data, tree):
    block.animation_data_clear()
scene.timeline_markers.clear()

position, target = (Vector((x, -z, y)) for x, y, z in (VIEW["position"], VIEW["target"]))
data = bpy.data.cameras.new("Photo camera")
data.sensor_fit, data.angle = "VERTICAL", math.radians(VIEW["fov"])
data.clip_start = VIEW["near"]
cam = bpy.data.objects.new("Photo camera", data)
cam.location = position
cam.rotation_euler = (target - position).to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(cam)
scene.camera = cam

bpy.data.objects["Sun"].hide_render = True
DAYLIGHT = (0.93, 0.97, 1)
for obj in bpy.data.collections["Lamps"].objects:
    # Lamps that stay on stand in for daylight: its colour, and no visible globe.
    if VIEW.get("lamps") and obj.type == "LIGHT":
        obj.data.color = DAYLIGHT
    else:
        obj.hide_render = True
for obj in bpy.data.objects:
    if obj.name.startswith(tuple(VIEW.get("hide", []))):
        obj.visible_camera = False

for obj in bpy.data.objects:
    if obj.type == "LIGHT" and obj.name.startswith(tuple(VIEW.get("off", []))):
        obj.hide_render = True
    elif VIEW.get("lamps") and obj.type == "LIGHT" and obj.data.type == "SPOT":
        obj.data.color = DAYLIGHT

background = tree.nodes["Background"]
for link in list(background.inputs["Color"].links):
    tree.links.remove(link)
background.inputs["Color"].default_value = (*DAYLIGHT, 1)
background.inputs["Strength"].default_value = 1

scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for device in prefs.devices:
    device.use = True
scene.cycles.device = "GPU"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = scene.cycles.diffuse_bounces = 10
scene.view_settings.exposure = VIEW.get("exposure", 4.7)
scene.render.resolution_x, scene.render.resolution_y = WIDTH, round(WIDTH / VIEW["aspect"])
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 90
scene.render.filepath = os.path.abspath(OUTPUT)
bpy.ops.render.render(write_still=True)
