import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import Dialog from "./Dialog";
import { type Record, cents, centsOrNull, fieldValue, signed } from "./domain";
import { Confirm, DateChoice, MoneyField, Preview, Segmented } from "./ui";
// Despesa ou entrada que não é compra nem venda de peça.
export default function AvulsoDialog({
  record,
  isNew,
  busy,
  saveError = "",
  onSave,
  onClose,
}: {
  record: Record;
  isNew: boolean;
  busy: boolean;
  saveError?: string;
  onSave: (r: Record, remove?: boolean) => Promise<boolean>;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<"expense" | "income">(
      record.kind === "income" ? "income" : "expense",
    ),
    [name, setName] = useState(record.name),
    [value, setValue] = useState(fieldValue(record.cost)),
    [date, setDate] = useState(record.date),
    [notes, setNotes] = useState(record.notes),
    [problem, setProblem] = useState(""),
    [removing, setRemoving] = useState(false);
  const amount = centsOrNull(value);
  const out = kind === "expense";
  return (
    <Dialog
      title={
        isNew ? "Despesa ou entrada" : out ? "Editar despesa" : "Editar entrada"
      }
      description="Dinheiro que saiu ou entrou sem ser compra ou venda de peça. Por exemplo: embalagens, frete, venda de cabides."
      onClose={onClose}
      busy={busy}
    >
      <form
        className="sheet-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setProblem("");
          try {
            if (!name.trim()) throw Error("Conte com o quê foi.");
            if (!value.trim()) throw Error("Informe o valor.");
            const next: Record = {
              ...record,
              kind,
              name: name.trim(),
              cost: cents(value.trim()),
              date,
              notes,
            };
            if (await onSave(next)) onClose();
          } catch (err) {
            setProblem((err as Error).message);
          }
        }}
      >
        <fieldset className="group" disabled={busy}>
          <Segmented
            legend="O que aconteceu?"
            value={kind}
            onChange={setKind}
            options={[
              {
                value: "expense",
                label: (
                  <>
                    <ArrowUpRight
                      size={16}
                      strokeWidth={2.5}
                      aria-hidden="true"
                    />
                    Saiu dinheiro
                  </>
                ),
              },
              {
                value: "income",
                label: (
                  <>
                    <ArrowDownLeft
                      size={16}
                      strokeWidth={2.5}
                      aria-hidden="true"
                    />
                    Entrou dinheiro
                  </>
                ),
              },
            ]}
          />
          <label className="field">
            Com o quê?
            <input
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <span className="hint">É o nome que aparece em Movimentações.</span>
          </label>
          <MoneyField
            label="Valor"
            large
            required
            value={value}
            onChange={setValue}
          />
          <DateChoice legend="Quando" value={date} onChange={setDate} />
          <label className="field">
            <span>
              Observações <span className="optional">opcional</span>
            </span>
            <textarea
              rows={2}
              maxLength={5000}
              placeholder="Onde comprou, para que serve…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <Preview
            tone="amber"
            aside={
              <strong className={"num" + (out ? "" : " positive")}>
                {amount === null ? "—" : signed(out ? -amount : amount)}
              </strong>
            }
          >
            <span>
              {out
                ? "Aparece em Movimentações como despesa e entra no total que saiu."
                : "Aparece em Movimentações como entrada avulsa e entra no total que entrou."}
            </span>
          </Preview>
          {(problem || saveError) && (
            <p className="alert" role="alert">
              {problem || saveError}
            </p>
          )}
          <div className="sheet-actions">
            <button className="button primary">
              {busy ? "Salvando…" : out ? "Salvar despesa" : "Salvar entrada"}
            </button>
            {!isNew && (
              <button
                type="button"
                className="button danger"
                onClick={() => setRemoving(true)}
              >
                Excluir
              </button>
            )}
            <button type="button" className="button ghost" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </fieldset>
      </form>
      {removing && (
        <Confirm
          title={out ? "Excluir despesa?" : "Excluir entrada?"}
          description={`“${record.name}” sai de Movimentações. Não dá para desfazer.`}
          confirm="Excluir"
          danger
          busy={busy}
          error={saveError}
          onClose={() => setRemoving(false)}
          onConfirm={async () => {
            if (await onSave(record, true)) onClose();
          }}
        />
      )}
    </Dialog>
  );
}
