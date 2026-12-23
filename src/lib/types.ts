export type TierId = "single" | "dual" | "rack";

export const TIER_LABELS: Record<TierId, string> = {
  single: "1× GPU",
  dual: "2× GPU",
  rack: "Rack",
};

interface BaseComponent {
  id: string;
  name: string;
  /** Unit price in USD. */
  price: number;
  /** Optional catalog metadata used by the shop configurator & DB seed. */
  stock?: number;
  subtitle?: string;
  specTag?: string;
}

export interface GpuComponent extends BaseComponent {
  vramGb: number;
  tdpW: number;
  /** PCIe slots occupied. */
  slotWidth: number;
  lengthMm: number;
}

export interface CpuComponent extends BaseComponent {
  tdpW: number;
}

export interface RamComponent extends BaseComponent {
  capacityGb: number;
  tdpW: number;
}

export interface PsuComponent extends BaseComponent {
  wattageW: number;
}

export interface ChassisComponent extends BaseComponent {
  formFactor: string;
  maxGpuSlots: number;
  maxGpuLengthMm: number;
}

/** A complete, purchasable configuration. Pure data — no React, no I/O. */
export interface BuildConfig {
  tier: TierId;
  chassis: ChassisComponent;
  cpu: CpuComponent;
  gpus: readonly GpuComponent[];
  ram: RamComponent;
  psu: PsuComponent;
}

export type ConstraintStatus = "valid" | "tight" | "invalid";

export type ConstraintIssueCode =
  | "NO_GPU"
  | "GPU_SLOTS_EXCEEDED"
  | "GPU_TOO_LONG"
  | "TIER_GPU_COUNT_MISMATCH"
  | "PSU_EXCEEDED"
  | "PSU_HEADROOM_TIGHT";

export interface ConstraintIssue {
  code: ConstraintIssueCode;
  severity: "error" | "warning";
  message: string;
}

export interface BuildTotals {
  gpuCount: number;
  totalVramGb: number;
  totalTdpW: number;
  totalPrice: number;
  psuWattageW: number;
  /** PSU wattage recommended after the 25% headroom rule, in 50W steps. */
  recommendedPsuW: number;
}

export interface BuildValidation {
  status: ConstraintStatus;
  /** True unless status is "invalid". Tight builds still pass. */
  valid: boolean;
  totals: BuildTotals;
  issues: readonly ConstraintIssue[];
}

export interface OrderItemRecord {
  componentId: string;
  name: string;
  category: "chassis" | "cpu" | "gpu" | "ram" | "psu";
  quantity: number;
  unitPrice: number;
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  notes?: string;
  tier: TierId;
  buildQuantity: number;
  totalVramGb: number;
  totalTdpW: number;
  totalPrice: number;
  status: "confirmed" | "building";
  items: OrderItemRecord[];
}
