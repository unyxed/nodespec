# NODESPEC

A minimal, full-stack custom SFF AI/HPC workstation storefront built with **Next.js 16 (App Router, TypeScript)**, **Tailwind CSS v4**, **Framer Motion**, **Vitest**, and **Supabase / PostgreSQL** (with an atomic local JSON fallback so it runs out of the box with zero external setup).

![NODESPEC Hero](docs/screenshots/hero.png)

## Highlights

- **GPU Neural 48fps Cinema Stage (Zero Quality Pop):** A single 480-frame WebP sequence enhanced locally on an NVIDIA RTX 5050 via **RIFE v4.6** neural optical flow (`24fps → 48fps`, zero `tblend` double-exposure ghosting) and **Real-ESRGAN** neural 2× super-resolution (`1280×720 → 2560×1440`, supersampled to `2048×1152` obsidian WebP) powers the hero, scroll-driven teardown, `2× GPU` transition, and `4U Rack` conversion seamlessly.
- **Magnetic Idle Settle & Zero-Rerender Scroll Rig:** Passive scroll listeners update refs directly inside `requestAnimationFrame` to drive the 4-dot chapter rail, chapter captions, bare hairline callouts, and frame index with zero React re-renders. When scrolling pauses for `220ms`, the stage smoothly settles onto the nearest unblurred resting keyframe.
- **Shared Constraint Solver (`src/lib/constraints.ts`):** Pure TypeScript validation for VRAM totals, TDP + `25%` PSU headroom (rounded to 50 W steps), chassis slot count, and GPU clearance runs identically in the browser, `POST /api/validate`, and `POST /api/orders`.
- **Atomic Checkout & Live Inventory:** `POST /api/orders` calls the PostgreSQL RPC `place_order_atomic` (`SELECT ... FOR UPDATE` row locking in `supabase/schema.sql`) when Supabase env vars are configured, or falls back seamlessly to a mutex-serialized atomic store in `.data/nodespec-store.json`.
- **Shareable Build URLs:** Custom builds hydrate from URL query parameters (`?tier=&chassis=&gpu=&gpus=&cpu=&ram=&psu=`) with a one-click **Copy link** button inside the configurator.
- **Test Coverage:** 19 Vitest unit and route-handler tests covering catalog integrity, constraint solver rules, validation API errors, atomic stock reservation, and `409 Conflict` insufficient-stock protection.

## Screenshots

| Exploded Teardown | Custom Configurator |
| --- | --- |
| ![Exploded Teardown](docs/screenshots/teardown.png) | ![Custom Configurator](docs/screenshots/configure.png) |

| Performance Comparison | Orders & Live Inventory |
| --- | --- |
| ![Performance Comparison](docs/screenshots/performance.png) | ![Orders & Live Inventory](docs/screenshots/orders.png) |

## Architecture

```text
src/
├── app/
│   ├── api/
│   │   ├── catalog/route.ts    # GET catalog + live inventory snapshot
│   │   ├── validate/route.ts   # POST server-side build constraint validation
│   │   ├── orders/route.ts     # GET orders/inventory, POST atomic order creation
│   │   └── __tests__/          # Vitest API route tests
│   ├── orders/page.tsx         # Live orders & 17-SKU inventory dashboard (Next 16 connection())
│   ├── icon.svg                # Original NODESPEC geometric node mark
│   └── page.tsx                # Storefront entry
├── components/
│   ├── layout/                 # BrandMark, Navbar, TierSelector, WorkstationShell
│   ├── shop/                   # ConfiguratorSection, BuildDrawer, BenchmarkSection
│   ├── stage/                  # WorkstationStage (unified WebP canvas + magnetic settle)
│   └── three/                  # Earlier R3F/Blender procedural prototype (preserved)
└── lib/
    ├── catalog.ts              # 17-SKU hardware catalog & presets
    ├── constraints.ts          # Shared pure compatibility solver
    ├── store.ts                # Supabase RPC + atomic local JSON fallback
    ├── types.ts                # Shared domain types
    └── __tests__/              # Vitest unit tests
```

## Getting Started

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # Run 19 Vitest unit & API tests
npm run build    # Production TypeScript + Next.js build
```

### Connecting Supabase (Optional)

By default, orders and inventory persist atomically in `.data/nodespec-store.json`. To switch to PostgreSQL/Supabase:

1. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor to create tables, seed all 17 SKUs, and install `place_order_atomic`.
2. Add environment variables in `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```

## License

MIT
