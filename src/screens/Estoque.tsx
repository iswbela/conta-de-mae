import { useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import {
  type Record,
  type Store,
  daysBetween,
  groupStock,
  matches,
  money,
  profit,
  shortDate,
  signed,
  stale,
  today,
} from "../domain";
import { type Route, type StockSection } from "../navigation";
import { Hero, MoreRow, PendingList, PieceRow, Section, Tag } from "../ui";
import { days, inStock } from "../text";
// Quantas linhas cada grupo mostra antes de "Mostrar as N".
const FOR_SALE_ROWS = 5,
  PAID_ROWS = 3;
export default function Estoque({
  records,
  stores,
  section,
  go,
  onReceive,
  onSync,
}: {
  records: Record[];
  stores: Store[];
  section?: StockSection;
  go: (r: Route) => void;
  onReceive: (r: Record) => void;
  onSync: () => void;
}) {
  const [search, setSearch] = useState(""),
    [allForSale, setAllForSale] = useState(false),
    [allPaid, setAllPaid] = useState(section === "vendidas");
  const now = today();
  const all = groupStock(records);
  const found = {
    forSale: all.forSale.filter((r) => matches(r, search)),
    pending: all.pending.filter((r) => matches(r, search)),
    paid: all.paid.filter((r) => matches(r, search)),
  };
  const forSale =
    allForSale || search
      ? found.forSale
      : found.forSale.slice(0, FOR_SALE_ROWS);
  const paid = allPaid || search ? found.paid : found.paid.slice(0, PAID_ROWS);
  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView();
  }, [section]);
  const jump = (id: StockSection) =>
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  const open = (r: Record) => go({ name: "peca", id: r.id });
  const nothing = (
    <div className="card">
      <p className="empty">
        {search
          ? "Nenhuma peça encontrada."
          : "Nenhuma peça aqui por enquanto."}
      </p>
    </div>
  );
  return (
    <>
      <Hero
        title="Estoque"
        description="Todas as suas peças, de onde cada uma está."
        action={
          <button type="button" className="hero-pill" onClick={onSync}>
            <RefreshCw size={18} aria-hidden="true" />
            Enjoei
            <span className="visually-hidden">: atualizar o estoque</span>
          </button>
        }
      >
        <label className="search hero-search">
          <Search size={20} strokeWidth={2.2} aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar uma peça"
            placeholder="Buscar peça"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <nav className="hero-tiles three" aria-label="Ir para a seção">
          <button
            type="button"
            className="tile"
            onClick={() => jump("a-venda")}
          >
            <strong>{all.forSale.length}</strong>
            <span>à venda</span>
          </button>
          <button
            type="button"
            className="tile amber"
            onClick={() => jump("a-receber")}
          >
            <strong>{all.pending.length}</strong>
            <span>falta receber</span>
          </button>
          <button
            type="button"
            className="tile"
            onClick={() => jump("vendidas")}
          >
            <strong>{all.paid.length}</strong>
            <span>{all.paid.length === 1 ? "vendida" : "vendidas"}</span>
          </button>
        </nav>
      </Hero>
      <main className="screen">
        <Section
          anchor="a-receber"
          id="sec-a-receber"
          title="Falta receber"
          description="Você vendeu, mas o dinheiro ainda não chegou."
        >
          {found.pending.length ? (
            <PendingList
              records={found.pending}
              stores={stores}
              onOpen={open}
              onReceive={onReceive}
            />
          ) : (
            nothing
          )}
        </Section>
        <Section
          anchor="a-venda"
          id="sec-a-venda"
          title="À venda"
          description="Peças com você. Ao lado, o preço do anúncio."
        >
          {found.forSale.length ? (
            <div className="card">
              {forSale.map((r) => (
                <PieceRow
                  key={r.id}
                  photo={r.photos?.[0]}
                  title={r.name}
                  tag={r.reserved && <Tag tone="neutral">Reservada</Tag>}
                  detail={
                    stale(r, now) ? (
                      <span className="warn">
                        Parada há {days(daysBetween(r.date, now))}
                      </span>
                    ) : (
                      inStock(r, now)
                    )
                  }
                  end={
                    r.listPrice != null ? (
                      <strong>{money(r.listPrice)}</strong>
                    ) : (
                      <small>sem preço</small>
                    )
                  }
                  onOpen={() => open(r)}
                />
              ))}
              {forSale.length < found.forSale.length && (
                <MoreRow
                  expand
                  label={`Mostrar as ${found.forSale.length} peças`}
                  onClick={() => setAllForSale(true)}
                />
              )}
            </div>
          ) : (
            nothing
          )}
        </Section>
        <Section
          anchor="vendidas"
          id="sec-vendidas"
          title="Vendidas e pagas"
          description="Tudo certo. Ao lado, quanto cada uma deu de lucro."
        >
          {found.paid.length ? (
            <div className="card">
              {paid.map((r) => {
                const result = profit(r);
                return (
                  <PieceRow
                    key={r.id}
                    photo={r.photos?.[0]}
                    tone="neutral"
                    title={r.name}
                    detail={`Vendida ${shortDate(r.saleDate)} por ${money(r.sale!)}`}
                    end={
                      result === null ? (
                        <>
                          <strong className="muted">Sem custo</strong>
                          <small>lucro não calculado</small>
                        </>
                      ) : (
                        <>
                          <strong
                            className={result < 0 ? "negative" : "positive"}
                          >
                            {signed(result)}
                          </strong>
                          <small>
                            {result < 0 ? "de prejuízo" : "de lucro"}
                          </small>
                        </>
                      )
                    }
                    onOpen={() => open(r)}
                  />
                );
              })}
              {paid.length < found.paid.length && (
                <MoreRow
                  expand
                  label={`Mostrar as ${found.paid.length} vendidas`}
                  onClick={() => setAllPaid(true)}
                />
              )}
            </div>
          ) : (
            nothing
          )}
        </Section>
      </main>
    </>
  );
}
