import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { getDefaultInventory } from "./catalog";
import type { OrderItemRecord, OrderRecord, TierId } from "./types";

interface LocalStoreData {
  inventory: Record<string, number>;
  orders: OrderRecord[];
}

const STORE_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(STORE_DIR, "nodespec-store.json");

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Simple process-local mutex to serialize local JSON fallback writes atomically.
let writeQueue: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

async function readLocalStore(): Promise<LocalStoreData> {
  const defaults = getDefaultInventory();
  try {
    const raw = await readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    return {
      inventory: { ...defaults, ...(parsed.inventory ?? {}) },
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    return { inventory: defaults, orders: [] };
  }
}

async function writeLocalStore(data: LocalStoreData): Promise<void> {
  await mkdir(STORE_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.${randomBytes(4).toString("hex")}.tmp`;
  await writeFile(tmpPath, JSON.stringify(data, null, 2) + "\n", "utf8");
  await rename(tmpPath, STORE_PATH);
}

export class InsufficientStockError extends Error {
  readonly code = "INSUFFICIENT_STOCK";
  constructor(message: string) {
    super(message);
    this.name = "InsufficientStockError";
  }
}

export async function getInventory(): Promise<Record<string, number>> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("components")
      .select("id, stock");
    if (!error && data) {
      const defaults = getDefaultInventory();
      for (const row of data) {
        defaults[row.id as string] = Number(row.stock);
      }
      return defaults;
    }
  }
  const store = await readLocalStore();
  return store.inventory;
}

export async function listOrders(): Promise<OrderRecord[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("orders")
      .select(
        "id, created_at, customer_name, customer_email, notes, tier, build_quantity, total_vram_gb, total_tdp_w, total_price, status, order_items(component_id, component_name, category, quantity, unit_price)",
      )
      .order("created_at", { ascending: false });

    if (!error && data) {
      return data.map((row) => ({
        id: row.id as string,
        createdAt: row.created_at as string,
        customerName: row.customer_name as string,
        customerEmail: row.customer_email as string,
        notes: (row.notes as string | null) ?? undefined,
        tier: row.tier as TierId,
        buildQuantity: Number(row.build_quantity ?? 1),
        totalVramGb: Number(row.total_vram_gb),
        totalTdpW: Number(row.total_tdp_w),
        totalPrice: Number(row.total_price),
        status: (row.status as "confirmed" | "building") ?? "confirmed",
        items: Array.isArray(row.order_items)
          ? row.order_items.map((item) => ({
              componentId: item.component_id as string,
              name: item.component_name as string,
              category: item.category as OrderItemRecord["category"],
              quantity: Number(item.quantity),
              unitPrice: Number(item.unit_price),
            }))
          : [],
      }));
    }
  }
  const store = await readLocalStore();
  return store.orders;
}

export interface CreateOrderInput {
  customerName: string;
  customerEmail: string;
  notes?: string;
  tier: TierId;
  buildQuantity: number;
  totalVramGb: number;
  totalTdpW: number;
  totalPrice: number;
  items: OrderItemRecord[];
}

export async function createAtomicOrder(
  input: CreateOrderInput,
): Promise<{ order: OrderRecord; inventory: Record<string, number> }> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.rpc("place_order_atomic", {
      p_customer_name: input.customerName,
      p_customer_email: input.customerEmail,
      p_notes: input.notes ?? "",
      p_tier: input.tier,
      p_total_price: input.totalPrice,
      p_total_vram_gb: input.totalVramGb,
      p_total_tdp_w: input.totalTdpW,
      p_items: input.items,
    });

    if (error) {
      if (error.message.includes("INSUFFICIENT_STOCK")) {
        throw new InsufficientStockError(error.message);
      }
      throw new Error(error.message);
    }

    const orderId = (data as { order_id: string }).order_id;
    const inventory = await getInventory();
    return {
      order: {
        id: orderId,
        createdAt: new Date().toISOString(),
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        notes: input.notes,
        tier: input.tier,
        buildQuantity: input.buildQuantity,
        totalVramGb: input.totalVramGb,
        totalTdpW: input.totalTdpW,
        totalPrice: input.totalPrice,
        status: "confirmed",
        items: input.items,
      },
      inventory,
    };
  }

  return withLock(async () => {
    const store = await readLocalStore();

    // Atomic check before any decrement.
    for (const item of input.items) {
      const available = store.inventory[item.componentId] ?? 0;
      if (available < item.quantity) {
        throw new InsufficientStockError(
          `${item.name} has ${available} unit${available === 1 ? "" : "s"} left (requested ${item.quantity}).`,
        );
      }
    }

    for (const item of input.items) {
      store.inventory[item.componentId] =
        (store.inventory[item.componentId] ?? 0) - item.quantity;
    }

    const order: OrderRecord = {
      id: `NS-${randomBytes(4).toString("hex").toUpperCase()}`,
      createdAt: new Date().toISOString(),
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      notes: input.notes,
      tier: input.tier,
      buildQuantity: input.buildQuantity,
      totalVramGb: input.totalVramGb,
      totalTdpW: input.totalTdpW,
      totalPrice: input.totalPrice,
      status: "confirmed",
      items: input.items,
    };

    store.orders.unshift(order);
    await writeLocalStore(store);
    return { order, inventory: store.inventory };
  });
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
