# NODESPEC — 1-Day Build Plan

## Phase 1: Foundation & Design Tokens
- [x] Configure Tailwind v4 `@theme` tokens from `DESIGN.md`, fonts (`Inter` + `JetBrains Mono`), and dark root layout.
- [x] Create `src/lib/types.ts` and `src/lib/constraints.ts` (VRAM, TDP, PSU headroom, slot rules).
- [x] Build `Navbar`, hero typography, bottom-left tier pill, and bottom-right `TelemetryCard` with static data.
- **Commit:** `git commit -m "feat: layout shell and design tokens"`

## Phase 2: Procedural 3D Workstation & Perf HUD
- [x] Create `SceneLoader.tsx` (`ssr: false`) and `WorkstationScene.tsx` with studio `<Environment>`, soft key + warm amber rim lights, and `<ContactShadows>`.
- [x] Build `ChassisModel.tsx` procedurally with named `<group>` layers: `base`, `motherboard`, `ram`, `heatsink`, `gpuPrimary`, `gpuSecondary`, `radiator`, `shroud` (perforated top panel texture/material).
- [x] Wire `1x GPU` / `2x GPU` / `Rack` tier toggles to smoothly animate `gpuSecondary` and chassis scale/materials.
- [x] Add collapsible `PerfHud.tsx` reading renderer info (`calls`, `triangles`, FPS, DPR).
- **Commit:** `git commit -m "feat: interactive 3d workstation scene and perf hud"`

## Phase 3: Scroll Choreography
- [ ] Wrap `<Canvas>` in a `sticky top-0 h-screen` inside a `h-[400vh]` scroll container.
- [ ] Drive camera angle, exploded-view layer offsets, and hero copy parallax from scroll progress stored in a ref (zero `setState` in `useFrame`).
- [ ] Add right-edge amber scroll progress rail and minimal hairline callout labels during teardown.
- [ ] Verify smooth touch scrolling on mobile (`390px` viewport).
- **Commit:** `git commit -m "feat: scroll-linked exploded teardown"`

## Phase 4: Supabase Backend & Atomic Checkout
- [ ] Create Supabase project and run `supabase/schema.sql`.
- [ ] Replace hardcoded catalog with server-side fetches from `components`.
- [ ] Build `POST /api/validate` and `POST /api/orders` (re-validating with `constraints.ts` and calling `place_order_atomic` RPC).
- [ ] Build `BuildDrawer` (quantity, component swaps, checkout form) and `/orders` page showing live DB orders & remaining stock.
- **Commit:** `git commit -m "feat: supabase catalog and atomic checkout"`

## Phase 5: Benchmark Section & Polish
- [ ] Add scroll-triggered `BenchmarkBars` comparing `1x GPU`, `2x GPU`, and `Rack` (tokens/s, memory bandwidth, FP16 TFLOPS — clearly labeled as illustrative estimates).
- [ ] Verify responsive breakpoints (`390px`, `768px`, `1440px`), keyboard focus states, and error banners when a build exceeds PSU headroom.
- **Commit:** `git commit -m "feat: benchmark comparison and responsive polish"`

## Phase 6: Deploy & README
- [ ] Push to GitHub, deploy to Vercel with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- [ ] Write a sharp `README.md` highlighting: constraint solver architecture, `useFrame` zero-rerender scroll rig, `PerfHud` draw calls, and atomic PostgreSQL stock locking.
