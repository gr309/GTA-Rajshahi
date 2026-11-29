# Project Padma — Real-World Map Generation (V0.3)

## 1. Road Generation (`GeoRoadGenerator`)
- **Arbitrary Polylines:** Converts OSM `highway` ways into mitered 2D ribbon meshes (`_buildRibbonGeometry`) with upward-facing `+Y` counter-clockwise winding.
- **Hierarchy Layering:** Assigns elevation offsets by road priority (`0.022 m + priority * 0.004 m`) plus `polygonOffset` so trunk/primary/secondary roads connect over side streets without z-fighting.
- **Intersections:** Shared road nodes across `>= 2` drivable ways generate merged circular asphalt aprons (`CircleGeometry` at `y = 0.048 m`) with zero visible gaps.
- **Widths & Markings:** Uses measured OSM `width` when present (`widthMeasured: true`), else `lanes * 3.25 + 1.5`, else road-class defaults (`trunk: 12.5 m`, `secondary: 9.0 m`, `tertiary: 7.5 m`, `residential: 5.2 m`, `living_street: 4.4 m`, `service: 3.8 m`). Dashed centerlines are instanced (`InstancedMesh`) on `priority >= 3` roads outside intersection radii.
- **Footpaths:** Explicit OSM `footway`/`pedestrian` ways render directly; procedural `1.6 m` sidewalk strips are placed along major avenues (`priority >= 4`) where clear of buildings and crossing roads.

## 2. Building Extrusion (`GeoBuildingGenerator`)
- **Arbitrary Polygons & Holes:** Extrudes rectangular, irregular, and concave footprints (including multipolygon interior courtyards) using `THREE.Shape` + `THREE.ExtrudeGeometry` (Earcut triangulation).
- **Height Resolution:** Uses OSM `height` if present (`heightMeasured: true`), else `building:levels * 3.2 m`, else deterministic footprint-area + tag estimates (`heightSource: 'estimated'`).
- **Batching Optimization:** Splits upward roof caps from vertical walls (discarding hidden underside faces), computes tiled world-unit UVs for Rajshahi multi-story window/brick/plaster CanvasTextures, and merges all 836 buildings into ~10 material-bucket meshes + 1 merged roof mesh.

## 3. Polygon Collision & Spatial Grid (`CollisionSystem` + `PhysicsWorld`)
- Instead of oversized rectangular AABBs that block diagonal streets or concave courtyards, each building registers its exact `outer` ring and `holes` in `PhysicsWorld.addStaticPolygon()`, indexed into a `16 m × 16 m` spatial hash grid.
- Character movement queries only nearby cells (`1–4` cells), resolves circle-vs-segment push-out across all polygon edges, and ejects interior overlap safely.
- `ThirdPersonCamera` raycasts against the same spatial-indexed polygons (`raycastPolygons`) for accurate wall and roof corner anti-clipping.

## 4. Environment & Spawn (`GeoEnvironmentGenerator` + `selectValidSpawn`)
- Renders OSM parks (`ShapeGeometry`) and OSM water bodies (`Sonadighi` pond with polygon collision so players cannot walk underwater).
- Places OSM trees + procedural roadside trees and streetlights (`InstancedMesh`) strictly outside building polygons, water bodies, and roadways.
- `selectValidSpawn()` picks the intersection or road node closest to `(0, 0)` verified clear of all building footprints (`>= 1.2 m` edge margin).
