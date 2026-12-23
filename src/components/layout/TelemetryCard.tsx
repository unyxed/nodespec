import { useEffect } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import type { BuildValidation } from "@/lib/types";

/** Springs a numeric readout toward its target so tier changes count smoothly. */
function AnimatedNumber({
  value,
  format,
}: {
  value: number;
  format: (n: number) => string;
}) {
  const source = useMotionValue(value);
  const smooth = useSpring(source, { stiffness: 110, damping: 24, mass: 0.6 });
  const text = useTransform(smooth, (v) => format(Math.round(v)));
  useEffect(() => {
    source.set(value);
  }, [source, value]);
  return <motion.span>{text}</motion.span>;
}

interface TelemetryCardProps {
  validation: BuildValidation;
}

const STATUS_COPY = {
  valid: { label: "Valid build", dotClass: "bg-emerald-400" },
  tight: { label: "Tight headroom", dotClass: "bg-accent" },
  invalid: { label: "Does not fit", dotClass: "bg-danger" },
} as const;

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function TelemetryCard({ validation }: TelemetryCardProps) {
  const { totals, status, issues } = validation;
  const statusCopy = STATUS_COPY[status];
  const primaryIssue = issues[0];

  return (
    <section
      aria-label="Build telemetry"
      className="w-full rounded-2xl border border-border bg-surface-glass p-5 backdrop-blur-md sm:w-[300px]"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-text-secondary">Telemetry</h2>
        <p className="flex items-center gap-2 text-xs text-text-secondary" aria-live="polite">
          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${statusCopy.dotClass}`} />
          {statusCopy.label}
        </p>
      </div>

      <dl className="mt-4 space-y-2.5 font-mono text-sm tabular-nums">
        <div className="flex items-baseline justify-between">
          <dt className="text-text-secondary">VRAM</dt>
          <dd className="text-text-primary">
            <AnimatedNumber value={totals.totalVramGb} format={(n) => `${n} GB`} />
          </dd>
        </div>
        <div className="flex items-baseline justify-between">
          <dt className="text-text-secondary">TDP</dt>
          <dd className="text-text-primary">
            <AnimatedNumber value={totals.totalTdpW} format={(n) => `${n} W`} />
          </dd>
        </div>
        <div className="flex items-baseline justify-between">
          <dt className="text-text-secondary">PSU</dt>
          <dd className={status === "invalid" ? "text-danger" : "text-text-primary"}>
            {totals.psuWattageW} W
            <span className="text-text-secondary"> / {totals.recommendedPsuW} W rec.</span>
          </dd>
        </div>
        <div className="flex items-baseline justify-between border-t border-border pt-2.5">
          <dt className="text-text-secondary">Price</dt>
          <dd className="text-text-primary">
            <AnimatedNumber value={totals.totalPrice} format={(n) => usd.format(n)} />
          </dd>
        </div>
      </dl>

      {primaryIssue && (
        <p
          className={`mt-3 text-xs leading-relaxed ${
            primaryIssue.severity === "error" ? "text-danger" : "text-accent"
          }`}
        >
          {primaryIssue.message}
        </p>
      )}
    </section>
  );
}
