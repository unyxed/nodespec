import { NextResponse } from "next/server";
import {
  CHASSIS_CATALOG,
  CPU_CATALOG,
  GPU_CATALOG,
  PSU_CATALOG,
  RAM_CATALOG,
} from "@/lib/catalog";
import { getInventory, isSupabaseConfigured } from "@/lib/store";

export async function GET() {
  const inventory = await getInventory();
  return NextResponse.json({
    chassis: CHASSIS_CATALOG,
    gpus: GPU_CATALOG,
    cpus: CPU_CATALOG,
    ram: RAM_CATALOG,
    psu: PSU_CATALOG,
    inventory,
    backend: isSupabaseConfigured() ? "supabase" : "local-store",
  });
}
