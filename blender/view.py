"""One Cycles still from the camera and sun in a link copied from the 3D page.
Started by blender/view.js, which passes the numbers as JSON. house.blend isn't changed.
"""
import json
import math
import sys

import bpy
from mathutils import Vector

VIEW = json.loads(sys.argv[sys.argv.index("--") + 1])
scene = bpy.context.scene
sun = bpy.data.objects["Sun"]
tree = scene.world.node_tree
sky = next(n for n in tree.nodes if n.type == "TEX_SKY")

# These are set by hand here, so drop their animation.
for block in (scene, sun, sun.data, tree):
    block.animation_data_clear()
scene.timeline_markers.clear()
# The front door is animated in the video; on the web page it stands open.
for obj in bpy.data.objects:
    if "open_angle" in obj and obj.animation_data:
        obj.animation_data_clear()
        obj.rotation_euler.z = obj["open_angle"]


def to_blender(p):
    return Vector((p[0], -p[2], p[1]))


def smoothstep(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


position, target = to_blender(VIEW["position"]), to_blender(VIEW["target"])
data = bpy.data.cameras.new("Link camera")
data.sensor_fit, data.angle = "VERTICAL", math.radians(VIEW["fov"])
data.clip_start, data.clip_end = VIEW["near"], 3000
cam = bpy.data.objects.new("Link camera", data)
cam.location = position
cam.rotation_euler = (target - position).to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(cam)
scene.camera = cam

# Near a photo stop the tour's lens skips what's closest, which can cut a wall or
# the wardrobe open. The web page sees through the insides; do the same here
# instead of showing them black.
if VIEW["near"] > 0.05:
    for mat in bpy.data.materials:
        nodes = mat.node_tree.nodes if mat.node_tree else []
        output = next((n for n in nodes if n.type == "OUTPUT_MATERIAL" and n.inputs["Surface"].links), None)
        if not output:
            continue
        link = mat.node_tree.links.new
        both = nodes.new("ShaderNodeMath")
        both.operation = "MULTIPLY"
        link(nodes.new("ShaderNodeNewGeometry").outputs["Backfacing"], both.inputs[0])
        link(nodes.new("ShaderNodeLightPath").outputs["Is Camera Ray"], both.inputs[1])
        mix = nodes.new("ShaderNodeMixShader")
        surface = output.inputs["Surface"].links[0].from_socket
        link(both.outputs[0], mix.inputs[0])
        link(surface, mix.inputs[1])
        link(nodes.new("ShaderNodeBsdfTransparent").outputs[0], mix.inputs[2])
        link(mix.outputs[0], output.inputs["Surface"])

# The sun and sky, as key_sun() in house.py sets them.
elevation, direction = VIEW["sun"]["elevation"], to_blender(VIEW["sun"]["direction"])
sun.location = direction * 60
sun.data.energy = 4 * smoothstep(-1, 3, elevation)
WARM, WHITE = Vector((1, 0.434, 0.144)), Vector((1, 1, 1))
sun.data.color = WARM.lerp(WHITE, smoothstep(2, 20, elevation))
sky.sun_elevation = math.radians(elevation)
sky.sun_rotation = math.atan2(direction.x, direction.y)

# Like an eye adjusting: brighter indoors, and brighter still after dark.
day, night = (2.0, 5.0) if VIEW["inside"] else (0.4, 4.0)
exposure = VIEW["exposure"]
scene.view_settings.exposure = (
    night + (day - night) * smoothstep(-8, 10, elevation) if exposure is None else exposure)

scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for device in prefs.devices:
    device.use = True
scene.cycles.device = "GPU"
scene.cycles.samples = VIEW["samples"]
scene.cycles.use_denoising = True
scene.cycles.max_bounces = scene.cycles.diffuse_bounces = 8
# `width` is the longer side, so a phone's upright view isn't rendered huge.
size, aspect = VIEW["width"], VIEW["aspect"]
scene.render.resolution_x = round(size * min(1, aspect))
scene.render.resolution_y = round(size / max(1, aspect))
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = VIEW["output"]
bpy.ops.render.render(write_still=True)
