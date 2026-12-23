"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { MotionConfig } from "framer-motion";
import {
  BUILD_PRESETS,
  buildComponentCount,
  findChassis,
  findCpu,
  findGpu,
  findPsu,
  findRam,
  getDefaultInventory,
} from "@/lib/catalog";
import { validateBuild } from "@/lib/constraints";
import type { BuildConfig, OrderRecord, TierId } from "@/lib/types";
import { Navbar } from "./Navbar";
import { BrandMark } from "./BrandMark";
import { WorkstationStage } from "@/components/stage/WorkstationStage";
import { TierSelector } from "./TierSelector";
import { ConfiguratorSection } from "@/components/shop/ConfiguratorSection";
import { BenchmarkSection } from "@/components/shop/BenchmarkSection";
import { BuildDrawer } from "@/components/shop/BuildDrawer";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const STATUS_DOT = {
  valid: "bg-emerald-400",
  tight: "bg-accent",
  invalid: "bg-danger",
} as const;

const CHAPTERS = [
  { id: "hero", label: "Overview", progress: 0.0 },
  { id: "teardown", label: "Teardown", progress: 0.35 },
  { id: "dual", label: "2× GPU", progress: 0.70 },
  { id: "rack", label: "4U Rack", progress: 0.96 },
] as const;

