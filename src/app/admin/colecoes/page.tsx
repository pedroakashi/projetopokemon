import { getCollectionsAdmin } from "@/lib/data/admin";
import { renameCollection } from "@/app/admin/actions";
import { ActionForm } from "@/components/action-form";
import { field } from "@/components/ui";

export default async function CollectionsPage() {
  const collections = await getCollectionsAdmin();
  return (
    <main className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">Coleções</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Troque o nome de uma coleção e todas as cartas dela mudam juntas. Se usar o nome de outra coleção que já existe, as duas viram uma só
          no catálogo. Dica: escreva o nome em português entre parênteses, ex.: <em>Nihil Zero (Equilíbrio Perfeito)</em>.
        </p>
      </header>

      <ul className="divide-y divide-line rounded-3xl border border-line bg-surface">
        {collections.map((c) => (
          <li key={c.name ?? "__sem"} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:items-center sm:gap-6 sm:p-5">
            <div className="min-w-0">
              <div className="truncate font-medium">{c.name ?? <span className="text-muted">Sem coleção (aparece como “Outras cartas”)</span>}</div>
              <div className="num text-xs text-muted">
                {c.count} {c.count === 1 ? "carta" : "cartas"}
                {c.codes.length > 0 && ` · ${c.codes.join(", ")}`}
              </div>
            </div>
            <ActionForm action={renameCollection.bind(null, c.name)} submitLabel="Renomear" className="flex flex-wrap items-center gap-2">
              <input name="name" defaultValue={c.name ?? ""} required aria-label={`Novo nome para ${c.name ?? "cartas sem coleção"}`} className={`${field} min-w-0 flex-1`} />
            </ActionForm>
          </li>
        ))}
      </ul>
    </main>
  );
}
