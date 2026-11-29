#!/usr/bin/env python3
"""
Blender Starter Scene Generator — Bangladeshi Electric Auto-Rickshaw (EasyBike / Borak)
=======================================================================================
Creates a clean proportional Blender .blend starter template with verified Rajshahi
dimensions (2.75 m length x 1.38 m width x 1.78 m height, wheelbase 1.90 m, wheel radius 0.24 m)
and pre-named runtime hierarchy pivots matching Project Padma's VehicleAssetLoader:
  - steer-f  (front fork & handlebar steering pivot)
  - wheel-f  (front wheel spin mesh)
  - wheel-rl, wheel-rr (rear wheel spin meshes)
  - body     (curved nose cowling, windshield, passenger cabin, canopy roof for Blender artist detailing)

Usage:
  blender --background --python scripts/assets/blender_templates/auto_rickshaw_starter.py -- --out auto_rickshaw_starter.blend
"""
import os
import sys
import bpy


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def add_empty(name, loc=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.location = loc
    bpy.context.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


def add_cylinder(name, radius, depth, loc, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if parent:
        obj.parent = parent
    return obj


def add_box(name, dims, loc, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = dims
    bpy.ops.object.transform_apply(scale=True)
    if parent:
        obj.parent = parent
    return obj


def main():
    clear_scene()
    bpy.context.scene.unit_settings.system = "METRIC"

    # Blender uses +Z Up, -Y or +Y Forward (glTF exporter converts Blender +Y -> +Z when +Y Up disabled, or standard +Y fwd -> +Z fwd)
    root = add_empty("auto-rickshaw", (0, 0, 0))
    add_box("chassis-guide", (1.28, 2.55, 0.22), (0, 0, 0.36), parent=root)
    add_box("nose-guide", (0.98, 0.55, 0.85), (0, 0.98, 0.85), parent=root)
    add_box("canopy-guide", (1.36, 2.35, 0.06), (0, -0.1, 1.75), parent=root)

    steer_f = add_empty("steer-f", (0, 0.95, 0.24), parent=root)
    add_cylinder("wheel-f", 0.24, 0.13, (0, 0, 0), rot=(0, 1.5708, 0), parent=steer_f)
    add_cylinder("wheel-rl", 0.24, 0.14, (-0.58, -0.95, 0.24), rot=(0, 1.5708, 0), parent=root)
    add_cylinder("wheel-rr", 0.24, 0.14, (0.58, -0.95, 0.24), rot=(0, 1.5708, 0), parent=root)

    out_path = "auto_rickshaw_starter.blend"
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1 :]
        if "--out" in args:
            out_path = args[args.index("--out") + 1]
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=out_path)
    print(f"[auto_rickshaw_starter] Wrote {out_path}")


if __name__ == "__main__":
    main()
