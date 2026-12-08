"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Painel", match: (p: string) => p === "/admin" },
  { href: "/admin/cartas", label: "Cartas", match: (p: string) => p.startsWith("/admin/cartas") },
  { href: "/admin/colecoes", label: "Coleções", match: (p: string) => p.startsWith("/admin/colecoes") },
  { href: "/", label: "Catálogo", match: () => false },
];

/** O destaque depende da URL (dado da requisição): fica atrás de um Suspense. */
export function AdminNav() {
  return (
    <Suspense fallback={<NavLinks pathname="" />}>
      <ActiveNav />
    </Suspense>
  );
}

function ActiveNav() {
  return <NavLinks pathname={usePathname()} />;
}

function NavLinks({ pathname }: { pathname: string }) {
  return (
    <nav className="mr-1 flex items-center rounded-full border border-line bg-surface p-1 text-sm">
      {LINKS.map((l) => {
        const active = l.match(pathname);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 transition-colors duration-200 ${
              active ? "bg-surface-2 font-medium text-text" : "text-muted hover:text-text"
            } ${l.href === "/" ? "hidden sm:block" : ""}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
