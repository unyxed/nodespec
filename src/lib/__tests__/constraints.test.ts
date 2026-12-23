import { describe, expect, it } from "vitest";
import {
  BUILD_PRESETS,
  CHASSIS_CATALOG,
  CPU_CATALOG,
  GPU_CATALOG,
  PSU_CATALOG,
  RAM_CATALOG,
} from "@/lib/catalog";
import {
  PSU_HEADROOM_FACTOR,
  SYSTEM_OVERHEAD_W,
  recommendedPsuW,
  validateBuild,
} from "@/lib/constraints";
import type { BuildConfig } from "@/lib/types";

describe("recommendedPsuW", () => {
  it("applies 25% headroom and rounds up to the next 50 W step", () => {
    expect(recommendedPsuW(620)).toBe(800); // 775 -> 800
    expect(recommendedPsuW(800)).toBe(1000); // exact multiple
    expect(recommendedPsuW(970)).toBe(1250); // 1212.5 -> 1250
    expect(PSU_HEADROOM_FACTOR).toBe(1.25);
  });
});

describe("validateBuild", () => {
  it("accepts all three catalog presets with valid status", () => {
    for (const tier of ["single", "dual", "rack"] as const) {
      const result = validateBuild(BUILD_PRESETS[tier]);
      expect(result.valid).toBe(true);
      expect(result.status).toBe("valid");
      expect(result.issues).toHaveLength(0);
    }
  });

  it("sums VRAM, TDP (including system overhead), and total price accurately", () => {
    const preset = BUILD_PRESETS.dual;
    const result = validateBuild(preset);
    const expectedVram = preset.gpus.reduce((sum, g) => sum + g.vramGb, 0);
    const expectedTdp =
      preset.cpu.tdpW +
      preset.ram.tdpW +
      preset.gpus.reduce((sum, g) => sum + g.tdpW, 0) +
      SYSTEM_OVERHEAD_W;
    const expectedPrice =
      preset.chassis.price +
      preset.cpu.price +
      preset.ram.price +
      preset.psu.price +
      preset.gpus.reduce((sum, g) => sum + g.price, 0);

    expect(result.totals.totalVramGb).toBe(expectedVram);
    expect(result.totals.totalTdpW).toBe(expectedTdp);
    expect(result.totals.totalPrice).toBe(expectedPrice);
    expect(result.totals.gpuCount).toBe(2);
  });

  it("flags NO_GPU when a build has zero accelerators", () => {
    const build: BuildConfig = {
      ...BUILD_PRESETS.single,
      gpus: [],
    };
    const result = validateBuild(build);
    expect(result.valid).toBe(false);
    expect(result.status).toBe("invalid");
    expect(result.issues.map((i) => i.code)).toContain("NO_GPU");
  });

  it("flags GPU_SLOTS_EXCEEDED when GPU count exceeds chassis slots", () => {
    const build: BuildConfig = {
      ...BUILD_PRESETS.dual,
      chassis: CHASSIS_CATALOG[0], // Nano: max 1 GPU
    };
    const result = validateBuild(build);
    expect(result.valid).toBe(false);
    expect(result.issues.map((i) => i.code)).toContain("GPU_SLOTS_EXCEEDED");
  });

  it("flags GPU_TOO_LONG when a GPU exceeds chassis clearance", () => {
    const oversizedGpu = { ...GPU_CATALOG[2], lengthMm: 360 };
    const build: BuildConfig = {
      ...BUILD_PRESETS.single,
      gpus: [oversizedGpu],
    };
    const result = validateBuild(build);
    expect(result.valid).toBe(false);
    expect(result.issues.map((i) => i.code)).toContain("GPU_TOO_LONG");
  });

  it("flags TIER_GPU_COUNT_MISMATCH when GPU count disagrees with tier", () => {
    const build: BuildConfig = {
      ...BUILD_PRESETS.rack,
      gpus: [GPU_CATALOG[1]], // rack needs >= 2 GPUs
    };
    const result = validateBuild(build);
    expect(result.valid).toBe(false);
    expect(result.issues.map((i) => i.code)).toContain("TIER_GPU_COUNT_MISMATCH");
  });

  it("flags PSU_EXCEEDED when fitted PSU wattage is below total TDP", () => {
    const build: BuildConfig = {
      tier: "dual",
      chassis: CHASSIS_CATALOG[1],
      cpu: CPU_CATALOG[1],
      gpus: [GPU_CATALOG[2], GPU_CATALOG[2]], // 2 x 450W
      ram: RAM_CATALOG[2],
      psu: PSU_CATALOG[0], // 850W < 1260W
    };
    const result = validateBuild(build);
    expect(result.valid).toBe(false);
    expect(result.status).toBe("invalid");
    expect(result.issues.map((i) => i.code)).toContain("PSU_EXCEEDED");
    expect(result.totals.recommendedPsuW).toBe(1600);
  });

  it("marks build as tight (but still valid) when PSU covers TDP without 25% headroom", () => {
    const build: BuildConfig = {
      tier: "single",
      chassis: CHASSIS_CATALOG[0],
      cpu: CPU_CATALOG[2], // 350W
      gpus: [GPU_CATALOG[1]], // 350W
      ram: RAM_CATALOG[1], // 15W -> total 800W, rec 1000W
      psu: PSU_CATALOG[0], // 850W >= 800W but < 1000W
    };
    const result = validateBuild(build);
    expect(result.valid).toBe(true);
    expect(result.status).toBe("tight");
    expect(result.issues.map((i) => i.code)).toContain("PSU_HEADROOM_TIGHT");
  });
});
