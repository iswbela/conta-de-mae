import { useState } from "react";
import Dialog from "./Dialog";
import { type Record, money, profit } from "./domain";
import { createSale } from "./records";
export default function SaleDialog({
  record,
  mode,
  onClose,
  onSave,
  saveError = "",
}: {
  record: Record;
  mode: "sale" | "receive";
  onClose: () => void;
  onSave: (r: Record) => Promise<boolean>;
  saveError?: string;
}) {
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [price, setPrice] = useState(
      record.sale === null ? "" : String(record.sale / 100),
    ),
    [fees, setFees] = useState(String(record.fees / 100)),
    [paid, setPaid] = useState(mode === "receive" || !!record.received);
  const preview =
    Number(price.replace(",", ".")) * 100 -
    Number(fees.replace(",", ".")) * 100 -
    (record.cost ?? 0);
  return (
    <Dialog
      title={mode === "sale" ? "Registrar venda" : "Registrar recebimento"}
      onClose={onClose}
      busy={busy}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          const f = new FormData(e.currentTarget);
          try {
            const next =
              mode === "receive"
                ? { ...record, received: String(f.get("received")) }
                : createSale(
                    record,
                    price,
                    fees,
                    String(f.get("date")),
                    paid ? String(f.get("received")) : "",
                    String(f.get("channel")),
                  );
            setBusy(true);
            if (await onSave(next)) onClose();
            else
              setError(
                "Não foi possível salvar. Feche a janela e confira o aviso na página.",
              );
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2>{mode === "sale" ? "Mais uma venda!" : "Confirmar recebimento"}</h2>
        <p>{record.name}</p>
        <fieldset disabled={busy}>
          {mode === "sale" ? (
            <>
              <label>
                Preço de venda (R$)
                <input
                  required
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  autoFocus
                />
              </label>
              <label>
                Taxas e custos descontados (R$)
                <input
                  required
                  inputMode="decimal"
                  value={fees}
                  onChange={(e) => setFees(e.target.value)}
                />
              </label>
              <label>
                Canal da venda
                <input
                  name="channel"
                  defaultValue={record.saleChannel || ""}
                  list="channels"
                  maxLength={200}
                />
              </label>
              <datalist id="channels">
                <option>Enjoei</option>
                <option>WhatsApp</option>
                <option>Facebook</option>
                <option>Loja física</option>
                <option>Outro</option>
              </datalist>
              <label>
                Data da venda
                <input
                  required
                  type="date"
                  name="date"
                  defaultValue={record.saleDate || date}
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={paid}
                  onChange={(e) => setPaid(e.target.checked)}
                />
                Já recebi o dinheiro
              </label>
              <div className="sale-preview">
                Resultado estimado:{" "}
                <strong>
                  {record.cost === null
                    ? "Custo não informado"
                    : price.trim() && Number.isFinite(preview)
                      ? money(Math.round(preview))
                      : "—"}
                </strong>
              </div>
            </>
          ) : (
            <p>
              Valor líquido:{" "}
              <strong>{money(record.sale! - record.fees)}</strong>
              {profit(record)! < 0 ? " · Venda com prejuízo" : ""}
            </p>
          )}
          {paid && (
            <label>
              Data do recebimento
              <input
                required
                type="date"
                name="received"
                defaultValue={record.received || date}
              />
            </label>
          )}
          {(saveError || error) && <p role="alert">{saveError || error}</p>}
          <div className="actions">
            <button className="primary">
              {busy
                ? "Salvando…"
                : mode === "sale"
                  ? "Salvar venda"
                  : "Confirmar recebimento"}
            </button>
            <button type="button" className="secondary" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
