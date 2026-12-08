import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark, Icon, type IconName } from "./icons";
import { ThemeToggle } from "./theme-toggle";
import { brl } from "@/lib/format";

/** Pílula de variação: verde (lucro) ou vermelha (prejuízo). */
export function DeltaPill({ cents, base, size = "sm" }: { cents: number; base?: number; size?: "sm" | "md" }) {
  const up = cents >= 0;
  const pct = base ? Math.round((cents / base) * 100) : null;
  return (
    <span
      className={`num inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap ${
        up ? "bg-gain-bg text-gain" : "bg-loss-bg text-loss"
      } ${size === "md" ? "px-2.5 py-1 text-sm" : "px-2 py-0.5 text-xs"}`}
    >
      <Icon name={up ? "trendUp" : "trendDown"} size={size === "md" ? 15 : 13} />
      {up ? "+" : "−"}
      {brl(Math.abs(cents))}
      {pct != null && <span className="opacity-75">({up ? "+" : "−"}{Math.abs(pct)}%)</span>}
    </span>
  );
}

export function StatTile({
  icon,
  label,
  value,
  hint,
  tone = "default",
}: {
  icon: IconName;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "default" | "gold" | "gain" | "loss";
}) {
  const iconTone = {
    default: "text-muted bg-surface-2",
    gold: "text-gold bg-gold/12",
    gain: "text-gain bg-gain-bg",
    loss: "text-loss bg-loss-bg",
  }[tone];
  const valueTone = { default: "text-text", gold: "text-gold", gain: "text-gain", loss: "text-loss" }[tone];
  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className={`grid size-9 place-items-center rounded-xl ${iconTone}`}>
          <Icon name={icon} size={18} />
        </span>
        <span className="text-sm text-muted">{label}</span>
      </div>
      <div className={`font-display num mt-3 text-2xl font-semibold sm:text-[1.9rem] ${valueTone}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function SiteHeader({ children, compact = false }: { children?: ReactNode; compact?: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandMark />
          <span className={`font-display text-[15px] font-semibold whitespace-nowrap sm:text-base ${compact ? "max-sm:sr-only" : ""}`}>
            Meu Catálogo de Cartas
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-2">
          {children}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-gold-ink transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[.98] disabled:opacity-60 disabled:active:scale-100",
  ghost:
    "inline-flex items-center justify-center gap-2 rounded-xl border border-line px-3.5 py-2 text-sm text-text transition-colors duration-200 hover:border-line-strong hover:bg-surface-2",
};

export const field =
  "w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-text placeholder:text-muted/70 transition-colors duration-200 focus:border-gold/60 focus:outline-none";
