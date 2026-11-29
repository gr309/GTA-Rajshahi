# 22 — Visual Reference & 100×100 m Reconstruction Inventory

## 1. High-Detail Reconstruction Zone (`100 × 100 m` around Zero Point)

Retaining the full `500 × 500 m` Shaheb Bazar map, the immediate core centered on **Zero Point (`24.365344° N, 88.599947° E`, `(0, 0)`)** covers `x, z ∈ [-55, +55]` and contains **`39` OSM buildings**, **`6` converging roads**, **`1` major named mosque adjacent at South-East (`way-440309809`)**, plus **Bhubonmohon Park (`way-654076024`)** and **Sonadighi (`way-446368550`)** in the wider `500 m` extract.

### Priority Inventory of Core Structures

| Priority | OSM ID / Feature | Real-World Name / Type | World Pos `(x, z)` | WGS84 `(lat, lon)` | Est. Size / Height | References Available | Status |
|---|---|---|---|---|---|---|---|
| P0 | `node/773392322` | Shaheb Bazar Zero Point Crossroads | `(0.0, 0.0)` | `24.365344, 88.599947` | Trunk + Secondary/Tertiary Junction | OSM node + published coordinates; Wikimedia evening views (`File:Saheb Bazaar Rajshahi.jpg`) | Geometry **Verified**; street furniture/plaque **Missing reference** |
| P0 | `way-440309809` | **Shaheb Bazar Boro Masjid** (Central Mosque) | `(16.0, 55.1)` | `24.364847, 88.600105` | `423.5 m²` footprint, est. `12.8 m (4F)`; travel sources cite 5 stories + dome/minarets | Footprint **Verified**; Wikimedia `File:Shaheb Bazar Boro Jame Mosque (1).jpg` noted as reference target | **Requires manual reconstruction** (`visual-overrides.json`) |
| P1 | `way-1058430438` | Zero Point NE Corner Commercial Block 1 | `(7.0, -17.0)` | `24.365498, 88.600016` | `77.5 m²`, est. `6.4 m (2F)` | Footprint **Verified**; appearance unknown | **Approximate** (no street photo) |
| P1 | `way-1058430437` | Zero Point NE Corner Commercial Block 2 | `(17.2, -17.6)` | `24.365503, 88.600116` | `80.4 m²`, est. `9.6 m (3F)` | Footprint **Verified** | **Approximate** |
| P1 | `way-1058055064` | Zero Point SW Commercial Complex (`JB Shopping Mall` corridor) | `(-17.8, 11.6)` | `24.365240, 88.599772` | `253.8 m²`, est. `12.8 m (4F)` | Footprint **Verified** | **Approximate** |
| P1 | `way-1087814971` | Zero Point SW Block 2 | `(-20.5, 25.9)` | `24.365110, 88.599745` | `253.8 m²`, est. `12.8 m (4F)` | Footprint **Verified** | **Approximate** |
| P1 | `way-1058486982` | Zero Point NW Corner Building (`Star Kabab` / `EXIM ATM` block) | `(-23.6, -22.3)` | `24.365545, 88.599714` | `46.7 m²`, est. `3.2 m (1F)` | Footprint **Verified** | **Approximate** |
| P1 | `way-1087814972` | South Tertiary St Commercial Building | `(-5.3, 35.0)` | `24.365028, 88.599895` | `126.8 m²`, est. `6.4 m (2F)` | Footprint **Verified** | **Approximate** |
| P1 | `way-1058430398` | New Market Rd East (`IFIC Bank` `node/5130570651` site) | `(12.4, -42.7)` | `24.365730, 88.600069` | `89.4 m²`, est. `6.4 m (2F)` | Footprint & bank POI **Verified** | **Approximate** |
| P2 | `way-676732491` & `way-676732489` | Natore Road Dual-Carriageway (`N6`) | E–W across `(0,0)` & `(0.7,-8.6)` | Corridor | `7.2 m` per carriageway | Topology & `surface=asphalt` **Verified**; median details unverified | **Verified / Approximate** |
| P2 | `way-45328697` | New Market Road (`lanes=2`) | North from Zero Point | Corridor | `8.0 m` (`lanes=2`), `surface=asphalt` | Topology & lanes **Verified** | **Verified** |
| P2 | `way-654076024` | Bhubonmohon Park *(wider zone anchor)* | `(-79.4, -118.9)` | NW quadrant | Park polygon | Footprint **Verified** | **Approximate** |
| P2 | `way-446368550` | Sonadighi Pond *(wider zone anchor)* | `(-247.3, -164.0)` | NW edge | Water polygon; Wikimedia `File:Sonadighi (5).jpg` | Footprint **Verified**; embankment approximate | **Approximate** |

*(All `39` building OSM IDs inside `[-55, +55]` have verified footprints in `world.json`, `0` OSM measured heights, and require reference photographs to verify actual floor counts, colors, balconies, and shop signage.)*

## 2. Verified vs Estimated/Unverified Environment Details

| Element | Verified Information | Estimated / Unverified Details |
|---|---|---|
| **Street Network & Intersections** | OSM positions, directions, road classes (`trunk`, `secondary`, `tertiary`, `residential`), `surface=asphalt`, `lanes=2` on New Market Rd | Exact curb widths, median railing style, crosswalk fade state, concrete drain covers |
| **Buildings (`836` total, `39` core)** | Exact polygon footprints from OpenStreetMap; `Shaheb Bazar Boro Masjid` + commercial bank/restaurant POIs (`IFIC`, `Agrani`, `Star Kabab`, etc.) | Story heights, facade plaster/tile colors, AC/grille density, exact signage layouts |
| **Electric Auto-Rickshaw ("EasyBike / Borak")** | Verified published manufacturer dimensions: Length `2.60–2.87 m`, Width `1.05–1.38 m`, Height `1.78–1.80 m`, 3 wheels | Rajshahi-specific paint liveries, canopy canvas frame details, side grill tubing, rear bumper plate |

## 3. Exact Field Photography Checklist Required from Project Owner
To move any structure or vehicle from `Approximate` / `Placeholder` to **Verified**, capture orthogonal & 3/4 street-level photos (avoiding copyrighted screenshots) around `24.365344° N, 88.599947° E` and save under `docs/references/`:
1. **Zero Point Center Panorama:** 4 wide shots looking N (New Market Rd), E (Natore Rd), S (towards Boro Masjid), W (Natore Rd towards Sonadighi Mor) showing road dividers, lampposts, overhead cables, and corner junctions.
2. **Shaheb Bazar Boro Masjid (`way-440309809`):** Front North & West elevations, main gate, minaret height proportion relative to adjacent buildings, facade tiles/paint color, domes.
3. **4 Corner Blocks at Zero Point (`way-1058430438`, `way-1058055064`, `way-1058486982`, `way-1058430437`):** Straight-on photos showing ground-floor shop shutters, awning materials, upper balconies, concrete grilles, and rooftop parapet shapes.
4. **Rajshahi Electric Auto-Rickshaw:** Side, 3/4 front, rear, dashboard/handlebar interior, and front fork suspension close-ups.
5. **Street Surfaces & Drainage:** Concrete footpath slabs, curbstone height, open/slotted roadside drain covers, typical Rajshahi City Corporation streetlight poles and transformer posts.
