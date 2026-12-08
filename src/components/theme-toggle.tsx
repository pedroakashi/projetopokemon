"use client";

import { Icon } from "./icons";

/** Alterna escuro/claro. O ícone certo aparece via CSS (sem depender de estado). */
export function ThemeToggle({ className = "" }: { className?: string }) {
  function toggle() {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", next);
    document.cookie = `tema=${next}; path=/; max-age=31536000; SameSite=Lax`;
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Alternar tema claro/escuro"
      title="Alternar tema"
      className={`grid size-9 place-items-center rounded-full border border-line text-muted transition-colors duration-200 hover:border-line-strong hover:text-text ${className}`}
    >
      <Icon name="sun" className="hidden dark:block" />
      <Icon name="moon" className="block dark:hidden" />
    </button>
  );
}
