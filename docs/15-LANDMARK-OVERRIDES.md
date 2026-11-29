# Project Padma — Custom Landmark Override System (V0.4)

## 1. Purpose
Allows selected OpenStreetMap building footprints (e.g., historic mosques, schools, markets, monuments) to be replaced with custom authored `.glb` 3D models or verified height overrides without modifying world-generation code.

## 2. Configuration (`visual-overrides.json`)
Located alongside each geographic map at `public/maps/rajshahi/<area>/visual-overrides.json`:
```json
{
  "version": "1.0",
  "mapId": "shaheb-bazar",
  "heightOverrides": {
    "way-440309809": 12.8
  },
  "landmarks": [
    {
      "id": "way-440309809",
      "osmId": 440309809,
      "name": "Shaheb Bazar Boro Masjid",
      "modelUrl": "/assets/landmarks/boro-masjid.glb",
      "position": { "x": 16.04, "y": 0, "z": 55.06 },
      "rotationY": 0,
      "scale": 1.0,
      "verticalOffset": 0,
      "collision": "polygon",
      "provenance": "Custom authored GLB",
      "license": "CC-BY-4.0 or CC0"
    }
  ]
}
```

## 3. Loader & Fallback Behavior (`LandmarkLoader`)
1. `LandmarkLoader.loadOverrides()` fetches and validates `visual-overrides.json` (returning empty overrides if absent).
2. `LandmarkLoader.loadCustomLandmarkModels()` loads any entry with a non-null `modelUrl` via Three.js `GLTFLoader`.
3. If `modelUrl` is `null` or the `.glb` file fails to load, `LandmarkLoader` logs a warning and `GeoBuildingGenerator` automatically renders the building as an enhanced L2 procedural structure while preserving its exact OSM polygon collider.
4. No fake or placeholder binary `.glb` landmark files are committed.
