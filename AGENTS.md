# NODESPEC — Agent Instructions

## Project Overview
NODESPEC is a responsive 3D custom SFF AI/HPC workstation storefront built with Next.js (App Router, TypeScript), Tailwind CSS v4, React Three Fiber v9 + Drei, Framer Motion, and Supabase (PostgreSQL).

## Working Rules
- **Phase by phase:** Complete only the requested phase in `PLAN.md`. Do not scaffold unrequested pages or mock features early.
- **Learn-as-we-build:** After each edit, end with a 3–5 bullet explanation of how the changed files communicate (state flow, rendering boundary, or SQL transaction).
- **Verify before finishing:** Run `npm run build` or `npx tsc --noEmit` after structural changes and fix TypeScript/ESLint errors before reporting done.

## Architecture & Performance Guardrails
- **Server-first App Router:** Keep `src/app/page.tsx` and API routes as Server Components/handlers. Only add `'use client'` at leaf interactive/3D boundaries.
- **R3F SSR safety:** Load `WorkstationScene.tsx` via `next/dynamic` with `{ ssr: false }` inside `src/components/three/SceneLoader.tsx`.
- **Zero `setState` in `useFrame`:** Store scroll progress, lerp targets, and animations in refs; mutate Three.js object transforms directly inside `useFrame`.
- **Pixel ratio & draw calls:** Cap `<Canvas dpr={[1, 2]}>`, use `frameloop="always"` only while animating (or `"demand"` when idle where practical), and reuse geometries/materials.
- **Shared constraint logic:** Put compatibility rules (VRAM sum, TDP + 25% PSU headroom, slot count, chassis form factor) in `src/lib/constraints.ts` and execute the exact same function on both the client and `POST /api/orders`.
- **Atomic stock updates:** Never decrement stock with separate `SELECT` then `UPDATE` calls in JS. Always call the PostgreSQL RPC `place_order_atomic`.

## Visual Fidelity
Follow `DESIGN.md` strictly and use your design related skills to avoid slop and generic since this needs to be unique. Do not add generic purple/blue neon gradients, floating decorative blobs, drop-shadow clutter, or placeholder lorem ipsum.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
