import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as getCatalog } from "@/app/api/catalog/route";
import { GET as getOrders, POST as postOrder } from "@/app/api/orders/route";
import { POST as postValidate } from "@/app/api/validate/route";

const STORE_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(STORE_DIR, "nodespec-store.json");

let originalStore: string | null = null;

function jsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("API routes", () => {
  beforeAll(() => {
    if (existsSync(STORE_PATH)) {
      originalStore = readFileSync(STORE_PATH, "utf8");
    }
    rmSync(STORE_PATH, { force: true });
  });

  afterAll(() => {
    if (originalStore !== null) {
      mkdirSync(STORE_DIR, { recursive: true });
      writeFileSync(STORE_PATH, originalStore, "utf8");
    } else {
      rmSync(STORE_PATH, { force: true });
    }
  });

  it("GET /api/catalog returns all categories and live inventory", async () => {
    const res = await getCatalog();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.chassis).toHaveLength(3);
    expect(data.gpus).toHaveLength(3);
    expect(data.cpus).toHaveLength(3);
    expect(data.ram).toHaveLength(4);
    expect(data.psu).toHaveLength(4);
    expect(data.inventory["chassis-nano"]).toBe(18);
  });

  it("POST /api/validate accepts valid builds and flags invalid PSU", async () => {
    const validRes = await postValidate(
      jsonRequest("http://localhost/api/validate", {
        tier: "single",
        chassisId: "chassis-nano",
        cpuId: "cpu-16c",
        gpuId: "gpu-accel-48",
        gpuCount: 1,
        ramId: "ram-128gb",
        psuId: "psu-850w",
      }),
    );
    expect(validRes.status).toBe(200);
    const validData = await validRes.json();
    expect(validData.valid).toBe(true);
    expect(validData.totals.totalPrice).toBe(4105);

    const badRes = await postValidate(
      jsonRequest("http://localhost/api/validate", {
        tier: "dual",
        chassisId: "chassis-compact-dual",
        cpuId: "cpu-32c",
        gpuId: "gpu-accel-96",
        gpuCount: 2,
        ramId: "ram-256gb",
        psuId: "psu-850w",
      }),
    );
    expect(badRes.status).toBe(200);
    const badData = await badRes.json();
    expect(badData.valid).toBe(false);
    expect(badData.issues[0].code).toBe("PSU_EXCEEDED");
  });

  it("POST /api/validate rejects malformed JSON with 400", async () => {
    const res = await postValidate(
      new Request("http://localhost/api/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad-json",
      }),
    );
    expect(res.status).toBe(400);
  });

  it("POST /api/orders rejects invalid PSU builds with 400", async () => {
    const res = await postOrder(
      jsonRequest("http://localhost/api/orders", {
        customerName: "Test Buyer",
        customerEmail: "buyer@nodespec.dev",
        quantity: 1,
        tier: "dual",
        chassisId: "chassis-compact-dual",
        cpuId: "cpu-32c",
        gpuId: "gpu-accel-96",
        gpuCount: 2,
        ramId: "ram-256gb",
        psuId: "psu-850w",
      }),
    );
    expect(res.status).toBe(400);
  });

  it("POST /api/orders reserves stock atomically and persists to GET /api/orders", async () => {
    const createRes = await postOrder(
      jsonRequest("http://localhost/api/orders", {
        customerName: "Grace Hopper",
        customerEmail: "grace@nodespec.dev",
        notes: "Ubuntu 24.04",
        quantity: 2,
        tier: "dual",
        chassisId: "chassis-compact-dual",
        cpuId: "cpu-16c",
        gpuId: "gpu-accel-48",
        gpuCount: 2,
        ramId: "ram-128gb",
        psuId: "psu-1300w",
      }),
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.order.id).toMatch(/^NS-[A-F0-9]{8}$/);
    expect(created.order.totalPrice).toBe(6794 * 2);
    expect(created.inventory["chassis-compact-dual"]).toBe(12); // 14 - 2
    expect(created.inventory["gpu-accel-48"]).toBe(20); // 24 - (2*2)

    const listRes = await getOrders();
    expect(listRes.status).toBe(200);
    const listed = await listRes.json();
    expect(listed.orders).toHaveLength(1);
    expect(listed.orders[0].customerName).toBe("Grace Hopper");
  });

  it("POST /api/orders returns 409 when stock is insufficient", async () => {
    // Remaining gpu-accel-96 starts at 10; 4x GPU * 3 builds = 12 requested -> 409.
    const res = await postOrder(
      jsonRequest("http://localhost/api/orders", {
        customerName: "Bulk Order",
        customerEmail: "bulk@nodespec.dev",
        quantity: 3,
        tier: "rack",
        chassisId: "chassis-rack-4u",
        cpuId: "cpu-16c",
        gpuId: "gpu-accel-96",
        gpuCount: 4,
        ramId: "ram-128gb",
        psuId: "psu-2400w",
      }),
    );
    expect(res.status).toBe(409);
  });
});
