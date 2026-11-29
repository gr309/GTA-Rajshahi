#!/usr/bin/env python3
"""
Blender Production Preparation Script for Project Padma Assets
==============================================================
Standardizes custom/external Blender scenes (.blend / .fbx / .obj) for Three.js:
  1. Sets Blender scene units cleanly to Meters (scale_length = 1.0)
  2. Centers footprint on X/Y=0 and rests lowest mesh vertex at Z=0 (Y=0 in glTF)
  3. Applies scale & rotation transforms cleanly (Ctrl+A)
  4. Saves normalized .blend (or exports glTF/OBJ depending on workstation plugins)

Usage (Blender 4.x/5.x):
  blender --background my_model.blend --python scripts/assets/blender_prepare.py -- --out prepared.blend --height 1.8
"""
import argparse
import sys
import bpy
from mathutils import Vector


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    p = argparse.ArgumentParser()
    p.add_argument("--out", default="prepared.blend")
    p.add_argument("--target-height", type=float, default=0.0)
    p.add_argument("--target-length", type=float, default=0.0)
    return p.parse_args(argv)


def main():
    args = parse_args()
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if not meshes:
        raise RuntimeError("No mesh objects found in Blender scene.")

    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.data.objects:
        if o.type in ("MESH", "ARMATURE"):
            o.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    # Compute combined world bounding box
    coords = []
    for m in meshes:
        for corner in m.bound_box:
            coords.append(m.matrix_world @ Vector(corner))

    min_v = Vector((min(c.x for c in coords), min(c.y for c in coords), min(c.z for c in coords)))
    max_v = Vector((max(c.x for c in coords), max(c.y for c in coords), max(c.z for c in coords)))
    size = max_v - min_v

    scale_factor = 1.0
    if args.target_height > 0 and size.z > 0.01:
        scale_factor = args.target_height / size.z
    elif args.target_length > 0 and size.y > 0.01:
        scale_factor = args.target_length / size.y

    roots = [o for o in bpy.data.objects if o.parent is None and o.type in ("MESH", "ARMATURE", "EMPTY")]
    center_xy = Vector(((min_v.x + max_v.x) * 0.5, (min_v.y + max_v.y) * 0.5, min_v.z))

    for r in roots:
        r.location -= center_xy
        if abs(scale_factor - 1.0) > 1e-4:
            r.scale *= scale_factor
            r.location *= scale_factor

    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    if args.out.endswith(".blend"):
        bpy.ops.wm.save_as_mainfile(filepath=args.out)
    else:
        bpy.ops.export_scene.gltf(filepath=args.out, export_format="GLB", export_apply=True)
    print(f"[blender_prepare] Saved {args.out} (scale={scale_factor:.4f})")


if __name__ == "__main__":
    main()
