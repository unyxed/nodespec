"""Procedural NODESPEC workstation model built in Blender -> GLB.

Run headless:
    blender --background --python blender/build_workstation.py

Outputs:
    public/models/workstation.glb   (named layer groups for R3F animation)
    /tmp/opencode/nodespec-video/blender-preview.png  (Cycles hero preview)

Layer empties (glTF node names): base, motherboard, ram, heatsink,
gpuPrimary, gpuSecondary, radiator, shroud, rackKit.
Blender axes: X = chassis length (rear I/O panel at -X), Y = width
(open long side at -Y), Z = up. glTF exporter converts to Y-up.
"""
import math
import os
import random

import bpy
import numpy as np
from mathutils import Vector

random.seed(7)
np.random.seed(7)

OUT_GLB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "models", "workstation.glb")
PREVIEW_PNG = "/tmp/opencode/nodespec-video/blender-preview.png"


# ---------------------------------------------------------------- utilities
def srgb(hex_color):
    h = hex_color.lstrip("#")
    vals = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in vals)


def clean_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.images, bpy.data.cameras, bpy.data.lights):
        for item in list(coll):
            if item.users == 0:
                coll.remove(item)


def make_image(name, width, height, painter):
    img = bpy.data.images.new(name, width=width, height=height, alpha=True)
    arr = np.zeros((height, width, 4), dtype=np.float32)
    painter(arr)
    arr[:, :, 3] = 1.0
    img.pixels.foreach_set(arr.ravel())
    # NOTE: do not assign img.colorspace_settings.name here — on Blender 5.3
    # it re-initialises (zeroes) the pixel buffer even when set to the
    # already-default "sRGB". Save to a real PNG instead so the glTF
    # exporter can embed the texture.
    tex_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "textures")
    os.makedirs(tex_dir, exist_ok=True)
    img.filepath_raw = os.path.join(tex_dir, name + ".png")
    img.file_format = "PNG"
    img.save()
    img.pack()
    return img


def perforation_painter(cell, radius, base, dot):
    def paint(arr):
        h, w = arr.shape[0], arr.shape[1]
        yy, xx = np.mgrid[0:h, 0:w]
        dx = np.minimum(xx % cell, cell - (xx % cell))
        dy = np.minimum(yy % cell, cell - (yy % cell))
        mask = (dx * dx + dy * dy) < radius * radius
        arr[:, :] = (*base, 1.0)
        arr[mask] = (*dot, 1.0)
    return paint


def motherboard_painter(arr):
    # NOTE: images are tagged sRGB, so values here are sRGB-encoded 0..1.
    h, w = arr.shape[0], arr.shape[1]
    arr[:, :] = (0.045, 0.11, 0.07, 1.0)
    rng = np.random.default_rng(11)
    # darker ground-pour patches
    for _ in range(26):
        x, y = rng.integers(0, w - 120), rng.integers(0, h - 80)
        arr[y:y + rng.integers(30, 90), x:x + rng.integers(50, 140)] = (0.03, 0.08, 0.05, 1.0)
    # manhattan traces
    for _ in range(420):
        y = int(rng.integers(4, h - 4)); x = int(rng.integers(0, w - 160))
        length = int(rng.integers(20, 160))
        c = tuple(np.minimum(rng.uniform(0.10, 0.26, size=3) * np.array([0.45, 1.35, 0.75]), 0.9))[:3]
        arr[y:y + 2, x:x + length] = (*c, 1.0)
        if rng.random() < 0.6:
            y2 = y + int(rng.integers(-60, 60))
            y2 = max(2, min(h - 3, y2))
            arr[min(y, y2):max(y, y2) + 2, x + length:x + length + 2] = (*c, 1.0)
    # gold pads / vias
    for _ in range(260):
        x, y = rng.integers(0, w - 6), rng.integers(0, h - 4)
        arr[y:y + 2, x:x + 5] = (0.72, 0.52, 0.18, 1.0)
    # silkscreen rectangles
    for _ in range(34):
        x, y = rng.integers(0, w - 90), rng.integers(0, h - 60)
        rw, rh = int(rng.integers(18, 80)), int(rng.integers(10, 40))
        arr[y:y + 2, x:x + rw] = (0.6, 0.63, 0.6, 1.0)
        arr[y + rh:y + rh + 2, x:x + rw] = (0.6, 0.63, 0.6, 1.0)
        arr[y:y + rh, x:x + 2] = (0.6, 0.63, 0.6, 1.0)
        arr[y:y + rh, x + rw:x + rw + 2] = (0.6, 0.63, 0.6, 1.0)


