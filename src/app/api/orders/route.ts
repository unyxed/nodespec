import { NextResponse } from "next/server";
import { z } from "zod";
import {
  findChassis,
  findCpu,
  findGpu,
  findPsu,
  findRam,
} from "@/lib/catalog";
import { validateBuild } from "@/lib/constraints";
import {
  createAtomicOrder,
  getInventory,
  InsufficientStockError,
  isSupabaseConfigured,
  listOrders,
} from "@/lib/store";
import type { BuildConfig, OrderItemRecord } from "@/lib/types";

const OrderSchema = z.object({
  customerName: z.string().trim().min(2, "Please enter your name.").max(120),
  customerEmail: z.string().trim().email("Please enter a valid email address."),
  notes: z.string().trim().max(500).optional(),
  quantity: z.number().int().min(1).max(5).default(1),
  tier: z.enum(["single", "dual", "rack"]),
  chassisId: z.string().min(1),
  cpuId: z.string().min(1),
  gpuId: z.string().min(1),
  gpuCount: z.number().int().min(1).max(8),
  ramId: z.string().min(1),
  psuId: z.string().min(1),
});

export async function GET() {
  const [orders, inventory] = await Promise.all([listOrders(), getInventory()]);
  return NextResponse.json({
    orders,
    inventory,
    backend: isSupabaseConfigured() ? "supabase" : "local-store",
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = OrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check your checkout details.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const chassis = findChassis(data.chassisId);
  const cpu = findCpu(data.cpuId);
  const gpu = findGpu(data.gpuId);
  const ram = findRam(data.ramId);
  const psu = findPsu(data.psuId);

  if (!chassis || !cpu || !gpu || !ram || !psu) {
    return NextResponse.json(
      { error: "Unknown component ID in order payload." },
      { status: 404 },
    );
  }

  const build: BuildConfig = {
    tier: data.tier,
    chassis,
    cpu,
    gpus: Array.from({ length: data.gpuCount }, () => gpu),
    ram,
    psu,
  };

  // Re-run the exact same shared constraint solver server-side before reserving stock.
  const validation = validateBuild(build);
  if (!validation.valid) {
    return NextResponse.json(
      {
        error:
          validation.issues.find((i) => i.severity === "error")?.message ??
          "Build failed compatibility checks.",
        validation,
      },
      { status: 400 },
    );
  }

  const items: OrderItemRecord[] = [
    {
      componentId: chassis.id,
      name: chassis.name,
      category: "chassis",
      quantity: data.quantity,
      unitPrice: chassis.price,
    },
    {
      componentId: cpu.id,
      name: cpu.name,
      category: "cpu",
      quantity: data.quantity,
      unitPrice: cpu.price,
    },
    {
      componentId: gpu.id,
      name: gpu.name,
      category: "gpu",
      quantity: data.gpuCount * data.quantity,
      unitPrice: gpu.price,
    },
    {
      componentId: ram.id,
      name: ram.name,
      category: "ram",
      quantity: data.quantity,
      unitPrice: ram.price,
    },
    {
      componentId: psu.id,
      name: psu.name,
      category: "psu",
      quantity: data.quantity,
      unitPrice: psu.price,
    },
  ];

  try {
    const result = await createAtomicOrder({
      customerName: data.customerName,
      customerEmail: data.customerEmail,
      notes: data.notes,
      tier: data.tier,
      buildQuantity: data.quantity,
      totalVramGb: validation.totals.totalVramGb,
      totalTdpW: validation.totals.totalTdpW,
      totalPrice: validation.totals.totalPrice * data.quantity,
      items,
    });

    return NextResponse.json(
      {
        order: result.order,
        inventory: result.inventory,
        backend: isSupabaseConfigured() ? "supabase" : "local-store",
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof InsufficientStockError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json(
      { error: "Unable to place order right now." },
      { status: 500 },
    );
  }
}
