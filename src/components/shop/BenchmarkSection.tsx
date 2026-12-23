"use client";

import { motion } from "framer-motion";
import { BUILD_PRESETS } from "@/lib/catalog";
import { validateBuild } from "@/lib/constraints";
import { TIER_LABELS, type TierId } from "@/lib/types";

interface BenchmarkRow {
  label: string;
  values: Record<TierId, number>;
  max: number;
  suffix: string;
}

const BENCHMARKS: BenchmarkRow[] = [
  {
    label: "AI Training",
    values: { single: 28400, dual: 55200, rack: 110900 },
    max: 118000,
    suffix: "tok/s",
  },
  {
    label: "3D Rendering",
    values: { single: 11400, dual: 21800, rack: 39300 },
    max: 42000,
    suffix: "pts",
  },
  {
    label: "FP32 Compute",
    values: { single: 82, dual: 161, rack: 318 },
    max: 340,
    suffix: "TFLOPS",
  },
];

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

interface BenchmarkSectionProps {
  activeTier: TierId;
  onSelectTier: (tier: TierId) => void;
}

export function BenchmarkSection({
  activeTier,
  onSelectTier,
}: BenchmarkSectionProps) {
  const tierStats = validateBuild(BUILD_PRESETS[activeTier]).totals;

  return (
    <section
      id="benchmarks"
      aria-label="Performance comparison"
      className="border-t border-border bg-bg py-28 sm:py-36"
    >
      <div className="mx-auto grid max-w-[1440px] items-start gap-14 px-5 sm:px-8 lg:grid-cols-12 lg:px-12">
        <div className="lg:col-span-5">
          <h2 className="text-4xl leading-[1.05] font-semibold tracking-[-0.03em] text-text-primary sm:text-5xl">
            Performance
          </h2>

          <div className="mt-8 inline-flex items-center gap-1 rounded-full border border-border bg-surface p-1">
            {(["single", "dual", "rack"] as TierId[]).map((tier) => {
              const selected = tier === activeTier;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => onSelectTier(tier)}
                  className={`h-9 rounded-full px-4 text-xs font-medium transition-colors ${
                    selected
                      ? "bg-text-primary text-bg"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {TIER_LABELS[tier]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-8 lg:col-span-7">
          {BENCHMARKS.map((row) => {
            const val = row.values[activeTier];
            const pct = Math.min(100, (val / row.max) * 100);
            return (
              <div key={row.label}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-sm font-medium text-text-primary">
                    {row.label}
                  </span>
                  <span className="font-mono text-sm text-text-primary tabular-nums">
                    {val.toLocaleString("en-US")}{" "}
                    <span className="text-text-secondary">{row.suffix}</span>
                  </span>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.div
                    initial={false}
                    animate={{ width: `${pct}%` }}
                    transition={{
                      type: "spring",
                      stiffness: 120,
                      damping: 24,
                    }}
                    className="h-full rounded-full bg-accent"
                  />
                </div>
              </div>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 font-mono text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-6">
              <span className="text-text-primary">
                {tierStats.totalVramGb} GB
                <span className="ml-1 text-text-secondary">VRAM</span>
              </span>
              <span className="text-text-primary">
                {tierStats.totalTdpW} W
                <span className="ml-1 text-text-secondary">TDP</span>
              </span>
              <span className="text-text-primary">
                {usd.format(tierStats.totalPrice)}
              </span>
            </div>
            <div className="flex items-center gap-5 font-sans">
              <span className="text-text-secondary">Estimated throughput</span>
              <a
                href="#nodes"
                className="text-text-primary underline underline-offset-4 transition-opacity hover:opacity-75"
              >
                Select tier
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
