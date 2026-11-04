import { useState } from "react";
import { Download } from "lucide-react";
import {
  type Movement,
  type Period,
  type Record,
  type Store,
  downloadCsv,
  expenseSplit,
  exportMovements,
  groupStock,
  inPeriod,
  money,
  monthName,
  monthPeriod,
  monthlyTotals,
  movementLabel,
  movements,
  net,
  salePlace,
  shortDate,
  summarize,
  today,
} from "../domain";
import { type Route } from "../navigation";
import {
  type PeriodChoice,
  MoneyRow,
  PeriodButton,
  ScreenHeader,
  Section,
  Segmented,
} from "../ui";
import { ago } from "../text";
const short = (month: string) => {
  const name = monthName(month);
  return name[0].toUpperCase() + name.slice(1, 3);
};
// Saldo do mês em reais inteiros, como aparece embaixo das barras.
const reais = (n: number) =>
  (n < 0 ? "−" : "+") + Math.round(Math.abs(n) / 100).toLocaleString("pt-BR");
const overlaps = (month: string, period: Period) => {
  const m = monthPeriod(month);
  return (
    (!period.start || m.end >= period.start) &&
    (!period.end || m.start <= period.end)
  );
};
type Show = "all" | "in" | "out";
export default function Movimentacoes({
  records,
  stores,
  period,
  onPeriod,
  go,
  onReceive,
  onOpenMovement,
}: {
  records: Record[];
  stores: Store[];
  period: PeriodChoice;
  onPeriod: (p: PeriodChoice) => void;
  go: (r: Route) => void;
  onReceive: (r: Record) => void;
  onOpenMovement: (m: Movement) => void;
}) {
  const [month, setMonth] = useState<string | null>(null),
    [show, setShow] = useState<Show>("all");
  const now = today();
  const summary = summarize(records, period);
  const chart = monthlyTotals(records, (period.end || now).slice(0, 7));
  const top = Math.max(1, ...chart.flatMap((m) => [m.income, m.expense]));
  const split = expenseSplit(records, period);
  const spent = split.purchases + split.expenses;
  const pending = groupStock(records).pending;
  const scope = month ? monthPeriod(month) : period;
  const history = movements(records).filter(
    (m) =>
      inPeriod(m.date, scope) &&
      (show === "all" || (show === "in" ? m.value > 0 : m.value < 0)),
  );
  const byMonth = [...new Set(history.map((m) => m.date.slice(0, 7)))];
  const percent = (n: number) => Math.round((n / spent) * 100);
  return (
    <main className="screen">
      <ScreenHeader
        title="Movimentações"
        description="Todo o dinheiro que entrou ou saiu do seu caixa, do mais recente para o mais antigo."
        action={
          <button
            type="button"
            className="icon-button"
            aria-label="Exportar movimentações em CSV"
            onClick={() =>
              downloadCsv(
                exportMovements(records, scope),
                `conta-de-mae-movimentacoes-${now}.csv`,
              )
            }
          >
            <Download size={18} aria-hidden="true" />
          </button>
        }
      />
      <div className="period-block">
        <PeriodButton
          period={period}
          onChange={(p) => {
            setMonth(null);
            onPeriod(p);
          }}
        />
        <dl className="strip">
          <div>
            <dt>Entrou</dt>
            <dd className="positive">+ {money(summary.income).slice(3)}</dd>
          </div>
          <div>
            <dt>Saiu</dt>
            <dd>− {money(summary.expense).slice(3)}</dd>
          </div>
          <div className="balance">
            <dt>Sobrou</dt>
            <dd>{money(summary.income - summary.expense)}</dd>
          </div>
        </dl>
      </div>
      <Section
        id="sec-mes"
        title="Mês a mês"
        description="Quanto entrou e saiu em cada mês. Toque num mês para ver só os registros dele."
      >
        <div className="card padded">
          <div className="legend">
            <span>
              <i className="in" aria-hidden="true" />
              Entrou
            </span>
            <span>
              <i className="out" aria-hidden="true" />
              Saiu
            </span>
          </div>
          <div className="months" role="group" aria-label="Escolher mês">
            {chart.map((m) => {
              const selected = month
                ? month === m.month
                : period.preset !== "all" && overlaps(m.month, period);
              const name = monthName(m.month);
              return (
                <button
                  key={m.month}
                  type="button"
                  aria-pressed={month === m.month}
                  className={selected ? "selected" : ""}
                  aria-label={`${name[0].toUpperCase() + name.slice(1)}: entrou ${money(m.income)}, saiu ${money(m.expense)}, ${m.balance < 0 ? "faltou" : "sobrou"} ${money(Math.abs(m.balance))}`}
                  onClick={() => setMonth(month === m.month ? null : m.month)}
                >
                  <span className="bars" aria-hidden="true">
                    <span
                      className="in"
                      style={{ height: Math.round((m.income / top) * 118) }}
                    />
                    <span
                      className="out"
                      style={{ height: Math.round((m.expense / top) * 118) }}
                    />
                  </span>
                  <span className="month-name">{short(m.month)}</span>
                  <span
                    className={
                      "month-balance " +
                      (m.balance < 0 ? "negative" : "positive")
                    }
                  >
                    {reais(m.balance)}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="footnote">
            Embaixo de cada mês: quanto sobrou (+) ou faltou (−), em reais.
          </p>
        </div>
      </Section>
      <Section
        id="sec-saiu"
        title="Para onde foi o que saiu"
        description={
          spent
            ? `Divisão dos ${money(spent)} que saíram no período.`
            : "Nada saiu no período."
        }
      >
        {spent > 0 && (
          <div className="card padded">
            <div className="split-bar" aria-hidden="true">
              {split.purchases > 0 && (
                <span className="purchases" style={{ flex: split.purchases }} />
              )}
              {split.expenses > 0 && (
                <span className="expenses" style={{ flex: split.expenses }} />
              )}
            </div>
            <dl className="split">
              <div>
                <i className="purchases" aria-hidden="true" />
                <dt>Compras de peças</dt>
                <dd>
                  {money(split.purchases)}{" "}
                  <span className="muted">· {percent(split.purchases)}%</span>
                </dd>
              </div>
              <div>
                <i className="expenses" aria-hidden="true" />
                <dt>Despesas avulsas</dt>
                <dd>
                  {money(split.expenses)}{" "}
                  <span className="muted">· {percent(split.expenses)}%</span>
                </dd>
              </div>
            </dl>
          </div>
        )}
      </Section>
      {pending.length > 0 && (
        <Section
          id="sec-receber"
          title="Falta receber"
          description="Vendas feitas que ainda não viraram dinheiro. Entram na lista abaixo quando você tocar em “Recebi”."
        >
          <div className="card amber inset">
            {pending.map((r) => (
              <div className="receive-row" key={r.id}>
                <button
                  type="button"
                  className="row-main"
                  onClick={() => go({ name: "peca", id: r.id })}
                >
                  <span className="row-title">{r.name}</span>
                  <span className="row-sub">
                    <strong>{money(net(r))}</strong>
                    {salePlace(r, stores)
                      ? " · " + salePlace(r, stores)
                      : ""} · {ago(r.saleDate, now)}
                  </span>
                </button>
                <button
                  type="button"
                  className="button small"
                  aria-label={`Recebi o dinheiro de ${r.name}`}
                  onClick={() => onReceive(r)}
                >
                  Recebi
                </button>
              </div>
            ))}
          </div>
        </Section>
      )}
      <Section
        id="sec-hist"
        title="Histórico"
        description="Compras de peças, vendas recebidas, despesas e entradas avulsas."
      >
        <Segmented
          label="Mostrar"
          value={show}
          onChange={setShow}
          options={[
            { value: "all", label: "Tudo" },
            { value: "in", label: "Entradas" },
            { value: "out", label: "Saídas" },
          ]}
        />
        {month && (
          <p className="filter-note">
            Mostrando só {monthName(month)} de {month.slice(0, 4)}.{" "}
            <button type="button" onClick={() => setMonth(null)}>
              Voltar ao período
            </button>
          </p>
        )}
        {byMonth.length ? (
          byMonth.map((key) => {
            const rows = history.filter((m) => m.date.startsWith(key));
            return (
              <div className="month-group" key={key}>
                <div className="month-head">
                  <h3>
                    {monthName(key).toUpperCase()} DE {key.slice(0, 4)}
                  </h3>
                  <span>
                    {rows.length} {rows.length === 1 ? "registro" : "registros"}
                  </span>
                </div>
                <div className="card inset">
                  {rows.map((m) => (
                    <MoneyRow
                      key={m.id}
                      title={m.title}
                      detail={shortDate(m.date) + " · " + movementLabel[m.type]}
                      value={m.value}
                      onOpen={() => onOpenMovement(m)}
                    />
                  ))}
                </div>
              </div>
            );
          })
        ) : (
          <div className="card">
            <p className="empty">Nenhuma movimentação registrada.</p>
          </div>
        )}
      </Section>
      <p className="footnote">
        Estes valores mostram só o que foi registrado aqui. Não representam o
        saldo da sua conta no banco.
      </p>
    </main>
  );
}
