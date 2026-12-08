import { Suspense } from "react";
import type { Metadata } from "next";
import { logout } from "@/app/login/actions";
import { SiteHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { AdminNav } from "./admin-nav";

export const metadata: Metadata = { title: "Área privada — Meu Catálogo de Cartas" };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <SiteHeader compact>
        <AdminNav />
        <form action={logout}>
          <button
            title="Sair"
            className="grid size-9 place-items-center rounded-full border border-line text-muted transition-colors duration-200 hover:border-line-strong hover:text-text"
          >
            <Icon name="logOut" size={17} />
            <span className="sr-only">Sair</span>
          </button>
        </form>
      </SiteHeader>
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 pt-8 pb-20 sm:px-6 sm:pt-10">
        {/* As páginas leem a sessão (cookie): ficam atrás de um Suspense. */}
        <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
      </div>
    </>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="skeleton h-10 w-64 rounded-xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton h-32 rounded-2xl" />
        ))}
      </div>
      <div className="skeleton h-72 rounded-3xl" />
    </div>
  );
}
