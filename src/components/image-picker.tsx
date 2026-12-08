"use client";

import { useEffect, useEffectEvent, useId, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";

// Escolha de foto da carta: colar (Ctrl+V ou botão), arrastar ou escolher arquivo.
// Usado na troca de foto de uma carta e no cadastro de carta nova.

const MAX_SIDE = 1100;

export type PreparedImage = { blob: Blob; url: string; width: number; height: number };

/** Reduz a foto no navegador (lado maior ≤ 1100 px) e converte para WEBP/JPEG. */
async function prepare(file: Blob): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const toBlob = (type: string, q: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, q));
  let blob = await toBlob("image/webp", 0.86);
  // Navegadores sem codificador WEBP devolvem PNG: troca por JPEG, que é bem menor.
  if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg", 0.88);
  if (!blob) throw new Error("blob");
  return { blob, url: URL.createObjectURL(blob), width, height };
}

/** Coloca a foto preparada no FormData (campos photo, width, height). */
export function appendImage(fd: FormData, img: PreparedImage) {
  const ext = img.blob.type === "image/webp" ? "webp" : "jpg";
  fd.set("photo", new File([img.blob], `foto.${ext}`, { type: img.blob.type }));
  fd.set("width", String(img.width));
  fd.set("height", String(img.height));
}

/** Imagem dentro de um DataTransfer (colar ou arrastar), se houver. */
function imageFrom(dt: DataTransfer | null): File | null {
  if (!dt) return null;
  for (const item of Array.from(dt.items)) {
    if (item.kind === "file" && item.type.startsWith("image/")) return item.getAsFile();
  }
  return null;
}

const NOT_IMAGE_HINT =
  "Isso é um texto/endereço, não a imagem. Na foto da carta, clique com o botão direito → “Copiar imagem” e cole de novo.";

export function useImagePicker() {
  const [prepared, setPrepared] = useState<PreparedImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputId = useId();

  // Libera a prévia anterior da memória.
  useEffect(() => () => {
    if (prepared) URL.revokeObjectURL(prepared.url);
  }, [prepared]);

  async function load(file: Blob) {
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Isso não é uma imagem.");
      return;
    }
    setWorking(true);
    try {
      setPrepared(await prepare(file));
    } catch {
      setError("Não consegui abrir essa imagem. Tente outra.");
    } finally {
      setWorking(false);
    }
  }

  // Ctrl+V em qualquer lugar da página (menos quando estiver digitando num campo).
  const onPaste = useEffectEvent((e: ClipboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, [contenteditable=true]")) return;
    const file = imageFrom(e.clipboardData);
    if (file) {
      e.preventDefault();
      void load(file);
    } else if (e.clipboardData?.getData("text")) {
      setError(NOT_IMAGE_HINT);
    }
  });
  useEffect(() => {
    const handler = (e: ClipboardEvent) => onPaste(e);
    document.addEventListener("paste", handler);
    return () => document.removeEventListener("paste", handler);
  }, []);

  /** Botão "Colar imagem": lê a área de transferência (pede permissão na 1ª vez). */
  async function pasteFromButton() {
    setError(null);
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) return void load(await item.getType(type));
      }
      setError("Não há imagem copiada. Na foto da carta, clique com o botão direito → “Copiar imagem”.");
    } catch {
      setError("O navegador não deixou ler a área de transferência. Use Ctrl+V nesta página.");
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void load(file);
  }

  const dropProps = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = imageFrom(e.dataTransfer);
      if (file) void load(file);
      else setError("Não recebi a imagem. Tente copiar (botão direito → “Copiar imagem”) e colar com Ctrl+V.");
    },
  };

  return { prepared, setPrepared, error, setError, working, dragging, inputId, pasteFromButton, onPick, dropProps };
}

export type ImagePicker = ReturnType<typeof useImagePicker>;

/** Área que aceita arrastar a imagem, com o input de arquivo escondido. */
export function PickerDropZone({ picker, children }: { picker: ImagePicker; children: ReactNode }) {
  return (
    <div
      className={`space-y-3 rounded-2xl transition-[box-shadow,background-color] duration-200 ${picker.dragging ? "bg-gold/10 ring-2 ring-gold/60 ring-offset-4 ring-offset-transparent" : ""}`}
      {...picker.dropProps}
    >
      <input type="file" accept="image/*" onChange={picker.onPick} className="sr-only" id={picker.inputId} />
      {children}
    </div>
  );
}

/** Botões "Colar imagem" e "Escolher arquivo" (+ extras). */
export function PickerButtons({ picker, children }: { picker: ImagePicker; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={picker.pasteFromButton}
        disabled={picker.working}
        className="inline-flex items-center gap-2 rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-gold-ink transition-[filter] duration-200 hover:brightness-110 disabled:opacity-60"
      >
        <Icon name="clipboard" size={16} />
        {picker.working ? "Preparando…" : "Colar imagem"}
      </button>
      <label
        htmlFor={picker.inputId}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3.5 py-2 text-sm transition-colors duration-200 hover:bg-surface-2"
      >
        <Icon name="camera" size={16} />
        Escolher arquivo
      </label>
      {children}
    </div>
  );
}

export function PickerPreview({ image, children }: { image: PreparedImage; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) */}
      <img src={image.url} alt="Prévia da foto" className="aspect-[63/88] w-24 shrink-0 rounded-[4.6%/3.3%] object-cover shadow-md ring-1 ring-line" />
      <div className="space-y-2 text-sm">
        <p className="text-muted">
          Prévia · {image.width}×{image.height}px · {Math.round(image.blob.size / 1024)} KB
        </p>
        <div className="flex flex-wrap gap-2">{children}</div>
      </div>
    </div>
  );
}

export function PickerHint() {
  return (
    <p className="text-xs leading-relaxed text-muted">
      <strong className="font-medium text-text">Mais rápido:</strong> na foto da carta (Liga, Google…), clique com o botão direito →{" "}
      <em>Copiar imagem</em>, volte aqui e aperte <kbd className="rounded border border-line px-1 font-sans">Ctrl</kbd>+
      <kbd className="rounded border border-line px-1 font-sans">V</kbd>. Também dá para arrastar a imagem para cá.
    </p>
  );
}
