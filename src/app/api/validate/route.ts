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
import type { BuildConfig } from "@/lib/types";

const ValidateSchema = z.object({
  tier: z.enum(["single", "dual", "rack"]),
  chassisId: z.string().min(1),
  cpuId: z.string().min(1),
  gpuId: z.string().min(1),
  gpuCount: z.number().int().min(0).max(8),
  ramId: z.string().min(1),
  psuId: z.string().min(1),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = ValidateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid build payload.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { tier, chassisId, cpuId, gpuId, gpuCount, ramId, psuId } = parsed.data;
  const chassis = findChassis(chassisId);
  const cpu = findCpu(cpuId);
  const gpu = findGpu(gpuId);
  const ram = findRam(ramId);
  const psu = findPsu(psuId);

  if (!chassis || !cpu || !gpu || !ram || !psu) {
    return NextResponse.json(
      { error: "One or more component IDs were not found in the catalog." },
      { status: 404 },
    );
  }

  const build: BuildConfig = {
    tier,
    chassis,
    cpu,
    gpus: Array.from({ length: gpuCount }, () => gpu),
    ram,
    psu,
  };

  const validation = validateBuild(build);
  return NextResponse.json(validation);
}
