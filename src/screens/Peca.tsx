import { useState, type ReactNode } from "react";
import {
  Check,
  Ellipsis,
  Pencil,
  Tag as TagIcon,
  Trash2,
  Undo2,
} from "lucide-react";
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
  today,
} from "../domain";
import { BackPill, Confirm, Section, Tag } from "../ui";
import { days } from "../text";
type Step = { label: string; detail: string; done: boolean; waiting?: boolean };
type Fact = { label: string; note?: string; value: ReactNode; tone?: string };
const when = (date: string, now: string) => {
  const n = daysBetween(date, now);
  return n <= 0 ? "hoje" : `há ${days(n)}`;
};
function Facts({ rows }: { rows: Fact[] }) {
  return (
    <dl className="card facts">
      {rows.map((f) => (
        <div key={f.label}>
          <dt>
            {f.label}
            {f.note && <small>{f.note}</small>}
          </dt>
          <dd className={f.tone}>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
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
  const place = salePlace(r, stores);
  const listed = listingPlaces(r, stores);
  const status = !sold
    ? r.reserved
      ? { tone: "neutral" as const, label: "À venda · reservada" }
      : { tone: "sage" as const, label: "À venda" }
    : r.received
      ? { tone: "sage" as const, label: "Vendida e paga" }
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
          detail: `à venda ${when(r.date, now)}`,
          done: false,
          waiting: true,
        },
    r.received
      ? { label: "Recebida", detail: shortDate(r.received), done: true }
      : sold
        ? {
            label: "Recebida",
            detail: `esperando ${when(r.saleDate, now)}`,
            done: false,
            waiting: true,
          }
        : { label: "Recebida", detail: "depois da venda", done: false },
  ];
  const situation = !sold
    ? "Ainda está à venda."
    : r.received
      ? "Venda concluída e paga."
      : "Falta só confirmar que o dinheiro chegou.";
  const values: Fact[] = [
    {
      label: "Valor de compra",
      note: "com frete e reparos",
      value: r.cost === null ? "Não informado" : money(r.cost),
      tone: r.cost === null ? "muted" : undefined,
    },
  ];
  if (r.listPrice != null)
    values.push({
      label: "Anunciada por",
      value: money(r.listPrice),
      tone: "muted",
    });
  if (sold)
    values.push(
      { label: "Vendida por", value: money(r.sale!) },
      {
        label: "Taxas",
        note: place ? "descontos de " + place : undefined,
        value: "− " + money(r.fees),
        tone: "negative",
      },
      { label: "Você recebe", value: money(net(r)) },
    );
  return (
    <>
      <div className="piece-layout">
        <Gallery
          paths={r.photos ?? []}
          owner={owner}
          recordId={r.id}
          onAdd={onAddPhotos}
          onError={onPhotoError}
        >
          <BackPill label={backLabel} onClick={onBack} />
          <button type="button" className="pill edit" onClick={onEdit}>
            <Pencil size={18} strokeWidth={2.2} aria-hidden="true" />
            Editar
          </button>
        </Gallery>
        <main
          className={
            "screen" + (sold && r.received ? " plain-end" : " with-footer")
          }
        >
          {error && !confirm && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          <div className="piece-title">
            <Tag tone={status.tone}>{status.label}</Tag>
            <h1>{r.name}</h1>
            <p>
              {sold ? (
                <>
                  Vendida{place ? " em " + place : ""} por{" "}
                  <b>{money(r.sale!)}</b>, {when(r.saleDate, now)}.
                </>
              ) : r.listPrice != null ? (
                <>
                  Anunciada por <b>{money(r.listPrice)}</b>, à venda{" "}
                  {when(r.date, now)}.
                </>
              ) : (
                <>À venda {when(r.date, now)}.</>
              )}
            </p>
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
                      <Check size={18} strokeWidth={2.6} />
                    ) : s.waiting ? (
                      <Ellipsis size={18} strokeWidth={2.6} />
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
                ? "Quanto você pagou, vendeu e quanto sobrou."
                : r.listPrice != null
                  ? "Quanto você pagou e por quanto está anunciada."
                  : "Quanto você pagou pela peça."
            }
          >
            <dl className="card facts values">
              {values.map((f) => (
                <div key={f.label}>
                  <dt>
                    {f.label}
                    {f.note && <small>{f.note}</small>}
                  </dt>
                  <dd className={"num-value " + (f.tone ?? "")}>{f.value}</dd>
                </div>
              ))}
              {sold && (
                <div className="big">
                  <dt>
                    <strong>Lucro</strong>
                    <small>você recebe − valor de compra</small>
                  </dt>
                  <dd
                    className={
                      result === null
                        ? "muted"
                        : result < 0
                          ? "negative"
                          : "positive"
                    }
                  >
                    {result === null ? "Não calculado" : signed(result)}
                  </dd>
                </div>
              )}
            </dl>
          </Section>
          {sold && (
            <Section id="sec-venda" title="Sobre a venda">
              <Facts
                rows={[
                  ...(listed
                    ? [{ label: "Onde anunciou", value: listed }]
                    : []),
                  { label: "Onde vendeu", value: place || "Não informado" },
                  { label: "Data da venda", value: fullDate(r.saleDate) },
                  r.received
                    ? {
                        label: "Recebimento",
                        value: "Recebido em " + fullDate(r.received),
                      }
                    : {
                        label: "Recebimento",
                        value: "Ainda não recebido",
                        tone: "negative",
                      },
                ]}
              />
            </Section>
          )}
          {!sold && listed && (
            <Section id="sec-anuncio" title="Sobre o anúncio">
              <Facts rows={[{ label: "Onde anunciou", value: listed }]} />
            </Section>
          )}
          <Section id="sec-compra" title="Sobre a compra">
            <dl className="card facts">
              <div>
                <dt>Onde comprou</dt>
                <dd>{purchasePlace(r, stores) || "Não informado"}</dd>
              </div>
              <div>
                <dt>Data da compra</dt>
                <dd>{fullDate(r.date)}</dd>
              </div>
              {r.historical && (
                <div>
                  <dt>Peça que eu já tinha</dt>
                  <dd>Não conta como saída</dd>
                </div>
              )}
              {r.notes && (
                <div className="block">
                  <dt>Observações</dt>
                  <dd>{r.notes}</dd>
                </div>
              )}
            </dl>
          </Section>
          <Section
            id="sec-corrigir"
            title="Corrigir um engano"
            description={
              sold
                ? "As duas opções pedem confirmação antes."
                : "Pede confirmação antes. O estoque e o histórico são recalculados."
            }
          >
            <div className="stack-8">
              {sold && (
                <button
                  type="button"
                  className="button secondary fix"
                  onClick={() => setConfirm("undo")}
                >
                  <Undo2 size={18} strokeWidth={2.2} aria-hidden="true" />
                  Desfazer a venda
                </button>
              )}
              <button
                type="button"
                className="button danger fix"
                onClick={() => setConfirm("delete")}
              >
                <Trash2 size={18} strokeWidth={2.2} aria-hidden="true" />
                Excluir peça
              </button>
            </div>
          </Section>
        </main>
        {!sold ? (
          <div className="footer-bar">
            <button type="button" className="button primary" onClick={onSell}>
              <TagIcon size={20} strokeWidth={2.4} aria-hidden="true" />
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
                <Check size={20} strokeWidth={2.6} aria-hidden="true" />
                Recebi os {money(net(r))}
              </button>
            </div>
          )
        )}
      </div>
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
