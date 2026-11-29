# Project Padma — Environment Asset System (V0.4)

## 1. Roads, Intersections & Footpaths (`GeoRoadGenerator`)
- **Road Surfaces:** Mitered polyline ribbons layered by OSM road classification priority (`0.022 + priority * 0.004`) with `polygonOffset` and circular junction pads (`GeoIntersections`).
- **Markings & Crosswalks:** Parallel dashed white centerlines (`PlaneGeometry(0.16, 2.4)`) on `priority >= 3` roads and instanced zebra crosswalk stripes at major `trunk`/`secondary` intersections.
- **Footpaths & Curbs:** Explicit OSM `footway` ways plus procedural `1.6 m` concrete sidewalk ribbons and curbs along `priority >= 4` roads wherever clear of building footprints, crossing roadways, and intersection aprons.

## 2. Street Environment Props (`GeoEnvironmentGenerator`)
All street props are placed deterministically and filtered via `_isSpotClear()` against building polygons, water bodies, and roadways:
- **Streetlights & Utility Poles:** `InstancedMesh` poles along major/secondary roads (`priority >= 3`), paired with merged overhead utility wires (`y = 6.85 m`) connecting consecutive poles.
- **Trees:** OSM `natural=tree` nodes plus procedural roadside mango/neem/banyan shade trees (`InstancedMesh`).
- **Urban Furniture & Local Flavor:** `InstancedMesh` benches, green municipal trash bins, roadside tea stalls (`চা / TEA` counters + awnings), concrete planters, and directional neighborhood road signs.
- **Collision Policy:** Tree trunks, streetlights, utility poles, benches, planters, and tea stalls register compact player-only colliders (`blocksCamera: false`). Tiny trash bins and overhead wires have no collision so pedestrian movement remains smooth.

## 3. Parks & Water Bodies
- **Bhubonmohon Park (`way-654076024`):** Preserves the exact OSM polygon boundary while adding cross-walkways, central brick planter monument, benches, and banyan/shade trees.
- **Sonadighi (`way-446368550`) & Pond (`way-240369319`):** Preserves verified OSM shoreline polygons, adds a raised stone/concrete embankment rim (`1.1 m` wide), rippled water surface material, lakeside bench/tree, and polygon collision preventing walking underwater.

## 4. Asset Provenance & Licenses
- All V0.4 procedural textures, CanvasTexture atlases, street props, and facade meshes are original to Project Padma.
- Default character (`character.glb`) remains Quaternius's *Universal Animation Library* (**CC0 1.0**).
- Underlying geographic footprints and road layouts remain **OpenStreetMap** data (**ODbL 1.0**).
