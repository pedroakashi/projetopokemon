"use client";

import { useActionState, type ReactNode } from "react";

export type FormState = { ok?: string; error?: string };

/** Formulário com mensagem de sucesso/erro e botão que trava enquanto envia. */
export function ActionForm({
  action,
  children,
  submitLabel,
  className = "space-y-3",
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: ReactNode;
  submitLabel: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button
          disabled={pending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-gold-ink transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[.98] disabled:opacity-60"
        >
          {pending && <span className="size-3.5 animate-[spin_.8s_linear_infinite] rounded-full border-2 border-current border-r-transparent" />}
          {pending ? "Salvando…" : submitLabel}
        </button>
        {state.error && (
          <span role="alert" className="text-sm text-loss">
            {state.error}
          </span>
        )}
        {state.ok && !pending && <span className="text-sm text-gain">{state.ok}</span>}
      </div>
    </form>
  );
}
