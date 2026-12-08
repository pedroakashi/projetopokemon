import { field } from "@/components/ui";

export type Collection = { name: string; code: string | null; count: number };

/** Campos de coleção (nome + código), com sugestões das coleções já cadastradas. */
export function CollectionFields({
  collections,
  defaultName,
  defaultCode,
}: {
  collections: Collection[];
  defaultName?: string | null;
  defaultCode?: string | null;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
      <label className="block text-sm">
        <span className="mb-1.5 block text-muted">Coleção</span>
        <input name="setName" list="colecoes" defaultValue={defaultName ?? ""} placeholder="Escolha ou digite uma nova" autoComplete="off" className={field} />
        <datalist id="colecoes">
          {collections.map((c) => (
            <option key={`${c.name}|${c.code}`} value={c.name}>
              {c.code ? `${c.code} · ` : ""}
              {c.count} {c.count === 1 ? "carta" : "cartas"}
            </option>
          ))}
        </datalist>
      </label>
      <label className="block text-sm">
        <span className="mb-1.5 block text-muted">Código (opcional)</span>
        <input name="setCode" defaultValue={defaultCode ?? ""} placeholder="M2a" autoComplete="off" className={field} />
      </label>
    </div>
  );
}
