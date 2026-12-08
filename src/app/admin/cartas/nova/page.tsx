import Link from "next/link";
import { getCollections } from "@/lib/data/admin";
import { createCard } from "@/app/admin/actions";
import { Icon } from "@/components/icons";
import { todayISO } from "@/lib/format";
import { CollectionFields } from "../collection-fields";
import { NewCardForm } from "./new-card-form";

export default async function NewCardPage() {
  const collections = await getCollections();
  return (
    <main className="space-y-8">
      <Link href="/admin/cartas" className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors duration-200 hover:text-text">
        <Icon name="arrowLeft" size={15} /> Cartas
      </Link>
      <header>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">Nova carta</h1>
        <p className="mt-1 text-sm text-muted">Cadastre uma carta que você comprou. Ela aparece no catálogo, dentro da coleção escolhida.</p>
      </header>
      <NewCardForm action={createCard} today={todayISO()} collectionFields={<CollectionFields collections={collections} />} />
    </main>
  );
}