def gpu_top_painter(arr):
    """Drawn FE-style top shroud: dark base, grille zone, machined X, fan ring."""
    h, w = arr.shape[0], arr.shape[1]
    arr[:, :] = (0.09, 0.09, 0.10, 1.0)
    yy, xx = np.mgrid[0:h, 0:w]
    # grille dots on the left third
    cell = 16
    dx = np.minimum(xx % cell, cell - (xx % cell))
    dy = np.minimum(yy % cell, cell - (yy % cell))
    grille = (xx < 300) & ((dx * dx + dy * dy) < 25)
    arr[grille] = (0.02, 0.02, 0.02, 1.0)
    # X bars (shadow pass wider/darker first, then the bar itself); arms end
    # inside the plate at roughly (+/-0.95, +/-0.30) of the 2.7x0.9 plate.
    cx, cy = 420, h // 2
    for width, color in ((82, (0.19, 0.17, 0.15)), (68, (0.34, 0.31, 0.28))):
        for ang in (20, -20):
            t = math.radians(ang)
            u = (xx - cx) * math.cos(t) + (yy - cy) * math.sin(t)
            v = -(xx - cx) * math.sin(t) + (yy - cy) * math.cos(t)
            mask = (np.abs(u) < 380) & (np.abs(v) < width / 2)
            arr[mask] = (*color, 1.0)
    # centre diamond hub
    t = math.radians(45)
    u = (xx - cx) * math.cos(t) + (yy - cy) * math.sin(t)
    v = -(xx - cx) * math.sin(t) + (yy - cy) * math.cos(t)
    arr[(np.abs(u) < 78) & (np.abs(v) < 78)] = (0.4, 0.37, 0.34, 1.0)
    # fan surround ring on the right
    dist = np.sqrt((xx - 830) ** 2 + (yy - cy) ** 2)
    arr[(dist > 92) & (dist < 108)] = (0.35, 0.35, 0.37, 1.0)
    arr[dist <= 92] = (0.03, 0.03, 0.03, 1.0)
    # accent hairlines top/bottom edges
    arr[10:14, :] = (0.45, 0.3, 0.12, 1.0)
    arr[h - 14:h - 10, :] = (0.45, 0.3, 0.12, 1.0)


def mat(name, hex_color="#17181c", metallic=0.0, roughness=0.5, image=None, bump=False, emission=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if image is not None:
        tex = m.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = image
        m.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if bump:
            bump_node = m.node_tree.nodes.new("ShaderNodeBump")
            bump_node.inputs["Strength"].default_value = 0.7
            m.node_tree.links.new(tex.outputs["Color"], bump_node.inputs["Height"])
            m.node_tree.links.new(bump_node.outputs["Normal"], bsdf.inputs["Normal"])
    else:
        bsdf.inputs["Base Color"].default_value = (*srgb(hex_color), 1.0)
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*srgb(emission), 1.0)
        bsdf.inputs["Emission Strength"].default_value = 0.55
    return m


