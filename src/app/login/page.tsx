import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getShowcaseImages } from "@/lib/data/catalog";
import { BrandMark, Icon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar — Meu Catálogo de Cartas" };

// Posições das cartas flutuando ao fundo (desktop mostra todas; celular, as 3 primeiras).
const SPOTS = [
  { top: "8%", left: "6%", rot: -14, w: 150, blur: 3, dur: 11, delay: 0 },
  { top: "58%", left: "78%", rot: 12, w: 170, blur: 4, dur: 13, delay: -4 },
  { top: "70%", left: "4%", rot: 8, w: 130, blur: 6, dur: 10, delay: -2 },
  { top: "6%", left: "74%", rot: 16, w: 120, blur: 7, dur: 12, delay: -6 },
  { top: "36%", left: "-3%", rot: -6, w: 110, blur: 9, dur: 14, delay: -3 },
  { top: "30%", left: "90%", rot: -18, w: 105, blur: 9, dur: 12, delay: -8 },
];

export default async function LoginPage() {
  const images = await getShowcaseImages(SPOTS.length).catch(() => []);

  return (
    <main className="relative grid min-h-dvh flex-1 place-items-center overflow-hidden px-4 py-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {images.map((src, i) => {
          const s = SPOTS[i];
          return (
            <div
              key={src}
              className={`animate-float absolute opacity-70 ${i >= 3 ? "hidden md:block" : ""}`}
              style={
                {
                  top: s.top,
                  left: s.left,
                  width: s.w,
                  filter: `blur(${s.blur}px)`,
                  "--rot": `${s.rot}deg`,
                  "--dur": `${s.dur}s`,
                  "--delay": `${s.delay}s`,
                } as React.CSSProperties
              }
            >
              <Image src={src} alt="" width={s.w} height={Math.round((s.w * 88) / 63)} className="rounded-[4.6%/3.3%] shadow-2xl" />
            </div>
          );
        })}
        <div className="absolute inset-0 bg-[radial-gradient(closest-side,transparent_40%,var(--bg)_140%)]" />
      </div>

      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>

      <div className="animate-rise relative z-10 w-full max-w-[400px]">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-7 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.7)] backdrop-blur-2xl sm:p-9 [[data-theme=light]_&]:border-black/5 [[data-theme=light]_&]:bg-white/60 [[data-theme=light]_&]:shadow-[0_30px_70px_-25px_rgb(60_45_10/0.35)]">
          <div className="mb-7 flex flex-col items-center text-center">
            <BrandMark size={44} />
            <h1 className="font-display mt-4 text-2xl font-semibold">Área privada</h1>
            <p className="mt-1 text-sm text-muted">Entre para ver os combos, o que você pagou e o lucro.</p>
          </div>
          <LoginForm />
        </div>
        <Link href="/" className="mt-6 flex items-center justify-center gap-1.5 text-sm text-muted transition-colors duration-200 hover:text-text">
          <Icon name="arrowLeft" size={15} />
          Voltar ao catálogo
        </Link>
      </div>
    </main>
  );
}
