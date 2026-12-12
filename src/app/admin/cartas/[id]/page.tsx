import Link from "next/link";
import { notFound } from "next/navigation";
import { getCardDetail, getCollections } from "@/lib/data/admin";
import { CollectionFields } from "../collection-fields";
import { addCardPrice, chooseCandidate, removeCardPhoto, updateCardInfo, updateLigaUrl, uploadCardPhoto } from "@/app/admin/actions";
import { PhotoUploader } from "./photo-uploader";
import { AskingPriceForm } from "@/components/asking-price-form";
import { ActionForm } from "@/components/action-form";
import { DeleteCardButton } from "@/components/delete-card-button";
import { CardImage } from "@/components/card-image";
import { Icon } from "@/components/icons";
import { DeltaPill, field } from "@/components/ui";
import { brl, dateBR, LANGUAGE_LABEL, STATUS_LABEL, todayISO } from "@/lib/format";

const SOURCE_LABEL = { LIGA_MANUAL: "Liga", MANUAL: "Manual", CARDMARKET: "Cardmarket", TCGPLAYER: "TCGplayer" } as const;
const LANG_CODE = { JP: "ja", PT: "pt", KR: "ko", EN: "en" } as const;

export default async function CardPage({ params, searchParams }: PageProps<"/admin/cartas/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [card, collections] = await Promise.all([getCardDetail(id), getCollections()]);
  if (!card) notFound();
  const justCreated = sp.nova === "1";

  const today = todayISO();
  const copies = card.purchaseItems.reduce((s, i) => s + i.quantity, 0);
  const paid = card.purchaseItems.every((i) => i.allocatedCents != null)
    ? card.purchaseItems.reduce((s, i) => s + (i.allocatedCents ?? 0), 0)
    : null;
  const value = card.current ? card.current.valueCents * copies : null;

  return (
    <main className="space-y-10">
      <Link href="/admin/cartas" className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors duration-200 hover:text-text">
        <Icon name="arrowLeft" size={15} /> Cartas
      </Link>

      {justCreated && (
        <p role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-gain/30 bg-gain-bg px-4 py-3 text-sm text-gain">
          <span className="font-medium">Carta adicionada ao catálogo.</span>
          <Link href="/admin/cartas/nova" className="underline underline-offset-2 hover:no-underline">
            Adicionar outra
          </Link>
        </p>
      )}

      <section className="grid gap-8 md:grid-cols-[minmax(0,300px)_1fr] md:gap-12">
        <div className="mx-auto w-full max-w-[300px]">
          <CardImage
            src={card.customImagePath ?? card.imageUrl}
            name={card.name}
            numberRaw={card.numberRaw}
            language={card.language}
            illustrative={!card.customImagePath && card.imageIsIllustrative}
            href={card.liga}
            sizes="300px"
            priority
          />
          <div className="mt-3 flex items-center justify-center gap-4 text-sm">
            <a href={card.liga} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-muted transition-colors duration-200 hover:text-gold">
              {card.ligaUrl ? "Abrir na Liga" : "Buscar na Liga"} <Icon name="external" size={14} />
            </a>
            <a href="#foto-e-link" className="text-muted transition-colors duration-200 hover:text-gold">
              Trocar foto / link
            </a>
          </div>
        </div>

        <div className="min-w-0 space-y-6">
          <div>
            <p className="num text-sm text-muted">
              {card.numberRaw} · {LANGUAGE_LABEL[card.language]}
              {card.setName ? ` · ${card.setName}` : ""}
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold sm:text-4xl">{card.name}</h1>
            {card.status !== "OK" && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-gold/15 px-3 py-1 text-xs text-gold">
                <Icon name="alert" size={13} /> {STATUS_LABEL[card.status]}
              </p>
            )}
            {card.statusReason && <p className="mt-2 text-xs text-muted">{card.statusReason}</p>}
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-surface p-4">
              <dt className="text-xs text-muted">Valor atual (Liga)</dt>
              <dd className="font-display num mt-1 text-2xl font-semibold text-gold">{card.current ? brl(card.current.valueCents) : "—"}</dd>
              {card.current && (
                <dd className="num text-xs text-muted">
                  {copies > 1 ? `por cópia · ${copies}× = ${brl(card.current.valueCents * copies)}` : `em ${dateBR(card.current.fetchedAt)}`}
                </dd>
              )}
            </div>
            <div className="rounded-2xl border border-line bg-surface p-4">
              <dt className="text-xs text-muted">Você pagou {copies > 1 ? `(${copies} cópias, total)` : ""}</dt>
              <dd className="font-display num mt-1 text-2xl font-semibold">{paid != null ? brl(paid) : "—"}</dd>
              <dd className="text-xs text-muted">{card.purchaseItems.some((i) => i.purchase._count.items > 1) ? "estimado pelo rateio" : "valor exato"}</dd>
            </div>
            <div className="col-span-2 rounded-2xl border border-line bg-surface p-4 sm:col-span-1">
              <dt className="text-xs text-muted">Variação {copies > 1 ? "(total)" : ""}</dt>
              <dd className="mt-2">{paid != null && value != null ? <DeltaPill cents={value - paid} base={paid} size="md" /> : "—"}</dd>
            </div>
          </dl>

          <div className="rounded-2xl border border-gold/25 bg-gold/[0.04] p-4">
            <h2 className="text-sm font-semibold">Preço que vou pedir (anúncio)</h2>
            <p className="mt-0.5 mb-3 text-xs text-muted">
              É o preço que aparece no catálogo{copies > 1 ? ", por cópia" : ""}. Deixe vazio para mostrar o valor da Liga.
            </p>
            <div className="max-w-xs">
              <AskingPriceForm cardId={card.id} askingCents={card.askingCents} />
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold">Compras</h2>
            <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
              {card.purchaseItems.map((i) => {
                const combo = i.purchase._count.items > 1;
                return (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span>
                      {i.allocatedCents == null ? (
                        <span className="text-muted">Pago: — (combo sem rateio)</span>
                      ) : combo ? (
                        <>
                          Pago aprox. <strong className="num">{brl(i.allocatedCents)}</strong>{" "}
                          <span className="text-muted">
                            (parte do combo de <span className="num">{brl(i.purchase.paidTotalCents)}</span>)
                          </span>
                        </>
                      ) : (
                        <>
                          Pago <strong className="num">{brl(i.allocatedCents)}</strong>
                        </>
                      )}
                      {i.quantity > 1 && <span className="text-muted"> · {i.quantity} cópias</span>}
                    </span>
                    <Link href={`/admin#combo-${i.purchase.id}`} className="text-xs text-muted hover:text-gold">
                      {dateBR(i.purchase.purchaseDate)} · ver {combo ? "combo" : "compra"} →
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      <section id="foto-e-link" className="grid scroll-mt-24 gap-6 rounded-3xl border border-gold/25 bg-gold/[0.04] p-5 sm:p-6 lg:grid-cols-2 lg:gap-10">
        <div className="space-y-3">
          <h2 className="font-display flex items-center gap-2 text-xl font-semibold">
            <Icon name="camera" className="text-gold" /> Foto da carta
          </h2>
          <p className="text-sm text-muted">
            {card.customImagePath
              ? "Esta carta usa uma foto enviada por você."
              : card.imageUrl
                ? card.imageIsIllustrative
                  ? "Hoje a imagem é ilustrativa (de outra versão). Envie uma foto da sua carta para trocar."
                  : "Hoje a imagem vem da TCGdex. Você pode trocar por uma foto sua."
                : "Esta carta está sem imagem. Envie uma foto."}
          </p>
          <PhotoUploader
            action={uploadCardPhoto.bind(null, card.id)}
            removeAction={removeCardPhoto.bind(null, card.id)}
            hasCustomPhoto={!!card.customImagePath}
          />
        </div>

        <div className="space-y-3">
          <h2 className="font-display flex items-center gap-2 text-xl font-semibold">
            <Icon name="link" className="text-gold" /> Link da carta na Liga
          </h2>
          <p className="text-sm text-muted">
            Abra a carta certa na Liga, copie o endereço da página e cole aqui. Ao clicar na foto, o site abre este link.
            {!card.ligaUrl && " Sem link salvo, a foto abre uma busca pelo nome."}
          </p>
          <ActionForm action={updateLigaUrl.bind(null, card.id)} submitLabel="Salvar link">
            <input
              name="ligaUrl"
              type="url"
              defaultValue={card.ligaUrl ?? ""}
              placeholder="https://www.ligapokemon.com.br/?view=cards/card&card=…"
              aria-label="Link da carta na Liga"
              className={field}
            />
          </ActionForm>
          <a href={card.liga} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors duration-200 hover:text-gold">
            {card.ligaUrl ? "Testar link salvo" : "Abrir busca na Liga"} <Icon name="external" size={14} />
          </a>
        </div>
      </section>

      {card.candidates.length > 0 && (
        <section className="space-y-4 rounded-3xl border border-gold/25 bg-gold/[0.05] p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Qual destas é a sua carta?</h2>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {card.candidates.map((c) => {
              const otherLang = c.tcgdexLang !== LANG_CODE[card.language];
              return (
                <li key={c.id} className="space-y-2 text-sm">
                  <CardImage src={c.imageUrl} name={c.name} numberRaw={c.number} language={(c.tcgdexLang === "ja" ? "JP" : c.tcgdexLang.toUpperCase()) as "JP"} illustrative={c.imageIsIllustrative} sizes="180px" />
                  <div>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-xs text-muted">
                      {c.setName} · {c.tcgdexId}
                    </div>
                  </div>
                  <form action={chooseCandidate.bind(null, card.id, c.id, false)}>
                    <button className="w-full rounded-xl bg-gold px-3 py-2 font-semibold text-gold-ink transition-[filter] duration-200 hover:brightness-110">
                      {otherLang ? `É esta (carta ${c.tcgdexLang.toUpperCase()})` : "É esta"}
                    </button>
                  </form>
                  {otherLang && (
                    <form action={chooseCandidate.bind(null, card.id, c.id, true)}>
                      <button className="w-full rounded-xl border border-line px-3 py-2 text-xs transition-colors duration-200 hover:bg-surface-2">
                        Só como referência (manter {LANGUAGE_LABEL[card.language].toLowerCase()})
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Registrar preço da Liga</h2>
          <ActionForm action={addCardPrice.bind(null, card.id)} submitLabel="Registrar" className="flex flex-wrap items-end gap-3">
            <label className="text-sm">
              <span className="mb-1.5 block text-muted">Valor unitário (R$)</span>
              <input name="value" inputMode="decimal" placeholder="80,00" required className={`${field} w-32`} />
            </label>
            <label className="text-sm">
              <span className="mb-1.5 block text-muted">Data</span>
              <input name="date" type="date" defaultValue={today} className={`${field} w-auto`} />
            </label>
          </ActionForm>

          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="pb-2 font-normal">Data</th>
                <th className="pb-2 font-normal">Fonte</th>
                <th className="pb-2 text-right font-normal">Valor</th>
              </tr>
            </thead>
            <tbody className="num">
              {card.prices.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-2 text-muted">
                    Nenhum preço registrado.
                  </td>
                </tr>
              )}
              {card.prices.map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="py-2">{dateBR(p.fetchedAt)}</td>
                  <td className="text-muted">{SOURCE_LABEL[p.source]}</td>
                  <td className="text-right font-medium">{brl(p.valueCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="space-y-4 rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Dados da carta</h2>
          <ActionForm action={updateCardInfo.bind(null, card.id)} submitLabel="Salvar">
            <CollectionFields collections={collections} defaultName={card.setName} defaultCode={card.setCode} />
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">Estado (NM, SP…)</span>
              <input name="condition" defaultValue={card.condition ?? ""} className={`${field} w-32`} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">Observações</span>
              <textarea name="notes" defaultValue={card.notes ?? ""} rows={3} className={field} />
            </label>
          </ActionForm>
        </section>
      </div>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-loss/30 p-5 sm:p-6">
        <div>
          <h2 className="font-display text-xl font-semibold">Apagar carta</h2>
          <p className="mt-0.5 text-sm text-muted">Tira a carta do catálogo, com foto, preços e a compra dela. Não dá para desfazer.</p>
        </div>
        <DeleteCardButton cardId={card.id} name={card.name} redirectTo="/admin/cartas" />
      </section>
    </main>
  );
}
