import type {
  BuildConfig,
  ChassisComponent,
  CpuComponent,
  GpuComponent,
  PsuComponent,
  RamComponent,
  TierId,
} from "./types";

/**
 * Full NODESPEC hardware catalog.
 * Matches supabase/schema.sql seed rows so the local fallback store and
 * Supabase backend share identical component IDs, prices, and stock defaults.
 */

export const CHASSIS_CATALOG: ChassisComponent[] = [
  {
    id: "chassis-nano",
    name: "Nano Chassis",
    price: 349,
    stock: 18,
    formFactor: "Mini-ITX",
    maxGpuSlots: 1,
    maxGpuLengthMm: 320,
    subtitle: "CNC anodized aluminum SFF enclosure, single accelerator.",
    specTag: "1-GPU · 320 mm",
  },
  {
    id: "chassis-compact-dual",
    name: "Compact Dual-GPU Chassis",
    price: 499,
    stock: 14,
    formFactor: "Micro-ATX",
    maxGpuSlots: 2,
    maxGpuLengthMm: 330,
    subtitle: "Bifurcated dual-slot thermal bay with 240mm AIO mount.",
    specTag: "2-GPU · 330 mm",
  },
  {
    id: "chassis-rack-4u",
    name: "4U Rackmount Chassis",
    price: 1299,
    stock: 8,
    formFactor: "4U Rack",
    maxGpuSlots: 4,
    maxGpuLengthMm: 330,
    subtitle: "Machined rack ears, stainless pulls, hot-swap slide rails.",
    specTag: "4-GPU · 4U",
  },
];

export const GPU_CATALOG: GpuComponent[] = [
  {
    id: "gpu-accel-24",
    name: "AI Accelerator 24 GB",
    price: 1599,
    stock: 28,
    vramGb: 24,
    tdpW: 320,
    slotWidth: 2,
    lengthMm: 298,
    subtitle: "Dual-axial gunmetal blower optimized for inference pods.",
    specTag: "24 GB · 320 W",
  },
  {
    id: "gpu-accel-48",
    name: "AI Accelerator 48 GB",
    price: 2499,
    stock: 24,
    vramGb: 48,
    tdpW: 350,
    slotWidth: 2,
    lengthMm: 304,
    subtitle: "Founders-class ECC compute card for fine-tuning & 3D.",
    specTag: "48 GB · 350 W",
  },
  {
    id: "gpu-accel-96",
    name: "AI Accelerator 96 GB",
    price: 5499,
    stock: 10,
    vramGb: 96,
    tdpW: 450,
    slotWidth: 2,
    lengthMm: 318,
    subtitle: "Flagship high-bandwidth accelerator for frontier local LLMs.",
    specTag: "96 GB · 450 W",
  },
];

export const CPU_CATALOG: CpuComponent[] = [
  {
    id: "cpu-16c",
    name: "16-Core Workstation CPU",
    price: 649,
    stock: 22,
    tdpW: 170,
    subtitle: "32 threads · 48 PCIe Gen5 lanes for single & dual nodes.",
    specTag: "16C · 170 W",
  },
  {
    id: "cpu-32c",
    name: "32-Core Compute CPU",
    price: 1499,
    stock: 14,
    tdpW: 250,
    subtitle: "64 threads · 88 PCIe Gen5 lanes for heavy data loading.",
    specTag: "32C · 250 W",
  },
  {
    id: "cpu-64c",
    name: "64-Core HPC CPU",
    price: 3299,
    stock: 7,
    tdpW: 350,
    subtitle: "128 threads · 128 PCIe Gen5 lanes for 4× GPU rack nodes.",
    specTag: "64C · 350 W",
  },
];

export const RAM_CATALOG: RamComponent[] = [
  {
    id: "ram-64gb",
    name: "64 GB DDR5 ECC Kit",
    price: 249,
    stock: 30,
    capacityGb: 64,
    tdpW: 10,
    subtitle: "2×32 GB DDR5-5600 registered ECC.",
    specTag: "64 GB · 10 W",
  },
  {
    id: "ram-128gb",
    name: "128 GB DDR5 Kit",
    price: 429,
    stock: 26,
    capacityGb: 128,
    tdpW: 15,
    subtitle: "4×32 GB DDR5-5600 registered ECC.",
    specTag: "128 GB · 15 W",
  },
  {
    id: "ram-256gb",
    name: "256 GB DDR5 ECC Kit",
    price: 849,
    stock: 16,
    capacityGb: 256,
    tdpW: 25,
    subtitle: "4×64 GB DDR5-5600 low-latency ECC.",
    specTag: "256 GB · 25 W",
  },
  {
    id: "ram-512gb",
    name: "512 GB DDR5 ECC Kit",
    price: 1699,
    stock: 9,
    capacityGb: 512,
    tdpW: 40,
    subtitle: "8×64 GB DDR5-5200 octa-channel ECC.",
    specTag: "512 GB · 40 W",
  },
];

