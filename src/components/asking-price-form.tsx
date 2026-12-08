"use client";

import { useActionState } from "react";
import { setAskingPrice } from "@/app/admin/actions";

const toInput = (cents: number | null) =>
  cents == null ? "" : (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Campo "Pedindo R$": altera o preço do anúncio da carta. Vazio = sem preço pedido. */
export function AskingPriceForm({ cardId, askingCents, compact = false }: { cardId: string; askingCents: number | null; compact?: boolean }) {
  const [state, action, pending] = useActionState(setAskingPrice.bind(null, cardId), {});
  return (
    <form action={action} className="space-y-1">
      <div className="flex items-center gap-1.5">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Preço que vou pedir (R$)</span>
          <span className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-muted">R$</span>
          <input
            name="asking"
            inputMode="decimal"
            defaultValue={toInput(askingCents)}
            key={askingCents ?? "vazio"}
            placeholder="—"
            className={`num w-full rounded-lg border border-line bg-surface pr-1.5 pl-7 text-text placeholder:text-muted/70 focus:border-gold/60 focus:outline-none ${compact ? "h-8 text-xs" : "h-10 text-sm"}`}
          />
        </label>
        <button
          disabled={pending}
          className={`shrink-0 rounded-lg bg-gold font-semibold text-gold-ink transition-[filter] duration-200 hover:brightness-110 disabled:opacity-60 ${compact ? "h-8 px-2.5 text-xs" : "h-10 px-4 text-sm"}`}
        >
          {pending ? "…" : "Salvar"}
        </button>
      </div>
      {state.error && (
        <p role="alert" className="text-[11px] leading-tight text-loss">
          {state.error}
        </p>
      )}
      {state.ok && !pending && <p className="text-[11px] leading-tight text-gain">{state.ok}</p>}
    </form>
  );
}
