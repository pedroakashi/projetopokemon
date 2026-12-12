"use client";

import { useState, useTransition } from "react";
import { deleteCard } from "@/app/admin/actions";
import { Icon } from "@/components/icons";

/** Botão "Apagar carta": pede confirmação e tira a carta do catálogo. */
export function DeleteCardButton({
  cardId,
  name,
  redirectTo,
  compact = false,
}: {
  cardId: string;
  name: string;
  redirectTo?: string;
  compact?: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onClick() {
    if (!confirm(`Apagar "${name}" do catálogo?\n\nA foto, os preços e a compra dela também somem. Não dá para desfazer.`)) return;
    setError(null);
    start(async () => {
      const res = await deleteCard(cardId, redirectTo);
      if (res?.error) setError(res.error);
    });
  }

  return (
    <div className={compact ? "" : "space-y-1"}>
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-loss/40 text-loss transition-colors duration-200 hover:bg-loss/10 disabled:opacity-60 ${
          compact ? "h-8 w-full text-xs" : "h-10 px-4 text-sm"
        }`}
      >
        <Icon name="trash" size={compact ? 13 : 15} />
        {pending ? "Apagando…" : "Apagar carta"}
      </button>
      {error && (
        <p role="alert" className="text-xs text-loss">
          {error}
        </p>
      )}
    </div>
  );
}
