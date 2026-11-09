import { type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  ChevronRight,
  CircleCheck,
  Info,
  Settings,
  TriangleAlert,
} from "lucide-react";
import {
  type Movement,
  type Record,
  type Store,
  daysBetween,
  groupStock,
  inPeriod,
  missingCost,
  money,
  movementLabel,
  movements,
  net,
  salePlace,
  shortDate,
  stale,
  summarize,
  today,
} from "../domain";
import { ago } from "../text";
import { type Route } from "../navigation";
import {
  type PeriodChoice,
  Hero,
  MissingCostCard,
  MoneyRow,
  MoreRow,
  PeriodChips,
  PieceRow,
  Section,
  Thumb,
  describePeriod,
} from "../ui";
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
// Quantas vendas pendentes o card de Falta receber lista antes do botão.
const OWED_ROWS = 3;
export default function Resumo({
  records,
  stores,
  period,
  onPeriod,
  go,
  onOpenMovement,
  onReviewCosts,
  banner,
}: {
  records: Record[];
  stores: Store[];
  period: PeriodChoice;
  onPeriod: (p: PeriodChoice) => void;
  go: (r: Route) => void;
  onOpenMovement: (m: Movement) => void;
  onReviewCosts: () => void;
  banner?: ReactNode;
}) {
  const now = today();
  const summary = summarize(records, period);
  const stock = groupStock(records);
  const owed = stock.pending.reduce((s, r) => s + net(r), 0);
  const sales = records
    .filter(
      (r) =>
        r.kind === "piece" && r.sale !== null && inPeriod(r.saleDate, period),
    )
    .sort((a, b) => b.saleDate.localeCompare(a.saleDate));
  const listed = stock.forSale.reduce((s, r) => s + (r.listPrice ?? 0), 0);
  const oldest = stock.forSale
    .filter((r) => stale(r, now))
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const noCost = missingCost(records).length;
  const recent = movements(records)
    .filter((m) => inPeriod(m.date, period))
    .slice(0, 3);
  const balance = summary.income - summary.expense;
  const short = balance < 0;
  const scale = Math.max(summary.income, summary.expense);
  const bar = (value: number) => ({
    width: `${Math.round((value / scale) * 100)}%`,
  });
  // O que falta receber entra no período só se ele chega até hoje.
  const after = balance + owed;
  const insight =
    owed > 0 && (!period.end || period.end >= now)
      ? short
        ? after >= 0
          ? `Quando esse dinheiro cair, o período fica no azul: sobram ${money(after)}.`
          : `Mesmo quando esse dinheiro cair, ainda faltam ${money(-after)} no período.`
        : `Quando esse dinheiro cair, sobram ${money(after)} no período.`
      : "";
  return (
    <>
      <Hero
        title="Resumo"
        description="Como está o seu negócio no período."
        action={
          <button
            type="button"
            className="hero-icon"
            aria-label="Configurações: cópia de segurança e conta"
            onClick={() => go({ name: "configuracoes" })}
          >
            <Settings size={20} aria-hidden="true" />
          </button>
        }
      >
        <PeriodChips period={period} onChange={onPeriod} />
        <div className={"hero-total" + (short ? " short" : "")}>
          <span>
            {short ? "Faltou" : "Sobrou"} · {describePeriod(period, now)}
          </span>
          <strong>{money(Math.abs(balance))}</strong>
          {scale > 0 && (
            <span className="hero-verdict">
              {short ? (
                <TriangleAlert size={16} strokeWidth={2.4} aria-hidden="true" />
              ) : (
                <CircleCheck size={16} strokeWidth={2.4} aria-hidden="true" />
              )}
              {short
                ? `Saiu ${money(-balance)} a mais do que entrou`
                : balance > 0
                  ? "Entrou mais do que saiu"
                  : "Entrou o mesmo que saiu"}
            </span>
          )}
        </div>
        <div className="hero-tiles two">
          <div className="tile">
            <span>
              <ArrowDownLeft
                size={16}
                strokeWidth={2.4}
                color="#b9d3b3"
                aria-hidden="true"
              />
              Entrou
            </span>
            <strong>{money(summary.income)}</strong>
            {scale > 0 && (
              <div className="tile-bar" aria-hidden="true">
                <div className="in" style={bar(summary.income)} />
              </div>
            )}
          </div>
          <div className="tile">
            <span>
              <ArrowUpRight
                size={16}
                strokeWidth={2.4}
                color="#e1c79c"
                aria-hidden="true"
              />
              Saiu
            </span>
            <strong>{money(summary.expense)}</strong>
            {scale > 0 && (
              <div className="tile-bar" aria-hidden="true">
                <div className="out" style={bar(summary.expense)} />
              </div>
            )}
          </div>
        </div>
        {short && (
          <p className="hero-note">
            <Info size={16} strokeWidth={2.2} aria-hidden="true" />
            <span>
              Compras de peças e despesas contam como saída. O dinheiro das
              peças volta quando elas forem vendidas.
            </span>
          </p>
        )}
      </Hero>
      <main className="screen columns">
        {banner}
        <div className="col">
          {(stock.pending.length > 0 || oldest || noCost > 0) && (
            <Section
              id="sec-atencao"
              title="Precisa de atenção"
              description="Coisas para resolver hoje."
            >
              <div className="attention">
                {stock.pending.length > 0 && (
                  <div className="owed-card">
                    <div className="owed-head">
                      <span className="attention-icon" aria-hidden="true">
                        <Bell size={22} strokeWidth={2} />
                      </span>
                      <span className="attention-text">
                        <span>Falta receber</span>
                        <strong className="num-big">{money(owed)}</strong>
                      </span>
                      <span className="tag amber">
                        {plural(stock.pending.length, "venda", "vendas")}
                      </span>
                    </div>
                    <ul className="owed-list">
                      {stock.pending.slice(0, OWED_ROWS).map((r) => (
                        <li key={r.id}>
                          <button
                            type="button"
                            onClick={() => go({ name: "peca", id: r.id })}
                          >
                            <span className="row-main">
                              <span className="row-title">{r.name}</span>
                              <span className="row-sub">
                                {[salePlace(r, stores), ago(r.saleDate, now)]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            </span>
                            <strong>{money(net(r))}</strong>
                          </button>
                        </li>
                      ))}
                    </ul>
                    {stock.pending.length > OWED_ROWS && (
                      <p className="owed-more">
                        e mais{" "}
                        {plural(
                          stock.pending.length - OWED_ROWS,
                          "venda",
                          "vendas",
                        )}
                      </p>
                    )}
                    {insight && (
                      <p className="owed-insight">
                        {after >= 0 ? (
                          <CircleCheck
                            size={16}
                            strokeWidth={2.4}
                            aria-hidden="true"
                          />
                        ) : (
                          <Info
                            size={16}
                            strokeWidth={2.4}
                            aria-hidden="true"
                          />
                        )}
                        <span>{insight}</span>
                      </p>
                    )}
                    <button
                      type="button"
                      className="button primary"
                      onClick={() =>
                        go({ name: "estoque", section: "a-receber" })
                      }
                    >
                      Ver e marcar como recebido
                      <ChevronRight
                        size={18}
                        strokeWidth={2.4}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                )}
                {noCost > 0 && (
                  <MissingCostCard count={noCost} onOpen={onReviewCosts} />
                )}
                {oldest && (
                  <button
                    type="button"
                    className="attention-card"
                    onClick={() => go({ name: "peca", id: oldest.id })}
                  >
                    <span className="attention-thumb">
                      <Thumb photo={oldest.photos?.[0]} />
                    </span>
                    <span className="attention-text">
                      <span className="warn">
                        Parada há {daysBetween(oldest.date, now)} dias
                      </span>
                      <strong>{oldest.name}</strong>
                      <small>
                        {oldest.listPrice != null
                          ? "anunciada por " + money(oldest.listPrice)
                          : "sem preço anunciado"}
                      </small>
                    </span>
                    <ChevronRight
                      className="attention-go"
                      size={20}
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>
            </Section>
          )}
          <Section
            id="sec-vendas"
            title="Últimas vendas"
            description={
              sales.length
                ? `${plural(sales.length, "venda", "vendas")} no período, com ${money(summary.profit)} de lucro.`
                : "Nenhuma venda no período."
            }
          >
            {sales.length > 0 && (
              <div className="card">
                {sales.slice(0, 3).map((r) => (
                  <PieceRow
                    key={r.id}
                    photo={r.photos?.[0]}
                    tone="neutral"
                    title={r.name}
                    detail={
                      r.received ? (
                        shortDate(r.saleDate) + " · recebido"
                      ) : (
                        <span className="warn">
                          {shortDate(r.saleDate)} · falta receber
                        </span>
                      )
                    }
                    end={<strong>{money(r.sale!)}</strong>}
                    onOpen={() => go({ name: "peca", id: r.id })}
                  />
                ))}
                <MoreRow
                  label="Ver todas as vendas"
                  onClick={() => go({ name: "estoque", section: "vendidas" })}
                />
              </div>
            )}
            {summary.unknown > 0 && (
              <p className="footnote">
                {plural(summary.unknown, "venda", "vendas")} sem valor de compra
                {summary.unknown === 1 ? " ficou" : " ficaram"} fora do lucro.
              </p>
            )}
          </Section>
        </div>
        <div className="col side">
          <Section
            id="sec-estoque"
            title="Estoque"
            description="O que está à venda agora."
          >
            <button
              type="button"
              className="stock-card"
              onClick={() => go({ name: "estoque" })}
            >
              <span>
                <strong>{plural(stock.forSale.length, "peça", "peças")}</strong>
                <small>
                  {listed > 0
                    ? `somam ${money(listed)} anunciados`
                    : stock.forSale.length
                      ? "sem preço anunciado"
                      : "nenhuma peça à venda"}
                </small>
              </span>
              <span className="stock-go" aria-hidden="true">
                <ChevronRight size={20} strokeWidth={2.2} />
              </span>
            </button>
          </Section>
          <Section
            id="sec-mov"
            title="Movimentações"
            description="Os últimos lançamentos."
          >
            {recent.length > 0 ? (
              <div className="card">
                {recent.map((m) => (
                  <MoneyRow
                    key={m.id}
                    title={m.title}
                    detail={movementLabel[m.type] + " · " + shortDate(m.date)}
                    value={m.value}
                    onOpen={() => onOpenMovement(m)}
                  />
                ))}
                <MoreRow
                  label="Ver todas as movimentações"
                  onClick={() => go({ name: "movimentacoes" })}
                />
              </div>
            ) : (
              <div className="card">
                <p className="empty">Nada entrou ou saiu no período.</p>
              </div>
            )}
          </Section>
        </div>
      </main>
    </>
  );
}