def empty(name, location=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.empty_display_type = "PLAIN_AXES"
    e.location = location
    bpy.context.scene.collection.objects.link(e)
    return e


def parent_keep(obj, parent):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    parent.select_set(True)
    bpy.context.view_layer.objects.active = parent
    bpy.ops.object.parent_set(type="OBJECT", keep_transform=True)


def _finish(obj, name, material, parent, bevel):
    obj.name = name
    if bevel and min(obj.dimensions) > 0.004:
        mod = obj.modifiers.new("bev", "BEVEL")
        mod.width = min(bevel, min(obj.dimensions) * 0.42)
        mod.segments = 2
    if material:
        obj.data.materials.append(material)
    if parent:
        parent_keep(obj, parent)
    return obj


def full_uv(o, flip_u=False):
    """Map every face to the full 0..1 texture space.

    Blender's default cube UVs park each face in a sub-region of the texture
    (about a third across), which made perforation dots render 3x too large.
    """
    uv = o.data.uv_layers.active
    if not uv:
        return
    corners = ((1.0, 0.0), (0.0, 0.0), (0.0, 1.0), (1.0, 1.0)) if flip_u else ((0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0))
    for poly in o.data.polygons:
        for i, li in enumerate(poly.loop_indices):
            uv.data[li].uv = corners[i % 4]


def box(name, loc, dims, material, parent=None, rot=(0, 0, 0), bevel=0.015, full_uv_map=False, flip_u=False):
    bpy.ops.mesh.primitive_cube_add(location=(0, 0, 0))
    o = bpy.context.active_object
    o.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if full_uv_map:
        full_uv(o, flip_u=flip_u)
    o.rotation_euler = rot
    o.location = loc
    return _finish(o, name, material, parent, bevel)


def cyl(name, loc, radius, depth, material, parent=None, rot=(0, 0, 0), verts=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=(0, 0, 0))
    o = bpy.context.active_object
    o.rotation_euler = rot
    o.location = loc
    bpy.ops.object.shade_smooth()
    return _finish(o, name, material, parent, 0)


def torus(name, loc, major, minor, material, parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=36, minor_segments=10, location=(0, 0, 0))
    o = bpy.context.active_object
    o.rotation_euler = rot
    o.location = loc
    bpy.ops.object.shade_smooth()
    return _finish(o, name, material, parent, 0)


def screw(loc, rot, parent, r=0.03):
    cyl("screw", loc, r, 0.018, M["steel"], parent=parent, rot=rot, verts=18)
    # slot
    offset = Vector((0, 0, 0.016))
    if rot == (0, math.radians(90), 0):
        offset = Vector((0.016, 0, 0))
    elif rot == (math.radians(90), 0, 0):
        offset = Vector((0, 0.016, 0))
    box("screwSlot", Vector(loc) + offset, (0.05, 0.012, 0.006) if rot == (0, 0, 0) else (0.006, 0.012, 0.05),
        M["dark"], parent=parent, bevel=0.002)


def fan(center, radius, parent, prefix, frame=True):
    cx, cy, cz = center
    if frame:
        box(prefix + "FanFrame", (cx, cy, cz), (radius * 2.25, radius * 2.25, 0.075), M["fanframe"], parent=parent, bevel=0.05)
    cyl(prefix + "FanWell", (cx, cy, cz + 0.045), radius * 1.02, 0.03, M["dark"], parent=parent, verts=36)
    torus(prefix + "FanRing", (cx, cy, cz + 0.055), radius * 0.96, 0.022, M["fanring"], parent=parent)
    cyl(prefix + "FanHub", (cx, cy, cz + 0.07), radius * 0.34, 0.055, M["fan"], parent=parent, verts=28)
    for i in range(9):
        a = math.radians(i * 40)
        blade_loc = (cx + math.cos(a) * radius * 0.62, cy + math.sin(a) * radius * 0.62, cz + 0.062)
        box(prefix + "Blade%d" % i, blade_loc, (radius * 0.8, radius * 0.42, 0.018), M["fan"],
            parent=parent, rot=(math.radians(22), 0, a), bevel=0.008)


def tube(points, radius, material, parent, name):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for bp, co in zip(spline.bezier_points, points):
        bp.co = co
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(obj)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.active_object
    obj.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    if parent:
        parent_keep(obj, parent)
    return obj


# ------------------------------------------------------------------- build
clean_scene()

perf_img = make_image("perforation", 1024, 640,
                      perforation_painter(30, 10, (0.17, 0.17, 0.19), (0.015, 0.015, 0.018)))
grille_img = make_image("grille", 512, 512,
                        perforation_painter(18, 6.5, (0.05, 0.05, 0.055), (0.005, 0.005, 0.005)))
gpu_top_img = make_image("gpuTop", 1024, 384, gpu_top_painter)
pcb_img = make_image("motherboard", 1024, 608, motherboard_painter)

M = {
    "case": mat("case", "#232429", 0.65, 0.46),
    "caseDark": mat("caseDark", "#17181b", 0.4, 0.6),
    "rearPanel": mat("rearPanel", "#4a4d54", 0.55, 0.55),
    "frameMetal": mat("frameMetal", "#7d8187", 1.0, 0.3),
    "steel": mat("steel", "#9aa0a6", 1.0, 0.26),
    "dark": mat("dark", "#0b0b0d", 0.2, 0.65),
    "rubber": mat("rubber", "#0c0c0e", 0.0, 0.85),
    "pcb": mat("pcb", image=pcb_img, metallic=0.15, roughness=0.55),
    "chip": mat("chip", "#0d0d10", 0.3, 0.45),
    "copper": mat("copper", "#a66a2c", 1.0, 0.32),
    "copperDark": mat("copperDark", "#7d4f20", 1.0, 0.42),
    "gold": mat("gold", "#c9a227", 1.0, 0.3),
    "gpuBody": mat("gpuBody", "#17181c", 0.7, 0.45),
    "gpuFrame": mat("gpuFrame", "#8f8378", 0.95, 0.34),
    "gpuFrameDark": mat("gpuFrameDark", "#655c52", 0.9, 0.42),
    "gpuTop": mat("gpuTop", image=gpu_top_img, metallic=0.35, roughness=0.5, bump=True),
    "grille": mat("grille", image=grille_img, metallic=0.0, roughness=0.85, bump=True),
    "perf": mat("perf", image=perf_img, metallic=0.15, roughness=0.62, bump=True),
    "fan": mat("fan", "#151518", 0.3, 0.52),
    "fanframe": mat("fanframe", "#101012", 0.4, 0.5),
    "fanring": mat("fanring", "#2a2a30", 0.8, 0.38),
    "accent": mat("accent", "#3a2a18", 0.2, 0.5, emission="#d9822b"),
    "blue": mat("usbBlue", "#16294d", 0.1, 0.5),
    "ramPcb": mat("ramPcb", "#232a26", 0.2, 0.5),
    "ramSpread": mat("ramSpread", "#2c2f36", 0.85, 0.4),
}

# ------------------------------------------------- premade CC0 part fitting
# Grab3D CC0 parts (see blender/third_party/grab3d/ LICENSE files), recolored
# from their pastel palette to the obsidian scheme at the texture level so
# the changes survive glTF export.
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
GPU_GLB = os.path.join(SCRIPT_DIR, "third_party", "grab3d", "graphics-card.glb")
MOBO_GLB = os.path.join(SCRIPT_DIR, "third_party", "grab3d", "motherboard.glb")
_REMAP_DONE = set()


def _rgb_to_hsv(rgb):
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    maxc = rgb.max(axis=2)
    minc = rgb.min(axis=2)
    diff = maxc - minc
    v = maxc
    s = np.where(maxc > 0, diff / np.maximum(maxc, 1e-9), 0.0)
    idx = np.argmax(rgb, axis=2)
    d = np.maximum(diff, 1e-9)
    h = np.where(idx == 0, (60 * ((g - b) / d) + 360) % 360,
                 np.where(idx == 1, 60 * ((b - r) / d) + 120,
                          60 * ((r - g) / d) + 240)) / 360.0
    h = np.where(diff > 1e-9, h, 0.0)
    return h, s, v


def _hsv_to_rgb(h, s, v):
    i = np.floor(h * 6) % 6
    f = h * 6 - np.floor(h * 6)
    p = v * (1 - s)
    q = v * (1 - f * s)
    t = v * (1 - (1 - f) * s)
    ii = i.astype(int)
    r = np.select([ii == 0, ii == 1, ii == 2, ii == 3, ii == 4], [v, q, p, p, t], default=v)
    g = np.select([ii == 0, ii == 1, ii == 2, ii == 3, ii == 4], [t, v, v, q, p], default=r)
    b = np.select([ii == 0, ii == 1, ii == 2, ii == 3, ii == 4], [p, p, t, v, v], default=q)
    return np.stack([r, g, b], axis=2)


_REMAP_CACHE = {}


def remap_image(img, sat_factor, val_factor, hue_shift=0.0):
    """Return a NEW image datablock with remapped pixels.

    Editing the imported image in place does not survive glTF export: the
    exporter embeds the packed copy frozen at first pack() (our downscale
    step), ignoring later buffer edits. A fresh datablock (like our authored
    textures) exports correctly. Pixel math happens in linear space; values
    are sRGB-encoded on write into the new (sRGB-tagged) image.
    """
    if img is None:
        return None
    if img.name in _REMAP_CACHE:
        return _REMAP_CACHE[img.name]
    w, h = img.size
    arr = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    hue, sat, val = _rgb_to_hsv(np.clip(arr[:, :, :3], 0, 1))
    if hue_shift:
        m = (hue > 0.48) & (hue < 0.78)
        hue = np.where(m, (hue + hue_shift) % 1.0, hue)
    sat = np.clip(sat * sat_factor, 0, 1)
    val = np.clip(val * val_factor, 0, 1)
    lin = np.clip(_hsv_to_rgb(hue, sat, val), 0, 1)
    srgb_vals = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(lin, 1 / 2.4) - 0.055)
    arr[:, :, :3] = srgb_vals.astype(np.float32)
    new_img = bpy.data.images.new("remap_" + img.name, width=w, height=h, alpha=True)
    new_img.pixels.foreach_set(arr.ravel())
    m = max(w, h)
    if m > 1024:
        f = 1024 / m
        new_img.scale(max(1, round(w * f)), max(1, round(h * f)))
    tex_dir = os.path.join(SCRIPT_DIR, "textures")
    safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in img.name)
    new_img.filepath_raw = os.path.join(tex_dir, "remap_" + safe + ".png")
    new_img.file_format = "PNG"
    new_img.save()
    new_img.pack()
    _REMAP_CACHE[img.name] = new_img
    return new_img


