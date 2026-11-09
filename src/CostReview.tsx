import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Clock, House, Tag } from "lucide-react";
import Dialog from "./Dialog";
import {
  type Record,
  type Store,
  centsOrNull,
  fullDate,
  money,
  purchasePlace,
} from "./domain";
import { MoneyField, Thumb } from "./ui";
import { track } from "./usage";
// Dia em que a pessoa pediu para lembrar amanhã, por conta e só neste
// navegador: em outro navegador o aviso aparece de novo.
export const reviewKey = (owner: string) => `conta-mae-revisao-custos-${owner}`;
const pieces = (n: number) => (n === 1 ? "1 peça" : `${n} peças`);
export type Phase = "notice" | "review" | "done";
// Aviso diário das peças sem valor de compra e revisão uma a uma: a pessoa
// informa quanto pagou ou marca que já tinha a peça.
export default function CostReview({
  ids,
  start = "notice",
  records,
  stores,
  busy,
  saveError,
  onSave,
  onSnooze,
  onClose,
}: {
  ids: string[];
  start?: Phase;
  records: Record[];
  stores: Store[];
  busy: boolean;
  saveError: string;
  onSave: (r: Record, previous: Record) => Promise<boolean>;
  onSnooze: () => void;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<Phase>(start),
    [index, setIndex] = useState(0),
    [value, setValue] = useState(""),
    [historical, setHistorical] = useState(false),
    [problem, setProblem] = useState(""),
    [result, setResult] = useState({
      valued: 0,
      total: 0,
      owned: 0,
      skipped: 0,
    });
  const queue = ids
    .map((id) => records.find((r) => r.id === id))
    .filter((r): r is Record => !!r);
  const current = records.find((r) => r.id === ids[index]);
  // Peça excluída ou já resolvida em outro aparelho durante a revisão: segue.
  const stillMissing =
    !!current && !current.historical && current.cost === null;
  // A cada etapa o foco vai para o campo (com mouse) ou para o painel, para
  // não ficar perdido no botão que sumiu.
  useEffect(() => {
    const dialog = document.querySelector<HTMLElement>("dialog.sheet[open]");
    const field =
      phase === "review" && matchMedia("(pointer: fine)").matches
        ? dialog?.querySelector<HTMLElement>(".money-input input")
        : null;
    (field ?? dialog)?.focus();
  }, [phase, index]);
  // As peças salvas aqui avançam por next(); só as resolvidas fora pulam.
  const saved = useRef(new Set<string>());
  useEffect(() => {
    if (phase !== "review" || busy) return;
    if (index >= ids.length) setPhase("done");
    else if (!stillMissing && !saved.current.has(ids[index]))
      setIndex((i) => i + 1);
  }, [phase, index, stillMissing, busy]);
  const next = () => {
    setValue("");
    setHistorical(false);
    setProblem("");
    setIndex((i) => i + 1);
  };
  async function submit() {
    if (!current) return;
    const typed = value.trim();
    const cost = typed ? centsOrNull(typed) : null;
    if (typed && cost === null)
      return setProblem(
        "Informe um valor positivo com até duas casas decimais.",
      );
    if (!historical && cost === null)
      return setProblem(
        "Informe quanto você pagou ou marque que já tinha a peça.",
      );
    setProblem("");
    saved.current.add(current.id);
    if (!(await onSave({ ...current, cost, historical }, current))) return;
    setResult((s) =>
      historical
        ? { ...s, owned: s.owned + 1 }
        : { ...s, valued: s.valued + 1, total: s.total + (cost ?? 0) },
    );
    next();
  }
  if (phase === "notice") {
    const shown = queue.slice(0, 2);
    const rest = queue.length - shown.length;
    return (
      <Dialog
        title={
          queue.length === 1
            ? "1 peça está sem valor de compra"
            : `${queue.length} peças estão sem valor de compra`
        }
        description="Sem esse valor, o lucro não aparece no Resumo. Você pode informar quanto pagou ou marcar que a peça já era sua."
        onClose={onClose}
      >
        <div className="piece-card review-preview">
          <span className="thumb-stack" aria-hidden="true">
            {shown.map((r) => (
              <Thumb key={r.id} photo={r.photos?.[0]} />
            ))}
            {rest > 0 && <span className="thumb neutral">+{rest}</span>}
          </span>
          <span>
            <strong>{shown.map((r) => r.name).join(", ")}</strong>
            <small>Cadastradas sem valor de compra</small>
          </span>
        </div>
        <div className="sheet-actions">
          <button
            type="button"
            className="button primary"
            onClick={() => {
              track("aviso_custos_aceito");
              setPhase("review");
            }}
          >
            Revisar agora
          </button>
          <button type="button" className="button secondary" onClick={onSnooze}>
            Lembrar amanhã
          </button>
        </div>
        <p className="footnote center">
          As peças também aparecem no Resumo e no Estoque. Para não ver este
          aviso, desative o lembrete em Configurações.
        </p>
      </Dialog>
    );
  }
  if (phase === "done") {
    const nothing = !result.valued && !result.owned;
    return (
      <Dialog title="Revisão de peças" onClose={onClose}>
        <div className="review-done">
          <span className="review-done-icon" aria-hidden="true">
            <Check size={32} strokeWidth={2.25} />
          </span>
          <h3>{nothing ? "Fica para depois" : "Prontinho!"}</h3>
          <p>
            {nothing
              ? "Nenhuma peça foi alterada. Elas continuam no Resumo e no Estoque."
              : "O Resumo já considera o que você informou."}
          </p>
        </div>
        <ul className="card review-summary">
          {result.valued > 0 && (
            <li>
              <span className="flow" aria-hidden="true">
                <Tag size={18} strokeWidth={2} />
              </span>
              <span>{pieces(result.valued)} com valor de compra</span>
              <strong className="num">{money(result.total)}</strong>
            </li>
          )}
          {result.owned > 0 && (
            <li>
              <span className="flow out" aria-hidden="true">
                <House size={18} strokeWidth={2} />
              </span>
              <span>
                {result.owned === 1
                  ? "1 que você já tinha"
                  : `${result.owned} que você já tinha`}
              </span>
            </li>
          )}
          {result.skipped > 0 && (
            <li>
              <span className="flow neutral" aria-hidden="true">
                <Clock size={18} strokeWidth={2} />
              </span>
              <span>
                {result.skipped === 1
                  ? "1 pulada"
                  : `${result.skipped} puladas`}
                <small>Continua no Resumo e no Estoque.</small>
              </span>
            </li>
          )}
        </ul>
        <button type="button" className="button primary" onClick={onClose}>
          Concluir
        </button>
      </Dialog>
    );
  }
  const total = ids.length;
  const position = Math.min(index + 1, total);
  const last = index >= total - 1;
  const place = current ? purchasePlace(current, stores) : "";
  return (
    <Dialog
      title="Revisar peças"
      description={`Peça ${position} de ${total}`}
      onClose={onClose}
      busy={busy}
    >
      <div
        className="review-progress"
        role="progressbar"
        aria-label="Peças revisadas"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index}
      >
        <span style={{ width: `${(position / total) * 100}%` }} />
      </div>
      {current && stillMissing && (
        <form
          key={current.id}
          className="sheet-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="piece-card review-piece">
            <Thumb photo={current.photos?.[0]} />
            <span>
              <strong>{current.name}</strong>
              <small>
                Cadastrada em {fullDate(current.date)} ·{" "}
                {place || "Sem loja de origem"}
              </small>
              {current.sale !== null ? (
                <small>
                  Vendida por <b className="num">{money(current.sale)}</b>
                </small>
              ) : (
                !!current.listPrice && (
                  <small>
                    Anunciada por{" "}
                    <b className="num">{money(current.listPrice)}</b>
                  </small>
                )
              )}
            </span>
          </div>
          <MoneyField
            label={
              historical ? (
                <span>
                  Quanto você pagou por ela?{" "}
                  <span className="optional">(opcional)</span>
                </span>
              ) : (
                "Quanto você pagou por ela?"
              )
            }
            large
            value={value}
            onChange={setValue}
            hint={
              historical
                ? "Pode ficar em branco se você não lembra."
                : "Some o frete da compra e os reparos."
            }
          />
          <p className="or-divider" aria-hidden="true">
            ou
          </p>
          <label className={"check-card" + (historical ? " amber" : "")}>
            <input
              type="checkbox"
              checked={historical}
              onChange={(e) => setHistorical(e.target.checked)}
            />
            <span>
              <strong>Peça que eu já tinha</strong>
              <small>
                Estava com você antes de usar o app. Não conta como dinheiro que
                saiu.
              </small>
            </span>
          </label>
          {(problem || saveError) && (
            <p className="alert" role="alert">
              {problem || saveError}
            </p>
          )}
          <div className="sheet-actions">
            <button className="button primary" disabled={busy}>
              {busy
                ? "Salvando…"
                : last
                  ? "Salvar e concluir"
                  : "Salvar e ir para a próxima"}
              {!busy && !last && (
                <ArrowRight size={18} strokeWidth={2.25} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="button ghost"
              disabled={busy}
              onClick={() => {
                setResult((s) => ({ ...s, skipped: s.skipped + 1 }));
                next();
              }}
            >
              Pular esta peça
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
