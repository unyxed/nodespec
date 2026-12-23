"use client";

import { motion } from "framer-motion";
import { TIER_LABELS, type TierId } from "@/lib/types";

interface TierSelectorProps {
  value: TierId;
  onChange: (tier: TierId) => void;
}

const TIERS: TierId[] = ["single", "dual", "rack"];

export function TierSelector({ value, onChange }: TierSelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Configuration tier"
      className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-glass p-1 backdrop-blur-md"
    >
      {TIERS.map((tier) => {
        const active = tier === value;
        return (
          <button
            key={tier}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(tier)}
            className={`relative h-10 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors sm:px-5 ${
              active ? "text-bg" : "text-text-secondary hover:text-text-primary"
            }`}
          >
            {active && (
              <motion.span
                layoutId="tier-pill"
                className="absolute inset-0 rounded-full bg-text-primary"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative z-10">{TIER_LABELS[tier]}</span>
          </button>
        );
      })}
    </div>
  );
}
