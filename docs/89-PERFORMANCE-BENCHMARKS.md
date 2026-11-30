# 89 — Performance Benchmarks (V1.0.0-alpha)

## Measured Headless CPU SwiftShader Baseline
*Note: Measurements below were captured on headless Linux Chrome using CPU SwiftShader WebGL (`--use-angle=swiftshader`) at `1280×720`. Hardware GPU frame rates are marked unverified in this environment.*

| Scenario | World / Preset | Load Time | Draw Calls | Triangles | JS Heap | FPS (SwiftShader) |
|---|---|---|---|---|---|---|
| Production Preview (`shaheb-bazar` Menu -> `rajshahi-expanded`) | `2×2 km` / High | `~4,707 ms` | `489–544` | `154.8k–204.1k` | `235 MB` | `~1 FPS` (CPU) |
| Outer Chunk (`chunk_2_-2`) | `2×2 km` / High | — | `282` | `168.7k` | `235 MB` | `~1 FPS` (CPU) |
| Static `shaheb-bazar` | `500×500 m` / High | `~2,189 ms` | `285` | `72.4k` | `33–56 MB` | `1–3 FPS` (CPU) |

## Local Hardware GPU Benchmarking Procedure
1. Run `npm run build && npm run preview` on a desktop GPU machine (Chrome/Edge/Firefox).
2. Enable **Show Telemetry & Debug HUD** in Settings -> Graphics.
3. Record FPS, Frame Time (`ms`), Draw Calls, Triangles, `Chunk`, and `Stream` metrics under **Low**, **Medium**, and **High** presets while driving across 5+ chunks.
