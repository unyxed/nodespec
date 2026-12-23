"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  X,
} from "lucide-react";
import { PSU_CATALOG } from "@/lib/catalog";
import {
  TIER_LABELS,
  type BuildConfig,
  type BuildValidation,
  type OrderRecord,
} from "@/lib/types";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

interface BuildDrawerProps {
  open: boolean;
  onClose: () => void;
  build: BuildConfig;
  validation: BuildValidation;
  inventory: Record<string, number>;
  onUpdateBuild: (next: BuildConfig) => void;
  onOrderPlaced: (order: OrderRecord, inventory: Record<string, number>) => void;
}

export function BuildDrawer({
  open,
  onClose,
  build,
  validation,
  inventory,
  onUpdateBuild,
  onOrderPlaced,
}: BuildDrawerProps) {
  const [quantity, setQuantity] = useState(1);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderRecord | null>(null);

  const gpu = build.gpus[0];
  const gpuCount = build.gpus.length;

  // Cap selectable order quantity to live stock across every component in this build.
  const maxOrderQty = useMemo(() => {
    const limits = [
      inventory[build.chassis.id] ?? 0,
      inventory[build.cpu.id] ?? 0,
      inventory[build.ram.id] ?? 0,
      inventory[build.psu.id] ?? 0,
      gpu ? Math.floor((inventory[gpu.id] ?? 0) / Math.max(1, gpuCount)) : 0,
    ];
    return Math.max(0, Math.min(5, ...limits));
  }, [inventory, build, gpu, gpuCount]);

  useEffect(() => {
    if (maxOrderQty > 0 && quantity > maxOrderQty) {
      setQuantity(maxOrderQty);
    }
  }, [maxOrderQty, quantity]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const recommendedPsu =
    PSU_CATALOG.find((p) => p.wattageW >= validation.totals.recommendedPsuW) ??
    PSU_CATALOG[PSU_CATALOG.length - 1];
  const hasPsuError = validation.issues.some((i) => i.code === "PSU_EXCEEDED");

  const grandTotal = validation.totals.totalPrice * quantity;
  const outOfStock = maxOrderQty <= 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!validation.valid) {
      setErrorMsg("Resolve compatibility issues before placing your order.");
      return;
    }
    if (outOfStock) {
      setErrorMsg("One or more selected components are out of stock.");
      return;
    }
    if (!gpu) {
      setErrorMsg("Select at least one GPU.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerEmail,
          notes,
          quantity,
          tier: build.tier,
          chassisId: build.chassis.id,
          cpuId: build.cpu.id,
          gpuId: gpu.id,
          gpuCount,
          ramId: build.ram.id,
          psuId: build.psu.id,
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        order?: OrderRecord;
        inventory?: Record<string, number>;
      };

      if (!res.ok || !payload.order || !payload.inventory) {
        setErrorMsg(payload.error ?? "Could not place order.");
        return;
      }

      setReceipt(payload.order);
      onOrderPlaced(payload.order, payload.inventory);
    } catch {
      setErrorMsg("Network error while submitting order.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDone = () => {
    setReceipt(null);
    setErrorMsg(null);
    setNotes("");
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Build checkout"
        >
          <motion.button
            type="button"
            aria-label="Close drawer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-surface/95 backdrop-blur-xl"
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-5">
              <h2 className="text-lg font-semibold tracking-[-0.02em] text-text-primary">
                {receipt ? "Order confirmed" : `${TIER_LABELS[build.tier]} Build`}
              </h2>
              <button
                type="button"
                aria-label="Close checkout"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6">
              {receipt ? (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
                    <div className="flex items-center gap-2 text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      <span className="text-xs font-medium">Stock reserved</span>
                    </div>
                    <p className="mt-3 font-mono text-2xl font-semibold text-text-primary tabular-nums">
                      {receipt.id}
                    </p>
                    <p className="mt-1 text-sm text-text-secondary">
                      {receipt.customerName} · {receipt.customerEmail}
                    </p>
                  </div>

                  <dl className="space-y-2.5 border-t border-border pt-4 font-mono text-xs tabular-nums">
                    <div className="flex justify-between">
                      <dt className="text-text-secondary">Configuration</dt>
                      <dd className="text-text-primary">
                        {receipt.buildQuantity}× {TIER_LABELS[receipt.tier]}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-text-secondary">VRAM / TDP</dt>
                      <dd className="text-text-primary">
                        {receipt.totalVramGb} GB · {receipt.totalTdpW} W
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-border pt-2.5 text-sm">
                      <dt className="text-text-secondary">Total</dt>
                      <dd className="font-semibold text-text-primary">
                        {usd.format(receipt.totalPrice)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-col gap-3">
                    <Link
                      href="/orders"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-text-primary px-5 text-sm font-medium text-bg transition-opacity hover:opacity-85"
                    >
                      View orders
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={handleDone}
                      className="inline-flex h-11 items-center justify-center rounded-full border border-border-strong px-5 text-sm font-medium text-text-primary transition-colors hover:border-text-primary"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form id="checkout-form" onSubmit={handleSubmit} className="space-y-6">
                  <ul className="divide-y divide-border border-y border-border">
                    {[
                      { name: build.chassis.name, qty: quantity, price: build.chassis.price },
                      { name: gpu?.name ?? "GPU", qty: gpuCount * quantity, price: gpu?.price ?? 0 },
                      { name: build.cpu.name, qty: quantity, price: build.cpu.price },
                      { name: build.ram.name, qty: quantity, price: build.ram.price },
                      { name: build.psu.name, qty: quantity, price: build.psu.price },
                    ].map((line) => (
                      <li
                        key={line.name}
                        className="flex items-center justify-between gap-3 py-3 text-sm"
                      >
                        <span className="text-text-primary">
                          <span className="mr-2 font-mono text-xs text-text-secondary tabular-nums">
                            {line.qty}×
                          </span>
                          {line.name}
                        </span>
                        <span className="font-mono text-xs text-text-secondary tabular-nums">
                          {usd.format(line.price * line.qty)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex items-center justify-between">
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm text-text-secondary">Quantity</span>
                      {maxOrderQty > 0 && maxOrderQty < 5 && (
                        <span className="font-mono text-[11px] text-accent">
                          {maxOrderQty} max
                        </span>
                      )}
                    </div>
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Decrease order quantity"
                        disabled={quantity <= 1 || outOfStock}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-text-secondary transition-colors hover:text-text-primary disabled:opacity-35"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono text-sm text-text-primary tabular-nums">
                        {outOfStock ? 0 : quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase order quantity"
                        disabled={quantity >= maxOrderQty}
                        onClick={() =>
                          setQuantity((q) => Math.min(maxOrderQty, q + 1))
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-text-secondary transition-colors hover:text-text-primary disabled:opacity-35"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {!validation.valid && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <p>
                          {validation.issues.find((i) => i.severity === "error")
                            ?.message ?? "Build cannot be ordered as configured."}
                        </p>
                      </div>
                      {hasPsuError && recommendedPsu.id !== build.psu.id && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBuild({ ...build, psu: recommendedPsu })
                          }
                          className="shrink-0 rounded-full border border-danger px-2.5 py-1 font-medium transition-opacity hover:opacity-80"
                        >
                          Fix PSU
                        </button>
                      )}
                    </div>
                  )}

                  {outOfStock && (
                    <p className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger">
                      Insufficient stock for the selected configuration.
                    </p>
                  )}

                  <div className="space-y-4 border-t border-border pt-5">
                    <div>
                      <label
                        htmlFor="checkout-name"
                        className="mb-1.5 block text-xs text-text-secondary"
                      >
                        Full name
                      </label>
                      <input
                        id="checkout-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="h-11 w-full rounded-lg border border-border bg-bg px-3.5 text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="checkout-email"
                        className="mb-1.5 block text-xs text-text-secondary"
                      >
                        Work email
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        required
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="alex@lab.ai"
                        className="h-11 w-full rounded-lg border border-border bg-bg px-3.5 text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="checkout-notes"
                        className="mb-1.5 block text-xs text-text-secondary"
                      >
                        Notes (optional)
                      </label>
                      <textarea
                        id="checkout-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ubuntu 24.04 LTS"
                        className="w-full rounded-lg border border-border bg-bg px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-secondary/50 focus:border-accent focus:outline-none"
                      />
                    </div>
                  </div>

                  {errorMsg && (
                    <p
                      role="alert"
                      className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
                    >
                      {errorMsg}
                    </p>
                  )}
                </form>
              )}
            </div>

            {!receipt && (
              <div className="border-t border-border bg-surface px-6 py-5">
                <div className="mb-4 flex items-baseline justify-between">
                  <span className="text-sm text-text-secondary">Total</span>
                  <span className="font-mono text-2xl font-semibold text-text-primary tabular-nums">
                    {usd.format(grandTotal)}
                  </span>
                </div>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting || !validation.valid || outOfStock}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-text-primary px-6 text-sm font-medium text-bg transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Placing order...
                    </>
                  ) : (
                    `Place order · ${usd.format(grandTotal)}`
                  )}
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