def remap_basecolor(material, sat_factor, val_factor, hue_shift=0.0):
    if not material or not material.use_nodes:
        return
    for node in material.node_tree.nodes:
        if node.type != "BSDF_PRINCIPLED":
            continue
        for link in node.inputs["Base Color"].links:
            if link.from_node.type == "TEX_IMAGE":
                new_img = remap_image(link.from_node.image, sat_factor, val_factor, hue_shift)
                if new_img is not None:
                    link.from_node.image = new_img


_SCALED = set()


def downscale_images_for_objects(objects, max_size=1024):
    """Cap every texture map (roughness/normal/etc.) at max_size for web."""
    for o in objects:
        if o.type != "MESH":
            continue
        for m in o.data.materials:
            if not m or not m.use_nodes:
                continue
            for node in m.node_tree.nodes:
                if node.type != "TEX_IMAGE" or node.image is None:
                    continue
                img = node.image
                if img.name in _SCALED:
                    continue
                _SCALED.add(img.name)
                w, h = img.size
                mx = max(w, h)
                if mx <= max_size:
                    continue
                f = max_size / mx
                img.scale(max(1, round(w * f)), max(1, round(h * f)))
                tex_dir = os.path.join(SCRIPT_DIR, "textures")
                safe = "".join(c if c.isalnum() or c in "-_" else "_" for c in img.name)
                img.filepath_raw = os.path.join(tex_dir, "scaled_" + safe + ".png")
                img.file_format = "PNG"
                img.save()
                img.pack()


