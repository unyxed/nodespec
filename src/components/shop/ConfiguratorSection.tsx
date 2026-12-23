"use client";

import { useState } from "react";
import { AlertTriangle, Check, Link2, Minus, Plus } from "lucide-react";
import {
  CHASSIS_CATALOG,
  CPU_CATALOG,
  GPU_CATALOG,
  PSU_CATALOG,
  RAM_CATALOG,
} from "@/lib/catalog";
import {
  TIER_LABELS,
  type BuildConfig,
  type BuildValidation,
  type ChassisComponent,
  type CpuComponent,
  type GpuComponent,
  type PsuComponent,
  type RamComponent,
  type TierId,
} from "@/lib/types";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const PREVIEW_IMAGE: Record<TierId, string> = {
  single: "/media/keyframes/hero-1x.webp",
  dual: "/media/keyframes/hero-2x.webp",
  rack: "/media/keyframes/hero-rack.webp",
};

interface ConfiguratorSectionProps {
  build: BuildConfig;
  validation: BuildValidation;
  inventory: Record<string, number>;
  onSelectTier: (tier: TierId) => void;
  onUpdateBuild: (next: BuildConfig) => void;
  onOpenCheckout: () => void;
}

function OptionRow({
  name,
  spec,
  price,
  selected,
  stock,
  warning,
  onClick,
}: {
  name: string;
  spec?: string;
  price: number;
  selected: boolean;
  stock?: number;
  warning?: string;
  onClick: () => void;
}) {
  const soldOut = stock !== undefined && stock <= 0;
  const lowStock = stock !== undefined && stock <= 5;
  return (
    <button
      type="button"
      disabled={soldOut}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-4 rounded-xl border px-4 py-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        selected
          ? warning
            ? "border-danger/70 bg-danger/[0.06]"
            : "border-accent/80 bg-surface"
          : "border-border bg-transparent hover:border-border-strong hover:bg-white/[0.02]"
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <span className="truncate text-sm font-medium text-text-primary">
            {name}
          </span>
          {lowStock && (
            <span
              className={`shrink-0 text-[11px] ${
                soldOut ? "text-danger" : "text-accent"
              }`}
            >
              {soldOut ? "Sold out" : `${stock} left`}
            </span>
          )}
        </div>
        {(spec || warning) && (
          <p
            className={`mt-0.5 text-xs ${
              warning ? "text-danger" : "text-text-secondary"
            }`}
          >
            {warning ?? spec}
          </p>
        )}
      </div>

      <span className="shrink-0 font-mono text-sm text-text-primary tabular-nums">
        {usd.format(price)}
      </span>
    </button>
  );
}

