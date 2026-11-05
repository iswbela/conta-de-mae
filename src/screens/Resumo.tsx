import { type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Clock,
  Settings,
} from "lucide-react";
import {
  type Movement,
  type Record,
  daysBetween,
  groupStock,
  inPeriod,
  money,
  movementLabel,
  movements,
  net,
  shortDate,
  stale,
  summarize,
  today,
} from "../domain";
import { type Route } from "../navigation";
import {
  type PeriodChoice,
  Hero,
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
export default function Resumo({
  records,
  period,
  onPeriod,
  go,
  onOpenMovement,
  banner,
}: {
  records: Record[];
  period: PeriodChoice;
  onPeriod: (p: PeriodChoice) => void;
  go: (r: Route) => void;
  onOpenMovement: (m: Movement) => void;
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
  const recent = movements(records)
    .filter((m) => inPeriod(m.date, period))
    .slice(0, 3);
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
        <div className="hero-total">
          <span>Sobrou · {describePeriod(period, now)}</span>
          <strong>{money(summary.income - summary.expense)}</strong>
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
          </div>
        </div>
      </Hero>
      <main className="screen">
        {banner}
        {(stock.pending.length > 0 || oldest) && (
          <Section
            id="sec-atencao"
            title="Precisa de atenção"
            description="Coisas para resolver hoje."
          >
            <div className="attention">
              {stock.pending.length > 0 && (
                <button
                  type="button"
                  className="attention-card amber"
                  onClick={() => go({ name: "estoque", section: "a-receber" })}
                >
                  <span className="attention-icon" aria-hidden="true">
                    <Clock size={18} strokeWidth={2.2} />
                  </span>
                  <span className="attention-text">
                    <span>Falta receber</span>
                    <strong className="num-big">{money(owed)}</strong>
                    <small>
                      de {plural(stock.pending.length, "venda", "vendas")}
                    </small>
                  </span>
                </button>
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
      </main>
    </>
  );
}