def override_flat(material, hexcol, metallic, roughness, emission=None, strength=0.0):
    if not material or not material.use_nodes:
        return
    nt = material.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    for inp_name in ("Base Color", "Metallic", "Roughness", "Emission Color"):
        for link in list(bsdf.inputs[inp_name].links):
            nt.links.remove(link)
    bsdf.inputs["Base Color"].default_value = (*srgb(hexcol), 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*srgb(emission), 1.0)
        bsdf.inputs["Emission Strength"].default_value = strength
    else:
        bsdf.inputs["Emission Strength"].default_value = 0.0


def import_glb(path):
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.context.scene.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    return roots, new


def copy_hierarchy(root):
    """Duplicate an object tree sharing mesh/material data (linked copies)."""
    bpy.ops.object.select_all(action="DESELECT")
    root.select_set(True)
    for o in root.children_recursive:
        o.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.object.duplicate(linked=True)
    return bpy.context.active_object


def place_gpu(group, center, source_root=None):
    if source_root is not None:
        root = copy_hierarchy(source_root)
        root.scale = (9.0, 7.4, 7.0)
        root.location = (center[0], center[1], center[2] - 0.026 * 7.0)
        bpy.context.view_layer.update()
        parent_keep(root, group)
        return root
    roots, new = import_glb(GPU_GLB)
    for root in roots:
        root.scale = (9.0, 7.4, 7.0)
        root.location = (center[0], center[1], center[2] - 0.026 * 7.0)
    bpy.context.view_layer.update()
    for root in roots:
        parent_keep(root, group)
    downscale_images_for_objects(new)
    for o in new:
        if o.type != "MESH":
            continue
        for m in o.data.materials:
            if m is None:
                continue
            n = m.name.lower()
            if "fan_blades" in n:
                override_flat(m, "#141518", 0.25, 0.55)
            elif "fan_hub" in n:
                override_flat(m, "#26262c", 0.4, 0.5)
            elif "rgb" in n:
                override_flat(m, "#201812", 0.1, 0.6, emission="#d9822b", strength=0.35)
            elif "fins" in n:
                remap_basecolor(m, 0.3, 0.09)
            elif "_pbr" in n:
                # NOTE: imported texture buffers are linear; authored case
                # panels sit near 0.02 linear, so factors must be tiny here.
                remap_basecolor(m, 0.14, 0.055)
    return roots[0] if roots else None


