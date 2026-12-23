"use client";

import { useEffect, useState } from "react";
import { Gauge } from "lucide-react";

export interface PerfStats {
  fps: number;
  calls: number;
  triangles: number;
  dpr: number;
}

export const INITIAL_PERF_STATS: PerfStats = {
  fps: 0,
  calls: 0,
  triangles: 0,
  dpr: 1,
};

interface PerfHudProps {
  /** Mutable ref written by the in-canvas probe; polled here at 4 Hz. */
  statsRef: { current: PerfStats };
}

/**
 * Tiny collapsed PERF badge (top-right of the scene frame). Expands to show
 * live renderer stats. The probe inside the Canvas writes to `statsRef`
 * directly (no setState in useFrame); this component only polls it.
 */
export function PerfHud({ statsRef }: PerfHudProps) {
  const [open, setOpen] = useState(false);
  const [stats, setStats] = useState<PerfStats>(INITIAL_PERF_STATS);

  useEffect(() => {
    if (!open) return;
    setStats({ ...statsRef.current });
    const id = window.setInterval(() => setStats({ ...statsRef.current }), 250);
    return () => window.clearInterval(id);
  }, [open, statsRef]);

  return (
    <div className="absolute top-4 right-4 z-10 flex flex-col items-end gap-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-surface-glass px-3 font-mono text-[11px] tracking-[0.14em] text-text-secondary backdrop-blur-md transition-colors hover:text-text-primary"
      >
        <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
        PERF
      </button>

      {open && (
        <dl
          aria-label="Renderer performance"
          className="w-44 space-y-1.5 rounded-xl border border-border bg-surface-glass p-3 font-mono text-xs tabular-nums backdrop-blur-md"
        >
          <div className="flex items-baseline justify-between">
            <dt className="text-text-secondary">FPS</dt>
            <dd className="text-text-primary">{Math.round(stats.fps)}</dd>
          </div>
          <div className="flex items-baseline justify-between">
            <dt className="text-text-secondary">Calls</dt>
            <dd className="text-text-primary">{stats.calls}</dd>
          </div>
          <div className="flex items-baseline justify-between">
            <dt className="text-text-secondary">Triangles</dt>
            <dd className="text-text-primary">{stats.triangles.toLocaleString("en-US")}</dd>
          </div>
          <div className="flex items-baseline justify-between">
            <dt className="text-text-secondary">DPR</dt>
            <dd className="text-text-primary">{stats.dpr.toFixed(2)}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
