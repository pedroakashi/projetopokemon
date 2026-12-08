import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getCatalog } from "@/lib/data/catalog";
import { getCatalogAdminData } from "@/lib/data/admin";
import { getCurrentUser } from "@/lib/auth";
import { SiteHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { READ_ONLY } from "@/lib/site";
import { CatalogGrid } from "./catalog-grid";

export default function Home() {
  return (
    <>
      <SiteHeader>
        {!READ_ONLY && (
        <Link
          href="/admin"
          className="hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-muted transition-colors duration-200 hover:text-text sm:inline-flex"
        >
          <Icon name="lock" size={15} />
          Área privada
        </Link>
        )}
      </SiteHeader>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
        <section className="mb-10 animate-rise">
          <p className="mb-3 text-xs font-medium tracking-[0.2em] text-gold uppercase">Coleção pessoal</p>
          <h1 className="font-display max-w-3xl text-4xl leading-[1.05] font-bold sm:text-6xl">
            Meu catálogo <span className="block text-gold">de cartas</span>
          </h1>
          <p className="mt-4 max-w-xl text-base text-muted">
            Cartas separadas por coleção. Toque numa carta para abrir a página dela na Liga.
          </p>
        </section>

        <Suspense fallback={<GridSkeleton />}>
          <Catalog />
        </Suspense>
      </main>

      <footer className="border-t border-line py-6 text-center text-xs text-muted">
        Imagens das cartas: TCGdex e fotos próprias.
      </footer>
    </>
  );
}

async function Catalog() {
  await connection();
  const [{ cards }, user] = await Promise.all([getCatalog(), getCurrentUser()]);
  // Pago / Liga / preço pedido: só vão para o navegador quando quem vê é o administrador.
  const admin = user ? await getCatalogAdminData() : null;
  return <CatalogGrid cards={cards} admin={admin} />;
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i}>
          <div className="skeleton aspect-[63/88] rounded-[4.6%/3.3%]" />
          <div className="skeleton mt-3 h-4 w-3/4 rounded" />
          <div className="skeleton mt-2 h-3 w-1/2 rounded" />
        </div>
      ))}
    </div>
  );
}
