"use client";

import Image from "next/image";
import { useRef, useState, type PointerEvent } from "react";

export type CardLang = "JP" | "PT" | "KR" | "EN";

type Props = {
  src: string | null;
  name: string;
  numberRaw: string;
  language: CardLang;
  illustrative?: boolean;
  /** Link externo (Liga). Abre em nova aba. */
  href?: string | null;
  /** Atributo sizes do next/image (largura exibida). */
  sizes?: string;
  priority?: boolean;
  className?: string;
};

/**
 * Carta na proporção real (63×88), com:
 * - skeleton enquanto carrega e placeholder bonito sem foto / se a imagem falhar;
 * - inclinação 3D + brilho holográfico seguindo o cursor (só mouse);
 * - etiqueta de idioma e aviso de imagem ilustrativa.
 */
export function CardImage({ src, name, numberRaw, language, illustrative, href, sizes = "200px", priority, className = "" }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const showImage = !!src && !failed;

  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const s = ref.current.style;
    s.setProperty("--ry", `${(x - 0.5) * 14}deg`);
    s.setProperty("--rx", `${(0.5 - y) * 14}deg`);
    s.setProperty("--mx", `${x * 100}%`);
    s.setProperty("--my", `${y * 100}%`);
    s.setProperty("--holo", "1");
    ref.current.dataset.active = "true";
  }
  function onLeave() {
    if (!ref.current) return;
    const s = ref.current.style;
    s.setProperty("--rx", "0deg");
    s.setProperty("--ry", "0deg");
    s.setProperty("--holo", "0");
    ref.current.dataset.active = "false";
  }

  const body = (
    <div ref={ref} className={`tcg ${className}`} onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="tcg-inner">
        {showImage ? (
          <>
            {!loaded && <div className="skeleton absolute inset-0" />}
            <Image
              src={src}
              alt={`${name} ${numberRaw}`}
              fill
              sizes={sizes}
              priority={priority}
              // Fotos próprias (/fotos/...) já chegam reduzidas: sem otimização extra.
              unoptimized={src.startsWith("/")}
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
              className={`object-cover transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
            />
          </>
        ) : (
          <Placeholder name={name} numberRaw={numberRaw} language={language} />
        )}
        <div className="tcg-holo" />
        <div className="tcg-glare" />
      </div>

      {showImage && illustrative && (
        <span
          title="Imagem de outra versão da mesma carta (a foto desta versão não está disponível)"
          className="absolute bottom-[3%] left-[5%] z-10 rounded-[4px] bg-black/55 px-1.5 py-[1px] text-[9px] leading-snug tracking-wide text-white/80 backdrop-blur-sm"
        >
          ilustrativa
        </span>
      )}
    </div>
  );

  if (!href) return body;
  return (
    <a href={href} target="_blank" rel="noreferrer" aria-label={`Ver ${name} ${numberRaw} na Liga (nova aba)`} className="block rounded-[4.6%/3.3%]">
      {body}
    </a>
  );
}

function Placeholder({ name, numberRaw, language }: { name: string; numberRaw: string; language: CardLang }) {
  return (
    <div className="absolute inset-0 bg-bg-2 p-[6%]">
      <div className="flex h-full flex-col rounded-[3%] border border-gold/40 bg-[linear-gradient(160deg,var(--surface-2),transparent_55%)] p-[8%] text-left">
        <div className="font-display text-[clamp(11px,1.1vw+6px,17px)] leading-tight font-semibold text-text">{name}</div>
        <div className="mt-auto grid aspect-square w-[42%] place-items-center self-center rounded-full border border-dashed border-gold/40 text-gold/70">
          <svg viewBox="0 0 24 24" className="w-1/2" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <rect x="5" y="3" width="14" height="18" rx="2" />
            <path d="M12 8.5l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" />
          </svg>
        </div>
        <div className="mt-auto flex flex-col gap-0.5 text-[10px] leading-tight text-muted">
          <span className="num">{numberRaw}</span>
          <span>{language === "JP" ? "Japonesa" : language === "PT" ? "Português" : language === "KR" ? "Coreana" : "Inglês"}</span>
        </div>
        <div className="mt-1 text-[9px] tracking-wide text-muted/70 uppercase">sem foto</div>
      </div>
    </div>
  );
}
