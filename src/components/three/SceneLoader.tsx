"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import { Box } from "lucide-react";
import { TIER_LABELS, type TierId } from "@/lib/types";
import { INITIAL_PERF_STATS, PerfHud, type PerfStats } from "./PerfHud";

// R3F touches `window` at import/render time, so the scene chunk is
// client-only. Per Next 16 docs, `ssr: false` must live in a Client
// Component — this file is that boundary.
const WorkstationScene = dynamic(
  () => import("./WorkstationScene").then((mod) => mod.WorkstationScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full flex-col items-center justify-center gap-4">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-border text-text-secondary">
          <Box className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
        </span>
        <p className="font-mono text-xs tracking-[0.18em] text-text-secondary uppercase">
          Preparing workstation
        </p>
      </div>
    ),
  },
);

interface SceneLoaderProps {
  tier: TierId;
  chassisName: string;
}

export function SceneLoader({ tier, chassisName }: SceneLoaderProps) {
  const statsRef = useRef<PerfStats>({ ...INITIAL_PERF_STATS });

  return (
    <div className="relative h-full min-h-[380px] overflow-hidden rounded-2xl border border-border bg-surface/60 [background:radial-gradient(720px_520px_at_58%_42%,rgba(244,244,245,0.07),transparent_70%)] lg:min-h-0">
      {/* Corner registration ticks framing the canvas viewport. */}
      <span aria-hidden="true" className="pointer-events-none absolute top-3 left-3 z-10 h-3 w-3 border-t border-l border-border-strong" />
      <span aria-hidden="true" className="pointer-events-none absolute top-3 right-3 z-10 h-3 w-3 border-t border-r border-border-strong" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 z-10 h-3 w-3 border-b border-l border-border-strong" />
      <span aria-hidden="true" className="pointer-events-none absolute right-3 bottom-3 z-10 h-3 w-3 border-r border-b border-border-strong" />

      <p className="pointer-events-none absolute bottom-4 left-4 z-10 font-mono text-[11px] tracking-[0.16em] text-text-secondary uppercase tabular-nums">
        {TIER_LABELS[tier]} · {chassisName}
      </p>

      {/* Soft studio vignette over the canvas. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[5] rounded-2xl shadow-[inset_0_0_140px_rgba(0,0,0,0.55)]"
      />

      <PerfHud statsRef={statsRef} />

      <div className="absolute inset-0 cursor-grab active:cursor-grabbing">
        <WorkstationScene tier={tier} statsRef={statsRef} />
      </div>
    </div>
  );
}
