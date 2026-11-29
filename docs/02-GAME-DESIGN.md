# Project Padma — Game Design (V0.1)

## 1. Setting & Atmosphere: "Padma Para, Rajshahi"
The V0.1 neighborhood represents a fictionalized urban block in Rajshahi, nicknamed **Padma Para**. Key visual hallmarks of urban Bangladesh are translated into a clean, stylized 3D aesthetic:
- **Architecture:** Reinforced-concrete flat-roof buildings (2–5 stories) with parapet walls, rooftop water tanks, sunshades (*chajja*) over windows, and terracotta red-brick or warm-toned plastered facades.
- **Street Life Flavor:** Ground-floor shops with metal rolling shutters, fabric/tin awnings, and bilingual Bengali + English signboards (tea stalls, bookshops, pharmacies, bakeries, electronics, mango goods).
- **Streetscape:** Two-lane main asphalt roads with central dashed lines, zebra crosswalks, concrete curbs, raised footpaths, utility poles, streetlights, and leafy mango/neem-style shade trees.
- **Pocket Park:** A small shaded neighborhood park with concrete walkways, wooden-slat benches, and trees in the northeast quadrant.
- **Lighting & Mood:** Crisp late-morning Rajshahi sunlight — warm directional sun (`#fff4dc`), cool sky-blue hemisphere ambient fill (`#8ecae6` / `#6b5e4c`), soft distance fog, and crisp contact shadows.

## 2. Player Experience & Controls
The player spawns on the footpath near the central intersection, overlooking Padma Road and nearby shops.

| Input | Action | Notes |
|---|---|---|
| `W` | Move Forward | Relative to camera heading |
| `S` | Move Backward | Relative to camera heading |
| `A` | Strafe Left | Relative to camera heading |
| `D` | Strafe Right | Relative to camera heading |
| `Shift` | Sprint / Run | Increases speed from 2.5 m/s to 5.5 m/s |
| `Space` | Jump | Vertical impulse when grounded |
| `Mouse` | Orbit Camera | Horizontal yaw (360°) & vertical pitch (clamped) |
| `Escape` | Pause / Release Mouse | Exits pointer lock and opens Pause Menu |
| `R` | Reset Position | Returns character to safe spawn point |

## 3. Character Design & Feel
- **Scale:** `1 unit = 1 meter`. Character height is `1.8 m`, collision radius `0.38 m`.
- **Movement Feel:**
  - Responsive acceleration and crisp deceleration so stopping on footpaths or near shopfronts feels intentional.
  - Character rotates smoothly toward the current velocity vector, allowing natural strafing/turning while orbiting the camera.
  - Procedural idle breathing, walking stride, brisk running lean/arm-swing, and airborne jump pose provide immediate visual feedback.
- **Extensibility:** The character's visual mesh and animation driver are decoupled from physics/movement so a rigged GLTF/GLB human character can be swapped in seamlessly in V0.2+.

## 4. Camera Design
- Classic over-the-back third-person camera (`4.8 m` default follow distance, `1.55 m` pivot height).
- Smooth positional tracking (`exponential damping`) prevents micro-jitter.
- Automatic collision pull-in ensures buildings never occlude the player when backing into a wall.
