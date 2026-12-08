"use client";

import { useActionState, useState } from "react";
import { Icon } from "@/components/icons";
import { login, type LoginState } from "./actions";

const inputCls =
  "h-12 w-full rounded-xl border border-line bg-surface pl-11 text-[15px] text-text placeholder:text-muted/70 transition-colors duration-200 focus:border-gold/70 focus:bg-surface-2 focus:outline-none";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [show, setShow] = useState(false);

  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="username" className="mb-1.5 block text-sm font-medium">
          Usuário
        </label>
        <div className="relative">
          <Icon name="user" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            defaultValue={state.username}
            required
            className={`${inputCls} pr-3`}
          />
        </div>
      </div>

      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-medium">
          Senha
        </label>
        <div className="relative">
          <Icon name="lock" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
            className={`${inputCls} pr-12`}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Esconder senha" : "Mostrar senha"}
            aria-pressed={show}
            className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors duration-200 hover:bg-surface-2 hover:text-text"
          >
            <Icon name={show ? "eyeOff" : "eye"} />
          </button>
        </div>
      </div>

      {state.error && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-loss-bg px-3 py-2.5 text-sm text-loss">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          {state.error}
        </p>
      )}

      <button
        disabled={pending}
        className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gold text-[15px] font-semibold text-gold-ink shadow-[0_8px_24px_-10px_var(--gold)] transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[.985] disabled:opacity-70 disabled:active:scale-100"
      >
        {pending && <span className="size-4 animate-[spin_.8s_linear_infinite] rounded-full border-2 border-current border-r-transparent" />}
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