def place_motherboard(group):
    roots, new = import_glb(MOBO_GLB)
    for root in roots:
        root.scale = (7.8, 7.7, 2.4)
        root.location = (-0.15, 0, 0.27)
    bpy.context.view_layer.update()
    for root in roots:
        parent_keep(root, group)
    downscale_images_for_objects(new)
    for o in new:
        if o.type != "MESH":
            continue
        for m in o.data.materials:
            if m is not None and "_pbr" in m.name.lower():
                remap_basecolor(m, 0.22, 0.07, hue_shift=-0.25)

# --------------------------------------------------------------- base shell
base = empty("base")
box("tray", (0, 0, 0.12), (3.6, 2.2, 0.18), M["case"], parent=base, bevel=0.045)
box("plinth", (0, 0, 0.02), (3.3, 1.9, 0.06), M["dark"], parent=base, bevel=0.02)
for sx in (-1.55, 1.55):
    for sy in (-0.9, 0.9):
        cyl("foot", (sx, sy, -0.03), 0.09, 0.09, M["rubber"], parent=base, verts=20)
# back long panel (+Y) with perforated inner liner
box("backPanel", (0, 1.06, 0.73), (3.6, 0.08, 1.12), M["case"], parent=base, bevel=0.03)
box("backLiner", (0, 1.0, 0.78), (3.25, 0.03, 0.72), M["perf"], parent=base, bevel=0.01, full_uv_map=True)
# far end panel (+X)
box("farPanel", (1.78, 0, 0.73), (0.08, 2.2, 1.12), M["case"], parent=base, bevel=0.03)
box("farGrille", (1.83, 0, 0.78), (0.03, 1.7, 0.72), M["grille"], parent=base, bevel=0.01, full_uv_map=True)
for sy in (-1.07, 1.07):
    box("endTrim", (1.79, sy, 0.73), (0.1, 0.09, 1.2), M["frameMetal"], parent=base, bevel=0.02)
    screw((1.85, sy * 0.85, 1.18), (0, math.radians(90), 0), base)
    screw((1.85, sy * 0.85, 0.3), (0, math.radians(90), 0), base)
# open long side (-Y): bottom + top rails, corner posts
box("frontRailLow", (0, -1.06, 0.3), (3.6, 0.08, 0.18), M["case"], parent=base, bevel=0.02)
for sx in (-1.76, 1.76):
    box("cornerPost", (sx, -1.06, 0.73), (0.1, 0.1, 1.18), M["case"], parent=base, bevel=0.025)
    box("cornerTrim", (sx, -1.12, 0.73), (0.05, 0.03, 1.18), M["frameMetal"], parent=base, bevel=0.01)
# rear I/O panel (-X end)
box("rearPanel", (-1.78, 0, 0.72), (0.09, 2.2, 1.2), M["rearPanel"], parent=base, bevel=0.035)
box("rearGrille", (-1.84, 0.22, 1.0), (0.03, 1.3, 0.4), M["grille"], parent=base, bevel=0.01, full_uv_map=True)
for sy in (-1.07, 1.07):
    box("rearTrim", (-1.79, sy, 0.72), (0.1, 0.09, 1.24), M["frameMetal"], parent=base, bevel=0.02)
    screw((-1.835, sy * 0.88, 1.2), (0, math.radians(90), 0), base)
    screw((-1.835, sy * 0.88, 0.26), (0, math.radians(90), 0), base)
# ports row (z ~0.46), protruding -X
box("psuSocket", (-1.84, 0.78, 0.46), (0.1, 0.3, 0.24), M["dark"], parent=base, bevel=0.02)
box("ethernet", (-1.84, 0.4, 0.46), (0.08, 0.26, 0.24), M["steel"], parent=base, bevel=0.01)
box("ethernetInner", (-1.89, 0.4, 0.46), (0.04, 0.2, 0.18), M["dark"], parent=base, bevel=0.008)
for i, py in enumerate((-0.02, -0.3)):
    box("usb%d" % i, (-1.84, py, 0.48), (0.08, 0.22, 0.14), M["steel"], parent=base, bevel=0.008)
    box("usbTongue%d" % i, (-1.88, py, 0.48), (0.03, 0.16, 0.05), M["blue"], parent=base, bevel=0.004)
