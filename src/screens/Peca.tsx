import { useState } from "react";
import { Check, Clock, Pencil } from "lucide-react";
import { Gallery } from "../PhotoViews";
import { type PhotoItem } from "../photos";
import {
  type Record,
  type Store,
  daysBetween,
  fullDate,
  money,
  listingPlaces,
  net,
  purchasePlace,
  salePlace,
  profit,
  shortDate,
  signed,
  stale,
  today,
} from "../domain";
import { Confirm, Section, SubHeader, Tag } from "../ui";
import { ago, days } from "../text";
type Step = { label: string; detail: string; done: boolean; waiting?: boolean };
export default function Peca({
  record,
  stores,
  owner,
  onAddPhotos,
  onPhotoError,
  backLabel,
  onBack,
  onEdit,
  onSell,
  onReceive,
  onSave,
  onDeleted,
  busy,
  error,
}: {
  record: Record;
  stores: Store[];
  owner: string | null;
  onAddPhotos: (items: PhotoItem[]) => void;
  onPhotoError: (message: string) => void;
  backLabel: string;
  onBack: () => void;
  onEdit: () => void;
  onSell: () => void;
  onReceive: () => void;
  onSave: (r: Record, remove?: boolean) => Promise<boolean>;
  onDeleted: () => void;
  busy: boolean;
  error: string;
}) {
  const [confirm, setConfirm] = useState<"undo" | "delete" | null>(null);
  const r = record;
  const now = today();
  const sold = r.sale !== null;
  const result = profit(r);
  const status = !sold
    ? r.reserved
      ? { tone: "amber" as const, label: "Reservada" }
      : { tone: "sage" as const, label: "À venda" }
    : r.received
      ? { tone: "neutral" as const, label: "Vendida e paga" }
      : { tone: "amber" as const, label: "Vendida · falta receber" };
  const steps: Step[] = [
    { label: "Comprada", detail: shortDate(r.date), done: true },
    sold
      ? {
          label: "Vendida",
          detail: `${shortDate(r.saleDate)} · ${days(Math.max(0, daysBetween(r.date, r.saleDate)))} depois`,
          done: true,
        }
      : {
          label: "Vendida",
          detail: `à venda ${ago(r.date, now)}`,
          done: false,
          waiting: stale(r, now),
        },
    r.received
      ? { label: "Recebida", detail: shortDate(r.received), done: true }
      : sold
        ? {
            label: "Recebida",
            detail: `esperando ${ago(r.saleDate, now)}`,
            done: false,
            waiting: true,
          }
        : { label: "Recebida", detail: "—", done: false },
  ];
  const situation = !sold
    ? "Em que etapa a peça está. Ainda está à venda."
    : r.received
      ? "Em que etapa a peça está. Venda concluída e paga."
      : "Em que etapa a peça está. Falta confirmar que o dinheiro chegou.";
  return (
    <>
      <SubHeader
        back={backLabel}
        onBack={onBack}
        action={
          <button type="button" className="pill-button" onClick={onEdit}>
            <Pencil size={16} aria-hidden="true" />
            Editar
          </button>
        }
      />
      <main
        className={"screen sub" + (sold && r.received ? "" : " with-footer")}
      >
        <Gallery
          paths={r.photos ?? []}
          owner={owner}
          recordId={r.id}
          onAdd={onAddPhotos}
          onError={onPhotoError}
        />
        <div className="piece-title">
          <Tag tone={status.tone}>{status.label}</Tag>
          <h1>{r.name}</h1>
        </div>
        <Section id="sec-situacao" title="Situação" description={situation}>
          <ol className="steps card">
            {steps.map((s, i) => (
              <li
                key={s.label}
                className={
                  (s.done ? "done" : s.waiting ? "waiting" : "") +
                  (i < 2 && steps[i + 1].done
                    ? " linked"
                    : i < 2 && steps[i].done
                      ? " next"
                      : "")
                }
              >
                <span className="dot" aria-hidden="true">
                  {s.done ? (
                    <Check size={16} strokeWidth={3} />
                  ) : s.waiting ? (
                    <Clock size={16} strokeWidth={2.5} />
                  ) : null}
                </span>
                <strong>{s.label}</strong>
                <span>{s.detail}</span>
              </li>
            ))}
          </ol>
        </Section>
        <Section
          id="sec-valores"
          title="Valores"
          description={
            sold
              ? "Quanto você pagou, por quanto vendeu e quanto sobrou para você."
              : r.listPrice != null
                ? "Quanto você pagou e por quanto a peça está anunciada."
                : "Quanto você pagou pela peça."
          }
        >
          <dl className="card inset facts">
            <div>
              <dt>
                Valor de compra<small>com frete e reparos</small>
              </dt>
              <dd className="strong">
                {r.cost === null ? "Não informado" : money(r.cost)}
              </dd>
            </div>
            {r.listPrice != null && (
              <div>
                <dt className="muted">Anunciada por</dt>
                <dd className="muted">{money(r.listPrice)}</dd>
              </div>
            )}
            {sold && (
              <>
                <div>
                  <dt>Vendida por</dt>
                  <dd className="strong">{money(r.sale!)}</dd>
                </div>
                <div>
                  <dt>
                    Taxas descontadas
                    {salePlace(r, stores) && (
                      <small>descontos de {salePlace(r, stores)}</small>
                    )}
                  </dt>
                  <dd>− {money(r.fees)}</dd>
                </div>
                <div>
                  <dt>Você recebe</dt>
                  <dd className="strong">{money(net(r))}</dd>
                </div>
                <div className="big">
                  <dt>
                    <strong>Lucro</strong>
                    <small>você recebe − valor de compra</small>
                  </dt>
                  <dd
                    className={
                      result !== null && result < 0 ? "negative" : "positive"
                    }
                  >
                    {result === null ? "Não calculado" : signed(result)}
                  </dd>
                </div>
              </>
            )}
          </dl>
        </Section>
        {sold && (
          <Section id="sec-venda" title="Sobre a venda">
            <dl className="card inset facts">
              {listingPlaces(r, stores) && (
                <div>
                  <dt className="muted">Anunciada em</dt>
                  <dd>{listingPlaces(r, stores)}</dd>
                </div>
              )}
              <div>
                <dt className="muted">Onde vendeu</dt>
                <dd>{salePlace(r, stores) || "Não informado"}</dd>
              </div>
              <div>
                <dt className="muted">Data da venda</dt>
                <dd>{fullDate(r.saleDate)}</dd>
              </div>
              <div>
                <dt className="muted">Recebimento</dt>
                {r.received ? (
                  <dd>Recebido em {fullDate(r.received)}</dd>
                ) : (
                  <dd className="negative strong">Ainda não recebido</dd>
                )}
              </div>
            </dl>
          </Section>
        )}
        {!sold && listingPlaces(r, stores) && (
          <Section id="sec-anuncio" title="Sobre o anúncio">
            <dl className="card inset facts">
              <div>
                <dt className="muted">Anunciada em</dt>
                <dd>{listingPlaces(r, stores)}</dd>
              </div>
            </dl>
          </Section>
        )}
        <Section id="sec-compra" title="Sobre a compra">
          <dl className="card inset facts">
            <div>
              <dt className="muted">Onde comprou</dt>
              <dd>{purchasePlace(r, stores) || "Não informado"}</dd>
            </div>
            <div>
              <dt className="muted">Data da compra</dt>
              <dd>{fullDate(r.date)}</dd>
            </div>
            {r.historical && (
              <div>
                <dt className="muted">Peça que eu já tinha</dt>
                <dd>Não conta como saída</dd>
              </div>
            )}
            {r.notes && (
              <div className="block">
                <dt className="muted">Observações</dt>
                <dd>{r.notes}</dd>
              </div>
            )}
          </dl>
        </Section>
        <Section
          id="sec-corrigir"
          title="Corrigir um engano"
          description="Use só se algo foi registrado errado. O estoque e o histórico são recalculados."
        >
          <div className="stack-8">
            {sold && (
              <button
                type="button"
                className="button secondary"
                onClick={() => setConfirm("undo")}
              >
                Desfazer a venda (volta para À venda)
              </button>
            )}
            <button
              type="button"
              className="button danger"
              onClick={() => setConfirm("delete")}
            >
              Excluir peça
            </button>
          </div>
        </Section>
      </main>
      {!sold ? (
        <div className="footer-bar">
          <button type="button" className="button primary" onClick={onSell}>
            Registrar venda
          </button>
        </div>
      ) : (
        !r.received && (
          <div className="footer-bar">
            <button
              type="button"
              className="button primary"
              onClick={onReceive}
            >
              Recebi os {money(net(r))}
            </button>
          </div>
        )
      )}
      {confirm === "undo" && (
        <Confirm
          title="Desfazer a venda?"
          description="A peça volta para À venda. Valor, taxas, data e recebimento da venda são apagados."
          confirm="Desfazer a venda"
          busy={busy}
          error={error}
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            const ok = await onSave({
              ...r,
              sale: null,
              fees: 0,
              saleDate: "",
              received: "",
              saleChannel: "",
              saleStoreId: "",
              saleStoreOther: "",
            });
            if (ok) setConfirm(null);
          }}
        />
      )}
      {confirm === "delete" && (
        <Confirm
          title="Excluir peça?"
          description={`“${r.name}” e as movimentações dela saem do estoque e do histórico. Não dá para desfazer.`}
          confirm="Excluir peça"
          danger
          busy={busy}
          error={error}
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            if (await onSave(r, true)) onDeleted();
          }}
        />
      )}
    </>
  );
}
