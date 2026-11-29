# Project Padma — Character Asset Pipeline (V0.2)

## 1. Overview
Project Padma decouples character visuals and skeletal animations from physical movement and collision (`Player.height = 1.8 m`, `Player.radius = 0.38 m`). Visual character assets are loaded declaratively via [CharacterLoader.js](file:///home/gr/Project/Game/GTA%20Rajshahi/src/player/CharacterLoader.js) and configured per character in JSON without modifying gameplay code.

## 2. Directory Organization
```text
public/assets/
├── characters/
│   └── default/
│       ├── character.glb          # Primary rigged humanoid mesh + embedded clips
│       ├── character.config.json  # Scale, orientation, and animation clip mapping
│       └── LICENSE.md             # Provenance and CC0 1.0 Universal license
└── animations/
    └── humanoid/                  # Optional separate GLB clips (e.g. idle.glb, walk.glb)
```

## 3. Default Character Asset (V0.2)
- **Model:** Quaternius *Universal Animation Library* Standard Humanoid (`Mannequin`)
- **Format:** Self-contained binary GLTF 2.0 (`character.glb`, `3.1 MB`)
- **Mesh & Rig:** Single `SkinnedMesh` (`Mannequin`, ~13.7k triangles, 53 skeleton joints, 2 PBR materials)
- **License:** **CC0 1.0 Universal (Public Domain)** — documented in `public/assets/characters/default/LICENSE.md`.

## 4. Configuration Schema (`character.config.json`)
```json
{
  "name": "Quaternius UAL Standard Humanoid",
  "version": "1.0",
  "modelUrl": "/assets/characters/default/character.glb",
  "targetHeight": 1.8,
  "facingOffsetYaw": 0,
  "animationClips": {
    "IDLE": { "clip": "Idle_Loop", "speed": 1.0, "loop": true },
    "WALK": { "clip": "Walk_Loop", "speed": 1.15, "loop": true, "referenceSpeed": 2.5 },
    "RUN":  { "clip": "Sprint_Loop", "speed": 1.05, "loop": true, "referenceSpeed": 5.5 },
    "JUMP": { "clip": "Jump_Start", "speed": 1.5, "loop": false },
    "FALL": { "clip": "Jump_Loop", "speed": 1.0, "loop": true },
    "LAND": { "clip": "Jump_Land", "speed": 1.8, "loop": false }
  },
  "separateAnimations": {}
}
```
- **`targetHeight`:** Uniformly scales the loaded model so `Box3` height equals `1.8 m`.
- **`facingOffsetYaw`:** Y-axis rotation in radians applied before normalization (e.g. `Math.PI` if an imported model faces `-Z` instead of `+Z`).
- **`separateAnimations`:** Optional map `{ "WALK": "/assets/animations/humanoid/walk.glb", ... }` that overrides or supplements embedded clips.

## 5. Normalization & Ground Alignment (`CharacterLoader.normalizeModel`)
1. Wraps `gltf.scene` inside an orientation wrapper (`facingOffsetYaw`) and normalized root group.
2. Measures raw bounding box height (`max.y - min.y`) and scales uniformly by `targetHeight / rawHeight`.
3. Re-measures the scaled bounding box and shifts the wrapper by `(-centerX, -minY, -centerZ)` so feet rest flush at `Y = 0` inside `PlayerModelRoot`.
4. Enables `castShadow = true` and `receiveShadow = true` on all meshes, and disables bind-pose frustum culling on `SkinnedMesh` (`frustumCulled = false`) so animations never vanish near camera edges.

## 6. Skeleton Compatibility for Separate Animations
When loading separate `.glb` animation files (`separateAnimations`):
- Bone/joint names referenced in each animation's `KeyframeTrack` (e.g., `DEF-hips.quaternion`, `DEF-thigh_L.quaternion`) **must match** the target character's `THREE.Skeleton` bone names.
- All locomotion animations (`IDLE`, `WALK`, `RUN`, `JUMP`, `FALL`, `LAND`) must be **in-place** (no root horizontal translation) because `PlayerController` and `PhysicsWorld` drive world-space motion.
- Exporting from Blender: select Armature + Mesh, apply transforms (`Ctrl+A`), set `+Y` up, `+Z` forward, and export as `glTF Binary (.glb)` with **Skinning** and **Animations** enabled.

## 7. Graceful Fallback & Resource Disposal
- Missing or malformed `character.config.json` or `.glb` files are caught in `CharacterLoader.loadCharacter()`, logging a warning and activating the articulated procedural character (`Player.useProceduralFallback()`).
- `Player.disposeModel()` and `AssetManager.disposeSceneResources()` dispose geometries, materials, and textures cleanly on replacement or teardown.