box("hdmi", (-1.84, -0.62, 0.48), (0.08, 0.24, 0.09), M["steel"], parent=base, bevel=0.008)
cyl("audioJack", (-1.86, -0.88, 0.48), 0.05, 0.08, M["dark"], parent=base, rot=(0, math.radians(90), 0), verts=18)
cyl("powerBtn", (-1.84, -0.88, 0.72), 0.055, 0.06, M["dark"], parent=base, rot=(0, math.radians(90), 0), verts=18)
# (IO shield is part of the premade motherboard assembly.)

# ------------------------------------------------------------- motherboard
mobo = empty("motherboard")
place_motherboard(mobo)

# --------------------------------------------------------------------- ram
ram = empty("ram")
for stick_i, sy in enumerate((-0.36, -0.17)):
    box("ramStick%d" % stick_i, (-0.15, sy, 0.41), (1.0, 0.15, 0.04), M["ramPcb"], parent=ram, bevel=0.01)
    box("ramSpread%d" % stick_i, (-0.15, sy, 0.445), (0.96, 0.13, 0.02), M["ramSpread"], parent=ram, bevel=0.006)
    box("ramContacts%d" % stick_i, (-0.15, sy - 0.085, 0.41), (1.0, 0.03, 0.042), M["gold"], parent=ram, bevel=0.004)
    for ci in range(5):
        box("ramGroove", (-0.45 + ci * 0.19, sy, 0.458), (0.03, 0.12, 0.008), M["dark"], parent=ram, bevel=0.003)

# ---------------------------------------------------------------- heatsink
heatsink = empty("heatsink")
# Low-profile copper stack tucked between rear panel and GPU rear bracket;
# fin plates spaced along Y so the array reads from the open front side.
box("hsBase", (-1.48, -0.35, 0.5), (0.4, 0.95, 0.07), M["copperDark"], parent=heatsink, bevel=0.02)
for i in range(9):
    box("hsFin%d" % i, (-1.48, -0.78 + i * 0.107, 0.7), (0.34, 0.055, 0.34), M["copper"], parent=heatsink, bevel=0.008)
for py in (-0.58, -0.12):
    cyl("heatpipe", (-1.48, py, 0.89), 0.045, 0.36, M["copper"], parent=heatsink, rot=(0, math.radians(90), 0), verts=18)

# ------------------------------------------------------------------- gpus
# Premade Grab3D CC0 graphics cards (triple-fan, fin stack, separate rotors),
# non-uniformly scaled to the slot footprint and recolored to obsidian.
gpu_primary = empty("gpuPrimary")
_primary_root = place_gpu(gpu_primary, (0.08, -0.5, 0.66))
gpu_secondary = empty("gpuSecondary")
place_gpu(gpu_secondary, (0.08, 0.5, 0.66), source_root=_primary_root)

# --------------------------------------------------------------- radiator
radiator = empty("radiator")
box("radBody", (-0.55, 0.52, 1.16), (2.0, 0.9, 0.14), M["fanframe"], parent=radiator, bevel=0.04)
for sx in (-1.55, 0.45):
    box("radTank", (sx, 0.52, 1.16), (0.16, 0.9, 0.2), M["caseDark"], parent=radiator, bevel=0.04)
fan((-0.98, 0.52, 1.22), 0.34, radiator, "RadL")
fan((-0.1, 0.52, 1.22), 0.34, radiator, "RadR")
tube([(0.42, 0.74, 1.14), (-0.3, 0.88, 1.02), (-1.15, 0.66, 0.9)], 0.04, M["rubber"], radiator, "tubeA")
tube([(0.46, 0.58, 1.12), (-0.24, 0.72, 0.98), (-1.08, 0.5, 0.88)], 0.04, M["rubber"], radiator, "tubeB")
# Power cabling routed over the secondary slot, under the radiator.
tube([(-1.55, 0.75, 0.95), (-0.8, 0.95, 1.05), (0.4, 0.3, 1.02), (1.35, -0.3, 0.9)], 0.035, M["rubber"], base, "gpuPowerCable")
tube([(-1.6, -0.5, 0.5), (-1.0, -0.85, 0.42), (0.0, -0.9, 0.4), (0.6, -0.75, 0.42)], 0.045, M["rubber"], base, "atxCable")

