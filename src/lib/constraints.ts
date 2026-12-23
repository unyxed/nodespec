import type {
  BuildConfig,
  BuildValidation,
  ConstraintIssue,
  TierId,
} from "./types";

/** Recommended PSU = total TDP × 1.25, rounded up to the next 50W step. */
export const PSU_HEADROOM_FACTOR = 1.25;
export const PSU_STEP_W = 50;
/** Fixed allowance for motherboard, fans, drives and conversion losses. */
export const SYSTEM_OVERHEAD_W = 85;

/** GPU count each tier implies. Rack is a 4U chassis holding 2+ accelerators. */
const TIER_GPU_COUNT: Record<TierId, { min: number; max: number }> = {
  single: { min: 1, max: 1 },
  dual: { min: 2, max: 2 },
  rack: { min: 2, max: Number.POSITIVE_INFINITY },
};

export function recommendedPsuW(totalTdpW: number): number {
  return (
    Math.ceil((totalTdpW * PSU_HEADROOM_FACTOR) / PSU_STEP_W) * PSU_STEP_W
  );
}

/**
 * Pure compatibility check for a build.
 *
 * This is the single source of truth for VRAM/TDP/slot rules: the browser
 * calls it on every tier change, and `POST /api/orders` (Phase 4) must call
 * the exact same function server-side before placing an order.
 */
export function validateBuild(build: BuildConfig): BuildValidation {
  const issues: ConstraintIssue[] = [];

  const gpuCount = build.gpus.length;
  const totalVramGb = build.gpus.reduce((sum, gpu) => sum + gpu.vramGb, 0);
  const totalTdpW =
    build.cpu.tdpW +
    build.ram.tdpW +
    build.gpus.reduce((sum, gpu) => sum + gpu.tdpW, 0) +
    SYSTEM_OVERHEAD_W;
  const totalPrice =
    build.chassis.price +
    build.cpu.price +
    build.ram.price +
    build.psu.price +
    build.gpus.reduce((sum, gpu) => sum + gpu.price, 0);
  const recommended = recommendedPsuW(totalTdpW);

  if (gpuCount === 0) {
    issues.push({
      code: "NO_GPU",
      severity: "error",
      message: "A build needs at least one GPU.",
    });
  }

  if (gpuCount > build.chassis.maxGpuSlots) {
    issues.push({
      code: "GPU_SLOTS_EXCEEDED",
      severity: "error",
      message: `${build.chassis.name} fits ${build.chassis.maxGpuSlots} GPU${
        build.chassis.maxGpuSlots === 1 ? "" : "s"
      } — this build has ${gpuCount}.`,
    });
  }

  for (const gpu of build.gpus) {
    if (gpu.lengthMm > build.chassis.maxGpuLengthMm) {
      issues.push({
        code: "GPU_TOO_LONG",
        severity: "error",
        message: `${gpu.name} is ${gpu.lengthMm} mm; ${build.chassis.name} clears ${build.chassis.maxGpuLengthMm} mm.`,
      });
      break;
    }
  }

  const expected = TIER_GPU_COUNT[build.tier];
  if (gpuCount < expected.min || gpuCount > expected.max) {
    issues.push({
      code: "TIER_GPU_COUNT_MISMATCH",
      severity: "error",
      message:
        expected.min === expected.max
          ? `The ${build.tier} tier is defined by exactly ${expected.min} GPU${
              expected.min === 1 ? "" : "s"
            }.`
          : `The rack tier needs at least ${expected.min} GPUs.`,
    });
  }

  if (build.psu.wattageW < totalTdpW) {
    issues.push({
      code: "PSU_EXCEEDED",
      severity: "error",
      message: `PSU exceeded: ${build.psu.wattageW} W fitted, ${totalTdpW} W drawn.`,
    });
  } else if (build.psu.wattageW < recommended) {
    issues.push({
      code: "PSU_HEADROOM_TIGHT",
      severity: "warning",
      message: `Tight headroom: ${recommended} W recommended (total TDP + 25%), ${build.psu.wattageW} W fitted.`,
    });
  }

  const status = issues.some((issue) => issue.severity === "error")
    ? "invalid"
    : issues.length > 0
      ? "tight"
      : "valid";

  return {
    status,
    valid: status !== "invalid",
    totals: {
      gpuCount,
      totalVramGb,
      totalTdpW,
      totalPrice,
      psuWattageW: build.psu.wattageW,
      recommendedPsuW: recommended,
    },
    issues,
  };
}
