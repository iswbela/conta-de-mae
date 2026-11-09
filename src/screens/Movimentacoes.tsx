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
  shortDate,
  summarize,
  today,
} from "../domain";
import { type Route } from "../navigation";
import { track } from "../usage";
import {
  type PeriodChoice,
  Hero,
  InfoNote,
  MoneyRow,
  PendingList,
  PeriodChips,
  Section,
  Segmented,
} from "../ui";
const short = (month: string) => {
  const name = monthName(month);
  return name[0].toUpperCase() + name.slice(1, 3);
};
// Valores em reais inteiros, como nos números da faixa e embaixo das barras.
const reais = (n: number) =>
  Math.round(Math.abs(n) / 100).toLocaleString("pt-BR");
const balance = (n: number) => (n < 0 ? "−" : "+") + reais(n);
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
  const left = summary.income - summary.expense;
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
    <>
      <Hero
        title="Movimentações"
        description="Todo o dinheiro que entrou e saiu."
        action={
          <button
            type="button"
            className="hero-icon"
            aria-label="Exportar movimentações em CSV"
            onClick={() => {
              track("exportacao");
              downloadCsv(
                exportMovements(records, scope),
                `conta-de-mae-movimentacoes-${now}.csv`,
              );
            }}
          >
            <Download size={20} strokeWidth={2.2} aria-hidden="true" />
          </button>
        }
      >
        <PeriodChips
          period={period}
          onChange={(p) => {
            setMonth(null);
            onPeriod(p);
          }}
        />
        <dl className="hero-tiles three">
          <div className="tile">
            <dt>Entrou</dt>
            <dd>R$ {reais(summary.income)}</dd>
          </div>
          <div className="tile">
            <dt className="out">Saiu</dt>
            <dd>R$ {reais(summary.expense)}</dd>
          </div>
          <div className="tile light">
            <dt>Sobrou</dt>
            <dd>
              {left < 0 ? "− " : ""}R$ {reais(left)}
            </dd>
          </div>
        </dl>
      </Hero>
      <main className="screen columns side-first">
        <div className="col side">
          <Section
            id="sec-mes"
            title="Mês a mês"
            description="Toque num mês para ver só ele no histórico."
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
                      onClick={() =>
                        setMonth(month === m.month ? null : m.month)
                      }
                    >
                      <span className="bars" aria-hidden="true">
                        <span
                          className="in"
                          style={{ height: Math.round((m.income / top) * 112) }}
                        />
                        <span
                          className="out"
                          style={{
                            height: Math.round((m.expense / top) * 112),
                          }}
                        />
                      </span>
                      <span className="month-name">{short(m.month)}</span>
                      <span
                        className={
                          "month-balance " +
                          (m.balance < 0 ? "negative" : "positive")
                        }
                      >
                        {balance(m.balance)}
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
                ? `Os ${money(spent)} que saíram ${
                    period.preset === "month" || period.preset === "lastMonth"
                      ? "em " + monthName(period.start)
                      : period.preset === "all"
                        ? "desde o início"
                        : period.preset === "90days"
                          ? "nos últimos 90 dias"
                          : "no período"
                  }.`
                : "Nada saiu no período."
            }
          >
            {spent > 0 && (
              <div className="card split-card">
                <div className="split-bar" aria-hidden="true">
                  {split.purchases > 0 && (
                    <span
                      className="purchases"
                      style={{ flex: split.purchases }}
                    />
                  )}
                  {split.expenses > 0 && (
                    <span
                      className="expenses"
                      style={{ flex: split.expenses }}
                    />
                  )}
                </div>
                <dl className="split">
                  <div>
                    <i className="purchases" aria-hidden="true" />
                    <dt>Compras de peças</dt>
                    <dd>{money(split.purchases)}</dd>
                    <dd className="percent">{percent(split.purchases)}%</dd>
                  </div>
                  <div>
                    <i className="expenses" aria-hidden="true" />
                    <dt>Despesas avulsas</dt>
                    <dd>{money(split.expenses)}</dd>
                    <dd className="percent">{percent(split.expenses)}%</dd>
                  </div>
                </dl>
              </div>
            )}
          </Section>
          {pending.length > 0 && (
            <Section
              id="sec-receber"
              title="Falta receber"
              description="Vendas que ainda não viraram dinheiro."
            >
              <PendingList
                records={pending}
                stores={stores}
                onOpen={(r) => go({ name: "peca", id: r.id })}
                onReceive={onReceive}
              />
            </Section>
          )}
        </div>
        <div className="col">
          <Section
            id="sec-hist"
            title="Histórico"
            description="Tudo o que você anotou, do mais novo ao mais antigo."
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
                        {monthName(key)} de {key.slice(0, 4)}
                      </h3>
                      <span>
                        {rows.length}{" "}
                        {rows.length === 1 ? "registro" : "registros"}
                      </span>
                    </div>
                    <div className="card">
                      {rows.map((m) => (
                        <MoneyRow
                          key={m.id}
                          title={m.title}
                          detail={
                            movementLabel[m.type] + " · " + shortDate(m.date)
                          }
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
          <InfoNote>
            Estes valores são só o que você anotou aqui. Não são o saldo do
            banco.
          </InfoNote>
        </div>
      </main>
    </>
  );
}
