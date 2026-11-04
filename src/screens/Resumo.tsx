import { type ReactNode } from "react";
import { ChevronRight, Clock, Settings } from "lucide-react";
import {
  type Movement,
  type Record,
  type Store,
  daysBetween,
  groupStock,
  inPeriod,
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
import { type Route } from "../navigation";
import {
  type PeriodChoice,
  MoneyRow,
  PeriodButton,
  PieceRow,
  ScreenHeader,
  Section,
} from "../ui";
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
export default function Resumo({
  records,
  stores,
  period,
  onPeriod,
  go,
  onOpenMovement,
  banner,
}: {
  records: Record[];
  stores: Store[];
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
    <main className="screen">
      <ScreenHeader
        title="Resumo"
        description="Como está o seu negócio no período escolhido."
        action={
          <button
            type="button"
            className="icon-button round settings"
            aria-label="Configurações: cópia de segurança e conta"
            onClick={() => go({ name: "configuracoes" })}
          >
            <Settings size={20} aria-hidden="true" />
          </button>
        }
      />
      <PeriodButton period={period} onChange={onPeriod} />
      {banner}
      <Section
        id="sec-dinheiro"
        title="Dinheiro"
        description="Quanto entrou e saiu do seu caixa no período."
      >
        <div className="card inset">
          <div className="total-row">
            <span>
              Entrou<small>vendas recebidas e entradas avulsas</small>
            </span>
            <strong className="positive">+ {money(summary.income)}</strong>
          </div>
          <div className="total-row">
            <span>
              Saiu<small>compras de peças e despesas</small>
            </span>
            <strong>− {money(summary.expense)}</strong>
          </div>
          <div className="total-row big">
            <span>Sobrou</span>
            <strong>{money(summary.income - summary.expense)}</strong>
          </div>
        </div>
        {stock.pending.length > 0 && (
          <button
            type="button"
            className="owed-link"
            onClick={() => go({ name: "estoque", section: "a-receber" })}
          >
            <span>
              <strong>Falta receber {money(owed)}</strong>
              <small>
                de {plural(stock.pending.length, "venda", "vendas")} que ainda
                não {stock.pending.length === 1 ? "foi paga" : "foram pagas"}
              </small>
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        )}
      </Section>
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
                  shortDate(r.saleDate) +
                  (salePlace(r, stores) ? " · " + salePlace(r, stores) : "")
                }
                end={
                  <>
                    <strong>{money(r.sale!)}</strong>
                    {r.received ? (
                      <small className="ok">recebido</small>
                    ) : (
                      <small className="warn">falta receber</small>
                    )}
                  </>
                }
                onOpen={() => go({ name: "peca", id: r.id })}
              />
            ))}
          </div>
        )}
        {summary.unknown > 0 && (
          <p className="footnote">
            {plural(summary.unknown, "venda", "vendas")} sem valor de compra
            {summary.unknown === 1 ? " ficou" : " ficaram"} fora do lucro.
          </p>
        )}
        <button
          type="button"
          className="more-link"
          onClick={() => go({ name: "estoque", section: "vendidas" })}
        >
          Ver todas as vendas
        </button>
      </Section>
      <Section
        id="sec-estoque"
        title="Estoque"
        description="Peças que ainda estão com você, esperando venda."
      >
        <button
          type="button"
          className="stock-card"
          onClick={() => go({ name: "estoque" })}
        >
          <span className="stock-count">
            <span>
              <strong>{stock.forSale.length}</strong>
              {stock.forSale.length === 1 ? "peça à venda" : "peças à venda"}
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </span>
          {listed > 0 && (
            <span className="stock-sum">
              Somando os anúncios: <strong>{money(listed)}</strong>
            </span>
          )}
          {oldest && (
            <span className="stock-alert">
              <Clock size={18} aria-hidden="true" />
              <span>
                <strong>{oldest.name}</strong> está parada há{" "}
                {daysBetween(oldest.date, now)} dias
              </span>
            </span>
          )}
        </button>
      </Section>
      <Section
        id="sec-mov"
        title="Movimentações"
        description="Os últimos registros de dinheiro que entrou ou saiu."
      >
        {recent.length > 0 ? (
          <div className="card inset">
            {recent.map((m) => (
              <MoneyRow
                key={m.id}
                title={m.title}
                detail={shortDate(m.date) + " · " + movementLabel[m.type]}
                value={m.value}
                onOpen={() => onOpenMovement(m)}
              />
            ))}
          </div>
        ) : (
          <div className="card">
            <p className="empty">Nada entrou ou saiu no período.</p>
          </div>
        )}
        <button
          type="button"
          className="more-link"
          onClick={() => go({ name: "movimentacoes" })}
        >
          Ver todas as movimentações
        </button>
      </Section>
    </main>
  );
}
