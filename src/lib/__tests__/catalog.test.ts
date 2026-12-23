import { describe, expect, it } from "vitest";
import {
  ALL_COMPONENTS,
  ALL_COMPONENTS_LIST,
  BUILD_PRESETS,
  buildComponentCount,
  findChassis,
  findCpu,
  findGpu,
  findPsu,
  findRam,
  getDefaultInventory,
} from "@/lib/catalog";

describe("catalog integrity", () => {
  it("contains unique component IDs across all 17 SKUs", () => {
    const ids = ALL_COMPONENTS_LIST.map((item) => item.id);
    expect(ids.length).toBe(17);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("indexes every component in ALL_COMPONENTS and getDefaultInventory", () => {
    const inventory = getDefaultInventory();
    for (const item of ALL_COMPONENTS_LIST) {
      expect(ALL_COMPONENTS[item.id]?.price).toBe(item.price);
      expect(inventory[item.id]).toBeGreaterThan(0);
    }
  });

  it("resolves known components and returns undefined for unknown IDs", () => {
    expect(findChassis("chassis-nano")?.formFactor).toBe("Mini-ITX");
    expect(findGpu("gpu-accel-96")?.vramGb).toBe(96);
    expect(findCpu("cpu-32c")?.tdpW).toBe(250);
    expect(findRam("ram-256gb")?.capacityGb).toBe(256);
    expect(findPsu("psu-1600w")?.wattageW).toBe(1600);
    expect(findChassis("does-not-exist")).toBeUndefined();
    expect(findGpu("missing-gpu")).toBeUndefined();
  });

  it("counts components accurately for navbar badge", () => {
    expect(buildComponentCount(BUILD_PRESETS.single)).toBe(5);
    expect(buildComponentCount(BUILD_PRESETS.dual)).toBe(6);
    expect(buildComponentCount(BUILD_PRESETS.rack)).toBe(8);
  });
});