export function ConfiguratorSection({
  build,
  validation,
  inventory,
  onSelectTier,
  onUpdateBuild,
  onOpenCheckout,
}: ConfiguratorSectionProps) {
  const [copied, setCopied] = useState(false);

  const activeGpu = build.gpus[0] ?? GPU_CATALOG[1];
  const gpuCount = build.gpus.length;

  const psuExceeded = validation.issues.some((i) => i.code === "PSU_EXCEEDED");
  const recommendedPsu =
    PSU_CATALOG.find((p) => p.wattageW >= validation.totals.recommendedPsuW) ??
    PSU_CATALOG[PSU_CATALOG.length - 1];

  const handleChassisSelect = (chassis: ChassisComponent) => {
    const inferredTier: TierId =
      chassis.maxGpuSlots === 1
        ? "single"
        : chassis.maxGpuSlots === 2
          ? "dual"
          : "rack";
    const targetCount =
      inferredTier === "single"
        ? 1
        : inferredTier === "dual"
          ? 2
          : Math.max(2, Math.min(chassis.maxGpuSlots, gpuCount));
    onUpdateBuild({
      ...build,
      tier: inferredTier,
      chassis,
      gpus: Array.from({ length: targetCount }, () => activeGpu),
    });
  };

  const handleGpuModelSelect = (gpu: GpuComponent) => {
    onUpdateBuild({
      ...build,
      gpus: Array.from({ length: gpuCount }, () => gpu),
    });
  };

  const handleGpuCountChange = (nextCount: number) => {
    const clamped = Math.max(1, Math.min(4, nextCount));
    const nextTier: TierId =
      clamped === 1 ? "single" : clamped === 2 ? "dual" : "rack";
    onUpdateBuild({
      ...build,
      tier: nextTier,
      gpus: Array.from({ length: clamped }, () => activeGpu),
    });
  };

  const handleCpuSelect = (cpu: CpuComponent) => {
    onUpdateBuild({ ...build, cpu });
  };

  const handleRamSelect = (ram: RamComponent) => {
    onUpdateBuild({ ...build, ram });
  };

  const handlePsuSelect = (psu: PsuComponent) => {
    onUpdateBuild({ ...build, psu });
  };

  const handleCopyShareLink = async () => {
    const params = new URLSearchParams({
      tier: build.tier,
      chassis: build.chassis.id,
      gpu: activeGpu.id,
      gpus: String(gpuCount),
      cpu: build.cpu.id,
      ram: build.ram.id,
      psu: build.psu.id,
    });
    const url = `${window.location.origin}/?${params.toString()}#nodes`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.history.replaceState(null, "", `?${params.toString()}#nodes`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <section
      id="nodes"
      aria-label="Configure workstation"
      className="border-t border-border bg-bg py-28 sm:py-36"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-end justify-between gap-6 pb-14">
          <h2 className="text-4xl leading-[1.05] font-semibold tracking-[-0.03em] text-text-primary sm:text-5xl">
            Configure
          </h2>

          <div className="inline-flex items-center gap-1 rounded-full border border-border bg-surface p-1">
            {(["single", "dual", "rack"] as TierId[]).map((preset) => {
              const active = build.tier === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onSelectTier(preset)}
                  className={`h-9 rounded-full px-4 text-xs font-medium transition-colors ${
                    active
                      ? "bg-text-primary text-bg"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {TIER_LABELS[preset]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-14 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <div className="overflow-hidden rounded-2xl bg-[#000000]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  key={build.tier}
                  src={PREVIEW_IMAGE[build.tier]}
                  alt={`${TIER_LABELS[build.tier]} workstation`}
                  className="aspect-video w-full object-cover"
                />
              </div>

              <div className="mt-6 flex items-baseline justify-between border-t border-border pt-6 font-mono text-sm tabular-nums">
                <div>
                  <span className="text-text-primary">
                    {validation.totals.totalVramGb} GB
                  </span>
                  <span className="ml-1.5 text-xs text-text-secondary">VRAM</span>
                </div>
                <div>
                  <span className="text-text-primary">
                    {validation.totals.totalTdpW} W
                  </span>
                  <span className="ml-1.5 text-xs text-text-secondary">TDP</span>
                </div>
                <div>
                  <span
                    className={
                      validation.status === "invalid"
                        ? "text-danger"
                        : validation.status === "tight"
                          ? "text-accent"
                          : "text-text-primary"
                    }
                  >
                    {validation.totals.psuWattageW} W
                  </span>
                  <span className="ml-1.5 text-xs text-text-secondary">PSU</span>
                </div>
              </div>

              {validation.status !== "valid" && (
                <div
                  role="alert"
                  className={`mt-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                    validation.status === "invalid"
                      ? "border-danger/40 bg-danger/10 text-danger"
                      : "border-accent/40 bg-accent/10 text-accent"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{validation.issues[0]?.message}</span>
                  </div>
                  {(psuExceeded ||
                    validation.issues.some(
                      (i) => i.code === "PSU_HEADROOM_TIGHT",
                    )) &&
                    recommendedPsu.id !== build.psu.id && (
                      <button
                        type="button"
                        onClick={() => handlePsuSelect(recommendedPsu)}
                        className="shrink-0 rounded-full border border-current px-3 py-1 font-medium transition-opacity hover:opacity-80"
                      >
                        Match {recommendedPsu.wattageW} W
                      </button>
                    )}
                </div>
              )}

              <div className="mt-8 flex items-baseline justify-between border-t border-border pt-6">
                <span className="text-sm text-text-secondary">Total</span>
                <span className="font-mono text-3xl font-semibold tracking-[-0.02em] text-text-primary tabular-nums">
                  {usd.format(validation.totals.totalPrice)}
                </span>
              </div>

              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenCheckout}
                  className="inline-flex h-12 flex-1 items-center justify-center rounded-full bg-text-primary px-6 text-sm font-medium text-bg transition-opacity hover:opacity-85"
                >
                  Review Build
                </button>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  aria-label="Copy shareable build link"
                  title="Copy build link"
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-border-strong px-4 text-xs font-medium text-text-secondary transition-colors hover:border-text-primary hover:text-text-primary"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      Copy link
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-12 lg:col-span-7">
            <div>
              <h3 className="mb-4 text-lg font-medium tracking-[-0.02em] text-text-primary">
                Chassis
              </h3>
              <div className="space-y-2">
                {CHASSIS_CATALOG.map((item) => (
                  <OptionRow
                    key={item.id}
                    name={item.name}
                    spec={item.specTag}
                    price={item.price}
                    selected={build.chassis.id === item.id}
                    stock={inventory[item.id]}
                    onClick={() => handleChassisSelect(item)}
                  />
                ))}
              </div>
            </div>

            <div id="gpus" className="scroll-mt-24">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-medium tracking-[-0.02em] text-text-primary">
                  GPU
                </h3>
                <div className="inline-flex items-center gap-1 rounded-full border border-border bg-surface p-0.5">
                  <button
                    type="button"
                    aria-label="Decrease GPU count"
                    disabled={gpuCount <= 1}
                    onClick={() => handleGpuCountChange(gpuCount - 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-text-secondary transition-colors hover:text-text-primary disabled:opacity-35"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-7 text-center font-mono text-xs text-text-primary tabular-nums">
                    {gpuCount}×
                  </span>
                  <button
                    type="button"
                    aria-label="Increase GPU count"
                    disabled={gpuCount >= 4}
                    onClick={() => handleGpuCountChange(gpuCount + 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-text-secondary transition-colors hover:text-text-primary disabled:opacity-35"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                {GPU_CATALOG.map((item) => (
                  <OptionRow
                    key={item.id}
                    name={item.name}
                    spec={item.specTag}
                    price={item.price}
                    selected={activeGpu.id === item.id}
                    stock={inventory[item.id]}
                    warning={
                      item.lengthMm > build.chassis.maxGpuLengthMm
                        ? `Exceeds ${build.chassis.maxGpuLengthMm} mm bay`
                        : undefined
                    }
                    onClick={() => handleGpuModelSelect(item)}
                  />
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-4 text-lg font-medium tracking-[-0.02em] text-text-primary">
                Processor
              </h3>
              <div className="space-y-2">
                {CPU_CATALOG.map((item) => (
                  <OptionRow
                    key={item.id}
                    name={item.name}
                    spec={item.specTag}
                    price={item.price}
                    selected={build.cpu.id === item.id}
                    stock={inventory[item.id]}
                    onClick={() => handleCpuSelect(item)}
                  />
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-4 text-lg font-medium tracking-[-0.02em] text-text-primary">
                Memory
              </h3>
              <div className="space-y-2">
                {RAM_CATALOG.map((item) => (
                  <OptionRow
                    key={item.id}
                    name={item.name}
                    spec={item.specTag}
                    price={item.price}
                    selected={build.ram.id === item.id}
                    stock={inventory[item.id]}
                    onClick={() => handleRamSelect(item)}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="mb-4 flex items-baseline justify-between">
                <h3 className="text-lg font-medium tracking-[-0.02em] text-text-primary">
                  Power
                </h3>
                <span className="font-mono text-xs text-text-secondary tabular-nums">
                  {validation.totals.recommendedPsuW} W rec.
                </span>
              </div>
              <div className="space-y-2">
                {PSU_CATALOG.map((item) => {
                  const underSpec = item.wattageW < validation.totals.totalTdpW;
                  return (
                    <OptionRow
                      key={item.id}
                      name={item.name}
                      spec={item.specTag}
                      price={item.price}
                      selected={build.psu.id === item.id}
                      stock={inventory[item.id]}
                      warning={
                        underSpec
                          ? `Below ${validation.totals.totalTdpW} W draw`
                          : undefined
                      }
                      onClick={() => handlePsuSelect(item)}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
