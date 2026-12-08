"use client";

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";
import type { FormState } from "@/components/action-form";
import { Icon } from "@/components/icons";
import { appendImage, PickerButtons, PickerDropZone, PickerHint, PickerPreview, useImagePicker } from "@/components/image-picker";
import { field } from "@/components/ui";

const LANGS = [
  { value: "JP", label: "Japonesa" },
  { value: "PT", label: "Português" },
  { value: "KR", label: "Coreana" },
  { value: "EN", label: "Inglês" },
];

export function NewCardForm({
  action,
  today,
  collectionFields,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  today: string;
  collectionFields: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const picker = useImagePicker();

  // Envio manual: junta a foto preparada (fora do <form>) aos campos digitados.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (picker.prepared) appendImage(fd, picker.prepared);
    startTransition(() => formAction(fd));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Dados da carta</h2>
          <label className="block text-sm">
            <span className="mb-1.5 block text-muted">Nome (como na Liga)</span>
            <input name="name" required placeholder="Magcargo do Ethan" className={field} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">Número</span>
              <input name="numberRaw" required placeholder="197/193" className={`${field} num`} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">Idioma</span>
              <select name="language" defaultValue="JP" className={field}>
                {LANGS.map((l) => (
                  <option key={l.value} value={l.value} className="bg-bg-2">
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {collectionFields}
          <label className="block text-sm">
            <span className="mb-1.5 block text-muted">Estado (opcional: NM, SP…)</span>
            <input name="condition" className={`${field} w-32`} />
          </label>
        </section>

        <section className="space-y-4 rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Compra e valor</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">Você pagou (R$, total)</span>
              <input name="paid" required inputMode="decimal" placeholder="80,00" className={`${field} num`} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">Cópias</span>
              <input name="quantity" type="number" min={1} max={99} defaultValue={1} className={`${field} num`} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">Data da compra</span>
              <input name="purchaseDate" type="date" defaultValue={today} className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">Valor na Liga (R$, opcional)</span>
              <input name="ligaValue" inputMode="decimal" placeholder="95,00" className={`${field} num`} />
            </label>
          </div>
          <p className="text-xs text-muted">O valor da Liga é por cópia e vira o preço exibido no catálogo. Dá para registrar outros depois.</p>
        </section>
      </div>

      <section className="grid gap-6 rounded-3xl border border-gold/25 bg-gold/[0.04] p-5 sm:p-6 lg:grid-cols-2 lg:gap-10">
        <div className="space-y-3">
          <h2 className="font-display flex items-center gap-2 text-xl font-semibold">
            <Icon name="camera" className="text-gold" /> Foto da carta
          </h2>
          <p className="text-sm text-muted">Opcional — sem foto, a carta aparece com um desenho no lugar.</p>
          <PickerDropZone picker={picker}>
            {picker.prepared ? (
              <PickerPreview image={picker.prepared}>
                <button
                  type="button"
                  onClick={() => picker.setPrepared(null)}
                  className="rounded-xl border border-line px-3.5 py-2 transition-colors duration-200 hover:bg-surface-2"
                >
                  Trocar / remover
                </button>
              </PickerPreview>
            ) : (
              <PickerButtons picker={picker} />
            )}
            {picker.error && (
              <p role="alert" className="text-sm text-loss">
                {picker.error}
              </p>
            )}
            {!picker.prepared && <PickerHint />}
          </PickerDropZone>
        </div>

        <div className="space-y-3">
          <h2 className="font-display flex items-center gap-2 text-xl font-semibold">
            <Icon name="link" className="text-gold" /> Link da carta na Liga
          </h2>
          <p className="text-sm text-muted">
            Abra a carta certa na Liga, copie o endereço da página e cole aqui. Ao clicar na foto, o site abre este link. Sem link, a foto abre uma
            busca pelo nome.
          </p>
          <input
            name="ligaUrl"
            type="url"
            placeholder="https://www.ligapokemon.com.br/?view=cards/card&card=…"
            aria-label="Link da carta na Liga"
            className={field}
          />
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button
          disabled={pending || picker.working}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-5 py-2.5 text-sm font-semibold text-gold-ink transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[.98] disabled:opacity-60"
        >
          {pending && <span className="size-3.5 animate-[spin_.8s_linear_infinite] rounded-full border-2 border-current border-r-transparent" />}
          {pending ? "Salvando…" : "Adicionar carta"}
        </button>
        {state.error && (
          <span role="alert" className="text-sm text-loss">
            {state.error}
          </span>
        )}
      </div>
    </form>
  );
}