export const PSU_CATALOG: PsuComponent[] = [
  {
    id: "psu-850w",
    name: "850 W SFX PSU",
    price: 179,
    stock: 24,
    wattageW: 850,
    subtitle: "80+ Platinum modular SFX rail with braided loom.",
    specTag: "850 W · SFX",
  },
  {
    id: "psu-1300w",
    name: "1300 W PSU",
    price: 219,
    stock: 20,
    wattageW: 1300,
    subtitle: "80+ Titanium ATX 3.1 with dual 12V-2×6 leads.",
    specTag: "1300 W · Ti",
  },
  {
    id: "psu-1600w",
    name: "1600 W Digital PSU",
    price: 349,
    stock: 12,
    wattageW: 1600,
    subtitle: "Zero-RPM fan curve with telemetry readout.",
    specTag: "1600 W · Ti",
  },
  {
    id: "psu-2400w",
    name: "2400 W Redundant PSU",
    price: 499,
    stock: 9,
    wattageW: 2400,
    subtitle: "Dual CRPS hot-swap server supply for 4U nodes.",
    specTag: "2400 W · CRPS",
  },
];

export type CatalogCategory = "chassis" | "cpu" | "gpu" | "ram" | "psu";

export interface CatalogComponentEntry {
  id: string;
  name: string;
  category: CatalogCategory;
  price: number;
  stock: number;
  specTag?: string;
}

export const ALL_COMPONENTS_LIST: CatalogComponentEntry[] = [
  ...CHASSIS_CATALOG.map((c) => ({
    id: c.id,
    name: c.name,
    category: "chassis" as const,
    price: c.price,
    stock: c.stock ?? 0,
    specTag: c.specTag,
  })),
  ...CPU_CATALOG.map((c) => ({
    id: c.id,
    name: c.name,
    category: "cpu" as const,
    price: c.price,
    stock: c.stock ?? 0,
    specTag: c.specTag,
  })),
  ...GPU_CATALOG.map((c) => ({
    id: c.id,
    name: c.name,
    category: "gpu" as const,
    price: c.price,
    stock: c.stock ?? 0,
    specTag: c.specTag,
  })),
  ...RAM_CATALOG.map((c) => ({
    id: c.id,
    name: c.name,
    category: "ram" as const,
    price: c.price,
    stock: c.stock ?? 0,
    specTag: c.specTag,
  })),
  ...PSU_CATALOG.map((c) => ({
    id: c.id,
    name: c.name,
    category: "psu" as const,
    price: c.price,
    stock: c.stock ?? 0,
    specTag: c.specTag,
  })),
];

export const ALL_COMPONENTS: Record<string, CatalogComponentEntry> =
  Object.fromEntries(ALL_COMPONENTS_LIST.map((item) => [item.id, item]));

export function getDefaultInventory(): Record<string, number> {
  return Object.fromEntries(
    ALL_COMPONENTS_LIST.map((item) => [item.id, item.stock]),
  );
}

export function findChassis(id: string): ChassisComponent | undefined {
  return CHASSIS_CATALOG.find((c) => c.id === id);
}

export function findGpu(id: string): GpuComponent | undefined {
  return GPU_CATALOG.find((c) => c.id === id);
}

export function findCpu(id: string): CpuComponent | undefined {
  return CPU_CATALOG.find((c) => c.id === id);
}

export function findRam(id: string): RamComponent | undefined {
  return RAM_CATALOG.find((c) => c.id === id);
}

export function findPsu(id: string): PsuComponent | undefined {
  return PSU_CATALOG.find((c) => c.id === id);
}

export const BUILD_PRESETS: Record<TierId, BuildConfig> = {
  single: {
    tier: "single",
    chassis: CHASSIS_CATALOG[0], // Nano Chassis
    cpu: CPU_CATALOG[0], // 16-Core
    gpus: [GPU_CATALOG[1]], // 1× 48 GB
    ram: RAM_CATALOG[1], // 128 GB
    psu: PSU_CATALOG[0], // 850 W
  },
  dual: {
    tier: "dual",
    chassis: CHASSIS_CATALOG[1], // Compact Dual-GPU
    cpu: CPU_CATALOG[0], // 16-Core
    gpus: [GPU_CATALOG[1], GPU_CATALOG[1]], // 2× 48 GB
    ram: RAM_CATALOG[1], // 128 GB
    psu: PSU_CATALOG[1], // 1300 W
  },
  rack: {
    tier: "rack",
    chassis: CHASSIS_CATALOG[2], // 4U Rackmount
    cpu: CPU_CATALOG[0], // 16-Core
    gpus: [GPU_CATALOG[1], GPU_CATALOG[1], GPU_CATALOG[1], GPU_CATALOG[1]], // 4× 48 GB
    ram: RAM_CATALOG[1], // 128 GB
    psu: PSU_CATALOG[3], // 2400 W
  },
};

/** Item count shown in the navbar `Build (N)` pill. */
export function buildComponentCount(build: BuildConfig): number {
  return 4 + build.gpus.length; // chassis + cpu + ram + psu + GPUs
}
