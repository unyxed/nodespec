import Link from "next/link";
import { BrandMark } from "./BrandMark";

interface NavbarProps {
  buildCount: number;
  onOpenBuild: () => void;
}

const NAV_LINKS = [
  { label: "Configure", href: "#nodes" },
  { label: "Performance", href: "#benchmarks" },
] as const;

export function Navbar({ buildCount, onOpenBuild }: NavbarProps) {
  return (
    <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-border/60 bg-bg/65 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 text-[13px] font-semibold tracking-[0.24em] text-text-primary"
        >
          <BrandMark className="h-4 w-4 text-text-primary" />
          NODESPEC
        </a>

        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-sm text-text-secondary transition-colors hover:text-text-primary"
            >
              {link.label}
            </a>
          ))}
          <Link
            href="/orders"
            className="text-sm text-text-secondary transition-colors hover:text-text-primary"
          >
            Orders
          </Link>
        </nav>

        <div className="flex items-center gap-4">
          <Link
            href="/orders"
            className="text-xs text-text-secondary transition-colors hover:text-text-primary md:hidden"
          >
            Orders
          </Link>
          <button
            type="button"
            onClick={onOpenBuild}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-text-primary px-4 text-xs font-medium text-bg transition-opacity hover:opacity-85"
          >
            Build
            <span className="font-mono tabular-nums">({buildCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
