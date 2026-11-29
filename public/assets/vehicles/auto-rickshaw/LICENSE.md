# Electric Auto-Rickshaw (EasyBike / Borak) Status & Blender Workflow

- **Runtime Asset Status:** **Missing external asset** (`modelUrl: null`, procedural fallback retained temporarily in `src/vehicles/types/AutoRickshaw.js`).
- **Verification Note:** No authentic CC0/CC-BY Bangladeshi three-wheel electric auto-rickshaw ("EasyBike" / "Borak") 3D model was found in verified open-license repositories. Per project visual accuracy rules, unrelated vehicles (e.g., cargo mini-trucks) were rejected rather than mislabeled.
- **Included Blender Starter Template:**
  - `auto_rickshaw_starter.blend` (generated via `scripts/assets/blender_templates/auto_rickshaw_starter.py`)
  - Exact verified Rajshahi dimensions (`2.75 m × 1.38 m × 1.78 m`), wheel radius (`0.24 m`), wheelbase (`1.90 m`), and runtime pivot empties (`steer-f`, `wheel-f`, `wheel-rl`, `wheel-rr`).
- **Integration Instructions:** Model curved fiberglass nose cowling, windscreen, leaf-spring rear axle, passenger canopy, seats, headlights, and PBR textures in `auto_rickshaw_starter.blend`, export to `public/assets/vehicles/auto-rickshaw/auto-rickshaw.glb`, validate with `npm run asset:validate`, and set `"modelUrl": "/assets/vehicles/auto-rickshaw/auto-rickshaw.glb"` in `vehicle.config.json`.
