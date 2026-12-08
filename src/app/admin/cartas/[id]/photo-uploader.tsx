"use client";

import { startTransition, useActionState, useState } from "react";
import type { FormState } from "@/components/action-form";
import { appendImage, PickerButtons, PickerDropZone, PickerHint, PickerPreview, useImagePicker } from "@/components/image-picker";

export function PhotoUploader({
  action,
  hasCustomPhoto,
  removeAction,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  hasCustomPhoto: boolean;
  removeAction: () => Promise<void>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const picker = useImagePicker();
  const { prepared, setPrepared } = picker;

  // Depois de salvar com sucesso, some a prévia (a página já mostra a foto nova).
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state.ok) setPrepared(null);
  }

  function save() {
    if (!prepared) return;
    const fd = new FormData();
    appendImage(fd, prepared);
    startTransition(() => formAction(fd));
  }

  return (
    <PickerDropZone picker={picker}>
      {prepared ? (
        <PickerPreview image={prepared}>
          <button
            type="button"
            onClick={save}
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-xl bg-gold px-4 py-2 font-semibold text-gold-ink transition-[filter] duration-200 hover:brightness-110 disabled:opacity-60"
          >
            {pending && <span className="size-3.5 animate-[spin_.8s_linear_infinite] rounded-full border-2 border-current border-r-transparent" />}
            {pending ? "Salvando…" : "Usar esta foto"}
          </button>
          <button
            type="button"
            onClick={() => setPrepared(null)}
            disabled={pending}
            className="rounded-xl border border-line px-3.5 py-2 transition-colors duration-200 hover:bg-surface-2"
          >
            Cancelar
          </button>
        </PickerPreview>
      ) : (
        <PickerButtons picker={picker}>
          {hasCustomPhoto && (
            <form action={removeAction}>
              <button className="rounded-xl border border-line px-3.5 py-2 text-sm transition-colors duration-200 hover:bg-surface-2">
                Voltar à foto da TCGdex
              </button>
            </form>
          )}
        </PickerButtons>
      )}

      {(picker.error || state.error) && (
        <p role="alert" className="text-sm text-loss">
          {picker.error ?? state.error}
        </p>
      )}
      {state.ok && !prepared && !pending && <p className="text-sm text-gain">{state.ok}</p>}
      {!prepared && <PickerHint />}
    </PickerDropZone>
  );
}