# ------------------------------------------------------------------ shroud
shroud = empty("shroud", location=(0, 0, 1.34))
box("lidPlate", (0, 0, 1.36), (3.66, 2.26, 0.07), M["perf"], parent=shroud, bevel=0.03, full_uv_map=True)
for sx in (-1.8, 1.8):
    box("lidSkirtEnd", (sx, 0, 1.18), (0.06, 2.26, 0.36), M["case"], parent=shroud, bevel=0.02)
    box("lidSkirtPerf", (sx * 1.012, 0, 1.18), (0.02, 1.95, 0.24), M["caseDark"], parent=shroud, bevel=0.008)
for sy in (-1.1, 1.1):
    box("lidSkirtLong", (0, sy, 1.27), (3.66, 0.06, 0.18), M["case"], parent=shroud, bevel=0.02)
for rx in (-1.05, 0, 1.05):
    box("lidRib", (rx, 0, 1.3), (0.09, 2.1, 0.05), M["caseDark"], parent=shroud, bevel=0.01)
for sx in (-1.62, 1.62):
    for sy in (-0.92, 0.92):
        screw((sx, sy, 1.405), (0, 0, 0), shroud, r=0.04)
# hero pose: lid lifted above the chassis, matching the reference render
shroud.location = (0.22, 0.3, 2.49)
shroud.rotation_euler = (math.radians(-3), 0, 0)

# ---------------------------------------------------------------- rack kit
rack = empty("rackKit")
for sy in (-0.92, 0.92):
    box("rackEar", (-1.96, sy, 0.72), (0.08, 0.5, 0.98), M["frameMetal"], parent=rack, bevel=0.03)
    box("rackArm", (-1.87, sy, 0.98), (0.4, 0.12, 0.12), M["steel"], parent=rack, bevel=0.02)
    for hz in (0.42, 0.72, 1.02):
        cyl("rackHole", (-1.995, sy, hz), 0.055, 0.025, M["dark"], parent=rack, rot=(0, math.radians(90), 0), verts=18)
    box("rail", (0, sy * 1.26, 0.32), (3.3, 0.08, 0.18), M["steel"], parent=rack, bevel=0.02)

# ------------------------------------------------------------------- export
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format="GLB",
    export_apply=True,
    export_materials="EXPORT",
    export_image_format="AUTO",
)
print("Wrote", OUT_GLB, os.path.getsize(OUT_GLB), "bytes")

# ------------------------------------------------------------------ preview
gpu_secondary.hide_render = True
for _o in gpu_secondary.children_recursive:
    _o.hide_render = True
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = 900
scene.render.resolution_y = 900
scene.render.filepath = PREVIEW_PNG

world = bpy.data.worlds.new("studio")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.015, 0.015, 0.02, 1.0)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.2
scene.world = world
scene.view_settings.exposure = 0.85


def add_light(name, loc, energy, color_hex, size=4.0, target=(0, 0, 0.6)):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = srgb(color_hex)
    data.shape = "RECTANGLE"
    data.size = size
    data.size_y = size * 0.6
    obj = bpy.data.objects.new(name, data)
    obj.location = loc
    scene.collection.objects.link(obj)
    direction = Vector(target) - Vector(loc)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


add_light("key", (-4.5, -4.5, 7.0), 5200, "#ffffff", size=5.0)
add_light("rim", (5.5, 4.0, 3.5), 1100, "#d9822b", size=3.0)
add_light("fill", (4.0, -3.0, 2.5), 1600, "#aab4c4", size=4.0)

cam_data = bpy.data.cameras.new("preview")
cam_data.lens = 52
cam = bpy.data.objects.new("previewCam", cam_data)
cam.location = (-5.9, -5.9, 6.1)
direction = Vector((0.1, 0, 0.85)) - cam.location
cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(cam)
scene.camera = cam

ground_data = bpy.data.meshes.new("ground")
ground = bpy.data.objects.new("ground", ground_data)
scene.collection.objects.link(ground)

os.makedirs(os.path.dirname(PREVIEW_PNG), exist_ok=True)
bpy.ops.render.render(write_still=True)
print("Wrote preview", PREVIEW_PNG)
