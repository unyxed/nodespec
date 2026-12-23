import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";
import { ALL_COMPONENTS_LIST } from "@/lib/catalog";
import { getInventory, isSupabaseConfigured, listOrders } from "@/lib/store";
import { TIER_LABELS } from "@/lib/types";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

async function OrdersContent() {
  await connection();
  const [orders, inventory] = await Promise.all([listOrders(), getInventory()]);
  const backendLabel = isSupabaseConfigured() ? "Supabase" : "Local store";

  return (
    <div className="space-y-16">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-border pb-8">
        <div>
          <h1 className="text-4xl font-semibold tracking-[-0.03em] text-text-primary sm:text-5xl">
            Orders
          </h1>
          <p className="mt-2 text-sm text-text-secondary">{backendLabel}</p>
        </div>
        <div className="flex items-center gap-6 font-mono text-sm tabular-nums">
          <span>
            <span className="text-text-primary">{orders.length}</span>
            <span className="ml-1.5 text-text-secondary">orders</span>
          </span>
          <span>
            <span className="text-text-primary">{ALL_COMPONENTS_LIST.length}</span>
            <span className="ml-1.5 text-text-secondary">SKUs</span>
          </span>
        </div>
      </div>

      <section aria-label="Recent orders">
        {orders.length === 0 ? (
          <div className="flex flex-col items-start gap-4 border-b border-border pb-14">
            <p className="text-sm text-text-secondary">No orders yet.</p>
            <Link
              href="/#nodes"
              className="inline-flex h-10 items-center rounded-full bg-text-primary px-5 text-xs font-medium text-bg transition-opacity hover:opacity-85"
            >
              Configure a node
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-border border-b border-border">
            {orders.map((order) => (
              <article key={order.id} className="py-6">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div className="flex items-baseline gap-4">
                    <span className="font-mono text-sm font-medium text-text-primary tabular-nums">
                      {order.id}
                    </span>
                    <span className="text-sm text-text-secondary">
                      {order.customerName} · {order.customerEmail}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-4 font-mono tabular-nums">
                    <span className="text-xs text-text-secondary">
                      {order.buildQuantity}× {TIER_LABELS[order.tier]}
                    </span>
                    <span className="text-base font-medium text-text-primary">
                      {usd.format(order.totalPrice)}
                    </span>
                  </div>
                </div>
                <p className="mt-2 font-mono text-xs text-text-secondary">
                  {order.items.map((item) => `${item.quantity}× ${item.name}`).join(" · ")}
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-text-secondary/75 tabular-nums">
                  {new Date(order.createdAt).toLocaleString("en-US")}
                  {order.notes ? ` · ${order.notes}` : ""}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Component inventory">
        <h2 className="text-xl font-medium tracking-[-0.02em] text-text-primary">
          Inventory
        </h2>
        <div className="mt-5 overflow-x-auto border-y border-border">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-text-secondary">
                <th className="py-3 pr-4 font-normal">Component</th>
                <th className="px-4 py-3 font-normal">Spec</th>
                <th className="px-4 py-3 text-right font-normal">Price</th>
                <th className="py-3 pl-4 text-right font-normal">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ALL_COMPONENTS_LIST.map((item) => {
                const stock = inventory[item.id] ?? item.stock;
                const stockTone =
                  stock <= 0
                    ? "text-danger"
                    : stock <= 5
                      ? "text-accent"
                      : "text-text-primary";
                return (
                  <tr key={item.id}>
                    <td className="py-3 pr-4 text-text-primary">{item.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-text-secondary">
                      {item.specTag}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-text-secondary tabular-nums">
                      {usd.format(item.price)}
                    </td>
                    <td
                      className={`py-3 pl-4 text-right font-mono text-xs tabular-nums ${stockTone}`}
                    >
                      {stock}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <div className="min-h-svh bg-bg text-text-primary">
      <header className="sticky top-0 z-40 h-16 border-b border-border/60 bg-bg/75 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-5 sm:px-8 lg:px-12">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-[13px] font-semibold tracking-[0.24em] text-text-primary"
          >
            <BrandMark className="h-4 w-4 text-text-primary" />
            NODESPEC
          </Link>
          <Link
            href="/"
            className="inline-flex h-8 items-center gap-2 rounded-full border border-border px-4 text-xs text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Storefront
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-5 py-14 sm:px-8 lg:px-12">
        <Suspense
          fallback={<p className="text-sm text-text-secondary">Loading...</p>}
        >
          <OrdersContent />
        </Suspense>
      </main>
    </div>
  );
}
