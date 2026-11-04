import { useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import {
  type Record,
  type Store,
  daysBetween,
  groupStock,
  matches,
  money,
  net,
  salePlace,
  profit,
  shortDate,
  signed,
  stale,
  today,
} from "../domain";
import { type Route, type StockSection } from "../navigation";
import { PieceRow, ScreenHeader, Section, Tag } from "../ui";
import { ago, days, inStock } from "../text";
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
  const [search, setSearch] = useState("");
  const now = today();
  const all = groupStock(records);
  const found = {
    forSale: all.forSale.filter((r) => matches(r, search)),
    pending: all.pending.filter((r) => matches(r, search)),
    paid: all.paid.filter((r) => matches(r, search)),
  };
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
    <main className="screen stock">
      <ScreenHeader
        title="Estoque"
        description="Todas as peças que você comprou para revender, separadas pelo momento em que cada uma está."
      />
      <button
        type="button"
        className="pill-button sync-button"
        onClick={onSync}
      >
        <RefreshCw size={18} aria-hidden="true" />
        Atualizar do Enjoei
      </button>
      <nav className="counters" aria-label="Ir para a seção">
        <button type="button" onClick={() => jump("a-venda")}>
          <strong>{all.forSale.length}</strong>
          <span>à venda</span>
        </button>
        <button
          type="button"
          className="amber"
          onClick={() => jump("a-receber")}
        >
          <strong>{all.pending.length}</strong>
          <span>falta receber</span>
        </button>
        <button type="button" onClick={() => jump("vendidas")}>
          <strong>{all.paid.length}</strong>
          <span>vendidas</span>
        </button>
      </nav>
      <label className="search">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          aria-label="Buscar uma peça"
          placeholder="Buscar peça"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <Section
        anchor="a-venda"
        id="sec-a-venda"
        title="À venda"
        description="Peças que ainda estão com você. Ao lado, o preço do anúncio."
      >
        {found.forSale.length ? (
          <div className="card">
            {found.forSale.map((r) => (
              <PieceRow
                key={r.id}
                photo={r.photos?.[0]}
                title={r.name}
                tag={r.reserved && <Tag tone="amber">Reservada</Tag>}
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
                    <>
                      <strong>{money(r.listPrice)}</strong>
                      <small>anunciado</small>
                    </>
                  ) : (
                    <small>sem preço</small>
                  )
                }
                onOpen={() => open(r)}
              />
            ))}
          </div>
        ) : (
          nothing
        )}
      </Section>
      <Section
        anchor="a-receber"
        id="sec-a-receber"
        title="Vendidas, falta receber"
        description="Você já vendeu, mas o dinheiro ainda não chegou. Toque em “Recebi” quando cair."
      >
        {found.pending.length ? (
          <div className="card amber">
            {found.pending.map((r) => (
              <PieceRow
                key={r.id}
                photo={r.photos?.[0]}
                tone="amber"
                title={r.name}
                detail={
                  <>
                    <strong>{money(net(r))}</strong>
                    {salePlace(r, stores)
                      ? " · " + salePlace(r, stores)
                      : ""} · {ago(r.saleDate, now)}
                  </>
                }
                onOpen={() => open(r)}
                action={
                  <button
                    type="button"
                    className="button small"
                    aria-label={`Recebi o dinheiro de ${r.name}`}
                    onClick={() => onReceive(r)}
                  >
                    Recebi
                  </button>
                }
              />
            ))}
          </div>
        ) : (
          nothing
        )}
      </Section>
      <Section
        anchor="vendidas"
        id="sec-vendidas"
        title="Vendidas e pagas"
        description="Vendas concluídas. Ao lado, quanto cada uma deu de lucro."
      >
        {found.paid.length ? (
          <div className="card">
            {found.paid.map((r) => {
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
                        <span className="row-sub">Sem custo</span>
                        <small>lucro não calculado</small>
                      </>
                    ) : (
                      <>
                        <strong
                          className={result < 0 ? "negative" : "positive"}
                        >
                          {signed(result)}
                        </strong>
                        <small>{result < 0 ? "de prejuízo" : "de lucro"}</small>
                      </>
                    )
                  }
                  onOpen={() => open(r)}
                />
              );
            })}
          </div>
        ) : (
          nothing
        )}
      </Section>
    </main>
  );
}