export function WorkstationShell() {
  const [build, setBuild] = useState<BuildConfig>(BUILD_PRESETS.single);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [inventory, setInventory] = useState<Record<string, number>>(() =>
    getDefaultInventory(),
  );

  const trackRef = useRef<HTMLDivElement>(null);
  const heroCopyRef = useRef<HTMLDivElement>(null);
  const dotRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const scrollProgressRef = useRef(0);

  const validation = useMemo(() => validateBuild(build), [build]);

  // Hydrate shared build from URL query params on mount if present.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tierParam = params.get("tier") as TierId | null;
    if (!tierParam || !["single", "dual", "rack"].includes(tierParam)) return;

    const base = BUILD_PRESETS[tierParam];
    const chassis = findChassis(params.get("chassis") ?? "") ?? base.chassis;
    const cpu = findCpu(params.get("cpu") ?? "") ?? base.cpu;
    const gpu = findGpu(params.get("gpu") ?? "") ?? base.gpus[0];
    const ram = findRam(params.get("ram") ?? "") ?? base.ram;
    const psu = findPsu(params.get("psu") ?? "") ?? base.psu;
    const parsedCount = Number(params.get("gpus") ?? base.gpus.length);
    const gpuCount = Number.isFinite(parsedCount)
      ? Math.max(1, Math.min(4, Math.round(parsedCount)))
      : base.gpus.length;

    setBuild({
      tier: tierParam,
      chassis,
      cpu,
      gpus: Array.from({ length: gpuCount }, () => gpu),
      ram,
      psu,
    });
  }, []);

  // Load live inventory from dedicated catalog API.
  useEffect(() => {
    let active = true;
    fetch("/api/catalog", { cache: "no-store" })
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ inventory?: Record<string, number> }>)
          : null,
      )
      .then((data) => {
        if (active && data?.inventory) setInventory(data.inventory);
      })
      .catch(() => {
        // Keep seeded defaults if offline.
      });
    return () => {
      active = false;
    };
  }, []);

  // Deliberate zero-rerender scroll tracking for hero fade, unified stage, and 4-dot chapter rail.
  useEffect(() => {
    const updateScroll = () => {
      const track = trackRef.current;
      let progress = 0;
      if (track) {
        const rect = track.getBoundingClientRect();
        const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
        progress = Math.max(0, Math.min(1, -rect.top / scrollable));
        scrollProgressRef.current = progress;

        if (heroCopyRef.current) {
          const fade = Math.max(0, 1 - progress / 0.14);
          heroCopyRef.current.style.opacity = fade.toFixed(3);
          heroCopyRef.current.style.transform = `translate3d(0, ${(-progress * 80).toFixed(1)}px, 0)`;
          heroCopyRef.current.style.pointerEvents = fade < 0.05 ? "none" : "auto";
        }
      }

      // Highlight nearest chapter dot on the right-edge rail.
      let nearestIdx = 0;
      let bestDist = Infinity;
      CHAPTERS.forEach((ch, idx) => {
        const d = Math.abs(progress - ch.progress);
        if (d < bestDist) {
          bestDist = d;
          nearestIdx = idx;
        }
      });
      dotRefs.current.forEach((el, idx) => {
        if (!el) return;
        const active = idx === nearestIdx;
        el.style.backgroundColor = active ? "#d9822b" : "rgba(255,255,255,0.22)";
        el.style.height = active ? "20px" : "6px";
      });
    };

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
    };
  }, []);

  const handleJumpToChapter = (progress: number) => {
    const track = trackRef.current;
    if (!track) return;
    const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
    const targetY = track.offsetTop + progress * scrollable;
    window.scrollTo({ top: targetY, behavior: "smooth" });
  };

  const handleSelectTier = (tier: TierId) => {
    setBuild(BUILD_PRESETS[tier]);
  };

  const handleOrderPlaced = (
    _order: OrderRecord,
    nextInventory: Record<string, number>,
  ) => {
    setInventory(nextInventory);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="relative min-h-svh bg-bg text-text-primary">
        <Navbar
          buildCount={buildComponentCount(build)}
          onOpenBuild={() => setDrawerOpen(true)}
        />

        {/* Right-edge 4-dot clickable chapter rail */}
        <nav
          aria-label="Showcase chapters"
          className="fixed top-1/2 right-4 z-40 hidden -translate-y-1/2 flex-col items-center gap-2.5 md:flex"
        >
          {CHAPTERS.map((ch, idx) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => handleJumpToChapter(ch.progress)}
              aria-label={ch.label}
              title={ch.label}
              className="group flex h-6 w-5 items-center justify-center"
            >
              <span
                ref={(el) => {
                  dotRefs.current[idx] = el;
                }}
                className="block w-[3px] rounded-full transition-all duration-300"
                style={{
                  height: idx === 0 ? "20px" : "6px",
                  backgroundColor:
                    idx === 0 ? "#d9822b" : "rgba(255,255,255,0.22)",
                }}
              />
            </button>
          ))}
        </nav>

        {/* Balanced 460vh sticky hero track — responsive pace with magnetic settle */}
        <div ref={trackRef} className="relative h-[280vh] lg:h-[460vh]">
          <div className="sticky top-0 h-svh overflow-hidden bg-bg">
            <div className="absolute inset-0 pt-16">
              <WorkstationStage
                tier={build.tier}
                scrollProgressRef={scrollProgressRef}
              />
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-bg via-bg/70 to-transparent lg:inset-y-0 lg:right-auto lg:h-auto lg:w-[44%] lg:bg-gradient-to-r lg:from-bg/90 lg:via-bg/45 lg:to-transparent"
            />

            <div className="pointer-events-none relative z-20 mx-auto flex h-full max-w-[1600px] flex-col justify-between px-5 pt-24 pb-6 sm:px-8 lg:px-12 lg:pt-28 lg:pb-8">
              <div
                ref={heroCopyRef}
                className="pointer-events-auto max-w-md will-change-transform lg:my-auto"
              >
                <h1 className="text-5xl leading-[1.0] font-semibold tracking-[-0.04em] text-text-primary sm:text-6xl xl:text-7xl">
                  Compute,
                  <br />
                  Refined.
                </h1>
                <p className="mt-4 max-w-xs text-sm text-text-secondary sm:text-base">
                  Modular SFF workstations for AI and compute.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a
                    href="#nodes"
                    className="inline-flex h-11 items-center rounded-full bg-text-primary px-6 text-sm font-medium text-bg transition-opacity hover:opacity-85"
                  >
                    Configure
                  </a>
                  <a
                    href="#benchmarks"
                    className="inline-flex h-11 items-center rounded-full border border-border-strong px-6 text-sm font-medium text-text-primary transition-colors hover:border-text-primary"
                  >
                    Benchmarks
                  </a>
                </div>
              </div>

              <div className="pointer-events-auto flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <TierSelector value={build.tier} onChange={handleSelectTier} />

                <div
                  aria-label="Active specification summary"
                  className="inline-flex items-center gap-4 self-start rounded-full border border-border bg-surface-glass px-5 py-2.5 font-mono text-xs tabular-nums backdrop-blur-md sm:self-auto"
                >
                  <span
                    aria-label={`Build status: ${validation.status}`}
                    className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[validation.status]}`}
                  />
                  <span className="text-text-primary">
                    {validation.totals.totalVramGb} GB
                    <span className="ml-1 text-text-secondary">VRAM</span>
                  </span>
                  <span className="h-3 w-px bg-border-strong" aria-hidden="true" />
                  <span className="text-text-primary">
                    {validation.totals.totalTdpW} W
                  </span>
                  <span className="h-3 w-px bg-border-strong" aria-hidden="true" />
                  <span className="font-medium text-text-primary">
                    {usd.format(validation.totals.totalPrice)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <ConfiguratorSection
          build={build}
          validation={validation}
          inventory={inventory}
          onSelectTier={handleSelectTier}
          onUpdateBuild={setBuild}
          onOpenCheckout={() => setDrawerOpen(true)}
        />

        <BenchmarkSection
          activeTier={build.tier}
          onSelectTier={handleSelectTier}
        />

        <footer className="border-t border-border bg-bg py-10">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
            <span className="inline-flex items-center gap-2.5 text-[13px] font-semibold tracking-[0.24em] text-text-primary">
              <BrandMark className="h-4 w-4 text-text-primary" />
              NODESPEC
            </span>
            <div className="flex items-center gap-7 text-sm text-text-secondary">
              <a href="#nodes" className="transition-colors hover:text-text-primary">
                Configure
              </a>
              <a href="#benchmarks" className="transition-colors hover:text-text-primary">
                Performance
              </a>
              <Link href="/orders" className="transition-colors hover:text-text-primary">
                Orders
              </Link>
            </div>
          </div>
        </footer>

        <BuildDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          build={build}
          validation={validation}
          inventory={inventory}
          onUpdateBuild={setBuild}
          onOrderPlaced={handleOrderPlaced}
        />
      </div>
    </MotionConfig>
  );
}
