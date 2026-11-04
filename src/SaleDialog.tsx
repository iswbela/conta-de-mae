import { useState } from "react";
import Dialog from "./Dialog";
import {
  type Record,
  type Store,
  centsOrNull,
  fieldValue,
  money,
  net,
  profit,
  salePlace,
  shortDate,
  signed,
  today,
} from "./domain";
import { createSale } from "./records";
import { DateChoice, MoneyField, Preview, Thumb } from "./ui";
import { type Place, StoreField, noPlace, placeName } from "./StoreDialogs";
type Props = {
  record: Record;
  stores: Store[];
  onClose: () => void;
  onSave: (r: Record) => Promise<boolean>;
  saveError?: string;
};
function useSubmit(onSave: Props["onSave"], onClose: () => void) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const submit = async (build: () => Record) => {
    setError("");
    try {
      const next = build();
      setBusy(true);
      if (await onSave(next)) onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, submit };
}
// Registrar venda: usa createSale, que valida e tira a reserva.
export default function SaleDialog({
  record,
  stores,
  onSaveStore,
  onClose,
  onSave,
  saveError = "",
}: Props & { onSaveStore: (s: Store) => Promise<boolean> }) {
  const { error, busy, submit } = useSubmit(onSave, onClose);
  // O preço vem do anúncio e o lugar, da primeira loja onde foi anunciada.
  const listed = (record.listingStoreIds ?? []).find((id) =>
    stores.some((s) => s.id === id),
  );
  const [price, setPrice] = useState(fieldValue(record.listPrice)),
    [fees, setFees] = useState("0"),
    [place, setPlace] = useState<Place>(
      listed ? { storeId: listed, other: "" } : noPlace,
    ),
    [date, setDate] = useState(today()),
    [paid, setPaid] = useState(false),
    [received, setReceived] = useState(today());
  const priceCents = centsOrNull(price),
    feesCents = centsOrNull(fees || "0");
  const receives =
    priceCents !== null && feesCents !== null ? priceCents - feesCents : null;
  const result =
    receives !== null && record.cost !== null ? receives - record.cost : null;
  return (
    <Dialog
      title="Registrar venda"
      description="Conte como foi a venda. A peça sai do estoque ao salvar."
      onClose={onClose}
      busy={busy}
    >
      <form
        className="sheet-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(() =>
            createSale(
              record,
              price.trim(),
              fees.trim(),
              date,
              paid ? received : "",
              placeName(place, stores),
              place.storeId,
              place.other,
            ),
          );
        }}
      >
        <div className="piece-card">
          <Thumb photo={record.photos?.[0]} />
          <span>
            <strong>{record.name}</strong>
            <small>
              {record.listPrice != null
                ? "Anunciada por " + money(record.listPrice)
                : record.cost === null
                  ? "Sem valor de compra"
                  : "Comprada por " + money(record.cost)}
            </small>
          </span>
        </div>
        <fieldset className="group" disabled={busy}>
          <MoneyField
            label="Por quanto vendeu"
            large
            required
            value={price}
            onChange={setPrice}
            hint={
              record.listPrice != null
                ? "Já vem com o preço do anúncio. Mude se vendeu por outro valor."
                : undefined
            }
          />
          <MoneyField
            label="Taxas descontadas"
            value={fees}
            onChange={setFees}
            hint="Comissão da plataforma ou outros descontos. Deixe 0 se não teve."
          />
          <StoreField
            label="Onde vendeu"
            hint={
              listed
                ? "Já vem com o lugar onde a peça foi anunciada. Toque para escolher outra loja."
                : undefined
            }
            suggested={record.listingStoreIds}
            place={place}
            stores={stores}
            onChange={setPlace}
            onSaveStore={onSaveStore}
          />
          <DateChoice legend="Quando vendeu" value={date} onChange={setDate} />
          <label className="check-card amber">
            <input
              type="checkbox"
              checked={paid}
              onChange={(e) => setPaid(e.target.checked)}
            />
            <span>
              <strong>Já recebi o dinheiro</strong>
              <small>
                Se ainda não caiu, deixe desmarcado. A venda fica em “Falta
                receber”.
              </small>
            </span>
          </label>
          {paid && (
            <DateChoice
              legend="Quando recebeu"
              value={received}
              onChange={setReceived}
            />
          )}
          <Preview>
            <div>
              <span>Você recebe</span>
              <strong>{receives === null ? "—" : money(receives)}</strong>
            </div>
            <div>
              <span>Lucro</span>
              <strong
                className={
                  result !== null && result < 0 ? "negative" : "positive"
                }
              >
                {result === null
                  ? record.cost === null
                    ? "não calculado"
                    : "—"
                  : signed(result)}
              </strong>
            </div>
            <small>
              {record.cost === null
                ? "A peça não tem valor de compra, então o lucro não é calculado."
                : "Considerando o valor de compra da peça."}
            </small>
          </Preview>
          {(saveError || error) && (
            <p className="alert" role="alert">
              {saveError || error}
            </p>
          )}
          <div className="sheet-actions">
            <button className="button primary">
              {busy ? "Salvando…" : "Salvar venda"}
            </button>
            <button type="button" className="button ghost" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
// Confirmar recebimento de uma venda que estava em "falta receber".
export function ReceiveDialog({
  record,
  stores,
  onClose,
  onSave,
  saveError = "",
}: Props) {
  const { error, busy, submit } = useSubmit(onSave, onClose);
  const [received, setReceived] = useState(today());
  const result = profit(record);
  return (
    <Dialog
      title="Recebi o dinheiro"
      description="Confirme quando o valor desta venda caiu. Ele passa a contar em “Entrou”."
      onClose={onClose}
      busy={busy}
    >
      <form
        className="sheet-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(() => ({ ...record, received }));
        }}
      >
        <div className="piece-card">
          <Thumb tone="amber" photo={record.photos?.[0]} />
          <span>
            <strong>{record.name}</strong>
            <small>
              Vendida {shortDate(record.saleDate)}
              {salePlace(record, stores)
                ? " · " + salePlace(record, stores)
                : ""}
            </small>
          </span>
        </div>
        <fieldset className="group" disabled={busy}>
          <DateChoice
            legend="Quando recebeu"
            value={received}
            onChange={setReceived}
          />
          <Preview>
            <div>
              <span>Você recebe</span>
              <strong>{money(net(record))}</strong>
            </div>
            <div>
              <span>Lucro</span>
              <strong
                className={
                  result !== null && result < 0 ? "negative" : "positive"
                }
              >
                {result === null ? "não calculado" : signed(result)}
              </strong>
            </div>
          </Preview>
          {(saveError || error) && (
            <p className="alert" role="alert">
              {saveError || error}
            </p>
          )}
          <div className="sheet-actions">
            <button className="button primary">
              {busy ? "Salvando…" : "Confirmar recebimento"}
            </button>
            <button type="button" className="button ghost" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
