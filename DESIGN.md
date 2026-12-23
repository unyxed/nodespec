# NODESPEC — Design System & Motion Spec

## Aesthetic Direction
Refined matte obsidian studio hardware showcase (Apple Hardware / Dieter Rams industrial discipline). Generous whitespace, razor-thin 1px borders, zero visual noise, one warm metallic accent.

## Color Tokens (Tailwind v4 `@theme`)
- `--color-bg`: `#09090B` (Matte obsidian canvas)
- `--color-surface`: `#111114` (Elevated dark panels)
- `--color-surface-glass`: `rgba(18, 18, 22, 0.72)` with `backdrop-blur-md`
- `--color-border`: `rgba(255, 255, 255, 0.09)` (1px crisp hairlines)
- `--color-border-strong`: `rgba(255, 255, 255, 0.22)`
- `--color-text-primary`: `#F4F4F5`
- `--color-text-secondary`: `#A1A1AA`
- `--color-accent`: `#D9822B` (Brushed warm amber/copper — used sparingly for active states, rim lighting, progress rail, warnings)
- `--color-danger`: `#EF4444` (Only for constraint violations, e.g., PSU exceeded)

## Typography
- **Display & UI:** `Inter` (or `Space Grotesk` for hero headline only), tight tracking (`-0.03em`) on headings.
- **Specs, Prices & Telemetry:** `JetBrains Mono` with `tabular-nums` so ticking numbers (`96 GB`, `850 W`, `$4,290`) never cause layout jitter.

## Layout & Glass Components
- **Top Navbar:** Fixed translucent bar (`h-16`), `NODESPEC` wordmark left, `Nodes` / `GPUs` / `Benchmarks` center, `Build (N)` pill right.
- **Hero:** Left-aligned editorial headline (`Compute, Refined`), concise subtitle, primary white pill CTA (`Configure Node`), secondary ghost button (`Compare Builds`). Right/center holds the interactive 3D canvas.
- **Bottom-Left Configurator Pill:** Glassmorphic pill toggling `1x GPU`, `2x GPU`, `Rack`.
- **Bottom-Right Telemetry Card:** Compact glassmorphic readout displaying `VRAM`, `TDP`, `Price`, and a subtle compatibility dot (green = valid, amber = tight headroom, red = invalid).
- **Perf HUD:** Tiny collapsed `PERF` badge in top-right below navbar; expands to show live FPS, draw calls, triangles, and DPR.

## Scroll Choreography (400vh Sticky Track)
1. **0.00 – 0.25 (Hero → Orbit):** Hero copy glides upward & fades out. Chassis centers and rotates smoothly to a 3/4 isometric angle.
2. **0.25 – 0.65 (Exploded Teardown):** Staggered vertical separation for `shroud`, `radiator`, `gpu`, `ram`, and `heatsink` groups. Ultra-thin hairline callout labels fade in beside each layer.
3. **0.65 – 0.85 (Tier Reassembly):** Components ease back together; warm amber rim light sweeps across the chassis.
4. **0.85 – 1.00 (Docked Comparison):** Model scales slightly and docks beside benchmark bars; right-edge amber scroll rail completes.
