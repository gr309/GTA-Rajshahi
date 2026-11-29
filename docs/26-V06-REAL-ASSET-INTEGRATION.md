# 26 — V0.6 Real Asset Integration & Visual Pipeline Report

## 1. Overview

Milestone **V0.6** replaced the placeholder yellow mannequin, primitive procedural Sedan and Motorcycle boxes, and generic civic box for **Shaheb Bazar Boro Jame Mosque** with licensed `.glb` assets and a repeatable Blender-to-Three.js asset pipeline.

All asset provenance, modifications, and remaining missing assets are tracked honestly in [public/assets/ASSET_MANIFEST.json](../../public/assets/ASSET_MANIFEST.json).

---

## 2. Integrated Assets & Licenses

| Asset | File Path | Source & Author | License | Modifications | Validation Metrics |
|---|---|---|---|---|---|
| **Playable Human Character** | `public/assets/characters/default/character.glb` | *Suburban Resident* (`suburban-resident-a9db9c`), Polyfork | **CC BY 4.0** | Preserved `Idle`, `Walk`, `Run`; appended keyframed `Jump_Start`, `Jump_Loop`, `Jump_Land`, `Driving_Loop` onto armature bones; matte cloth roughness (`0.82`); `1.80 m` runtime scaling | `694 KB`, `9,141` verts, `1` mat, `7` anims |
| **Urban Sedan** | `public/assets/vehicles/sedan/sedan.glb` | *Boxy Sedan 70s* (`boxy-sedan-70s-7d55f7`), Polyfork | **CC BY 4.0** | Normalized to `4.35 m` length (`+Z` forward, `minY=0`); bound `steer-fl`/`steer-fr` + `wheel-fl`/`wheel-fr`/`wheel-rl`/`wheel-rr` | `386 KB`, `10,521` verts, `1` mat |
| **Commuter Motorcycle** | `public/assets/vehicles/motorcycle/motorcycle.glb` | *Touring Motorcycle* (`touring-motorcycle-3b1ad3`), Polyfork | **CC BY 4.0** | Normalized to `2.10 m` length (`+Z` forward, `minY=0`); bound `steer-f` + `wheel-f`/`wheel-r` | `396 KB`, `19,740` verts, `2` mats, `1` anim |
| **Shaheb Bazar Boro Jame Mosque** | `public/assets/landmarks/boro-masjid.glb` | Custom PBR GLB built from OSM `way-440309809` (`ODbL`) & 6 Wikimedia Commons reference photos (`Masum-al-hasan`, `Musfiq munna`) | **ODbL** + **CC BY-SA 4.0** ref credit + **MIT** mesh | Generated matching terracotta/white facade, blue reflective glass arches, dark bronze louvers, central semi-cylinder with slits, 4 rooftop domes, open cage minaret, portico colonnade | `1043 KB`, `3,634` verts, `5` mats, `6` embedded PNGs |

### Shading Honesty Note
- `character.glb`, `sedan.glb`, and `motorcycle.glb` use stylized low-poly PBR materials with vertex colors (`COLOR_0`) rather than high-resolution photogrammetric UV maps.
- `boro-masjid.glb` uses custom procedural PNG **albedo (`baseColorTexture`) and normal (`normalTexture`) maps** calibrated against real Wikimedia photographs of Shaheb Bazar Boro Jame Mosque.

---

## 3. Blender-to-Three.js Asset Pipeline

1. **Blender Prep Script (`scripts/assets/blender_prepare.py`):**
   - Imports `.blend`/`.fbx`/`.glb`, cleans transforms (`Ctrl+A`), places minimum `Z` at ground `0`, scales height/length to specification, and preserves `+Z` glTF forward conventions.
2. **Blender Starter Generator (`scripts/assets/blender_templates/auto_rickshaw_starter.py`):**
   - Built with `/usr/bin/blender` (`5.0.1`) to output `public/assets/vehicles/auto-rickshaw/auto_rickshaw_starter.blend` containing verified Rajshahi EasyBike dimensions (`2.75 × 1.38 × 1.78 m`) and runtime wheel/steering empties (`steer-f`, `wheel-f`, `wheel-rl`, `wheel-rr`).
3. **GLB Rig & Packaging Tools (`scripts/assets/prepare_character_glb.py`, `scripts/assets/build_boro_masjid_glb.py`):**
   - Inserts clean skeletal animation tracks and packs embedded PNG textures cleanly within WebGL size budgets (`< 2 MB`).
4. **Automated Asset Validator (`npm run asset:validate` -> `scripts/assets/validate-glb.mjs`):**
   - Verifies binary glTF magic header, triangle/vertex budgets, texture embedding, and required animation tracks before builds.

---

## 4. Missing / Remaining Assets (Documented Without Fabrication)

- **Electric Auto-Rickshaw ("EasyBike / Borak"):** No authentic CC0/CC-BY Bangladeshi three-wheel EasyBike `.glb` exists in verified open repositories. Unrelated cargo trucks were explicitly rejected. The vehicle retains its existing procedural Three.js model (`src/vehicles/types/AutoRickshaw.js`) alongside `auto_rickshaw_starter.blend` (`modelUrl: null`).
- **Remaining Zero Point Buildings & Govt. Promothnath Girls' High School:** Retain L1/L2 procedural Rajshahi shopfronts/buildings until local street photography is captured.

---

## 5. Before / After Visual Verification Summary

Headless Chromium WebGL inspection (`1280×720`, CPU SwiftShader, `0` console/page errors) verified:
- **Player Character:** Transitioned from yellow mannequin to textured/colored casual shirt, trousers, shoes, and human face/hair with working `Idle`, `Walk`, `Run`, `Jump_*`, and `Driving_Loop`.
- **Vehicles:** Sedan (`4` spinning wheels, `2` front steering pivots) and Motorcycle (`2` spinning wheels, `1` steering fork + cornering lean, clean saddle seating without roof/mesh clipping) load with `Fallback: No`.
- **Boro Jame Mosque (`way-440309809`):** Transitioned from a generic red/white box to the recognizable multi-story terracotta, arched blue glass, central louvered semi-cylinder, rooftop 4-dome, and tall concrete cage minaret landmark (`88–104` draw calls, `65.2k–68.9k` triangles).
