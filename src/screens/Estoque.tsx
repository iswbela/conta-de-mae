import { useEffect, useState } from "react";
import {
  ArrowUpDown,
  Bell,
  Check,
  ChevronDown,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
} from "lucide-react";
import Dialog from "../Dialog";
import {
  type Record,
  type StockOrder,
  type Store,
  daysBetween,
  groupStock,
  matches,
  missingCost,
  money,
  net,
  profit,
  shortDate,
  signed,
  sortStock,
  stale,
  stockOrders,
  today,
} from "../domain";
import { type Route, type StockSection } from "../navigation";
import {
  GridCard,
  Hero,
  MissingCostCard,
  PendingList,
  PieceRow,
  Section,
  Tag,
} from "../ui";
import { days, inStock } from "../text";
import { track } from "../usage";
type StockTab = "venda" | "vendidas";
type StockView = "lista" | "grade";
const views: StockView[] = ["lista", "grade"];
// Rótulo no botão e explicação no painel de cada ordem, por lista.
const orderText: {
  [t in StockTab]: { [o in StockOrder]: [string, string?] };
} = {
  venda: {
    recentes: ["Mais recentes", "As que entraram por último no estoque"],
    antigas: ["Mais antigas", "As que estão há mais tempo com você"],
    maior: ["Maior preço", "Pelo preço do anúncio"],
    menor: ["Menor preço", "Pelo preço do anúncio"],
    nome: ["Nome (A–Z)"],
  },
  vendidas: {
    recentes: ["Mais recentes", "As vendidas por último"],
    antigas: ["Mais antigas", "As vendidas há mais tempo"],
    maior: ["Maior lucro", "As que deram mais lucro"],
    menor: ["Menor lucro", "As que deram menos lucro"],
    nome: ["Nome (A–Z)"],
  },
};
// Preferência de exibição guardada só neste aparelho.
function usePreference<T extends string>(
  key: string,
  fallback: T,
  allowed: readonly T[],
) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key) as T | null;
      return saved && allowed.includes(saved) ? saved : fallback;
    } catch {
      return fallback;
    }
  });
  const save = (next: T) => {
    setValue(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // Sem armazenamento, a escolha vale até sair da tela.
    }
  };
  return [value, save] as const;
}
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
export default function Estoque({
  records,
  stores,
  section,
  go,
  onReceive,
  onSync,
  onReviewCosts,
}: {
  records: Record[];
  stores: Store[];
  section?: StockSection;
  go: (r: Route) => void;
  onReceive: (r: Record) => void;
  onSync: () => void;
  onReviewCosts: () => void;
}) {
  const [search, setSearch] = useState(""),
    [tab, setTab] = useState<StockTab>(
      section === "vendidas" ? "vendidas" : "venda",
    ),
    [owedOpen, setOwedOpen] = useState(section === "a-receber"),
    [sortOpen, setSortOpen] = useState(false),
    [view, setView] = usePreference<StockView>("estoque:vista", "lista", views),
    [orderVenda, setOrderVenda] = usePreference<StockOrder>(
      "estoque:ordem:venda",
      "recentes",
      stockOrders,
    ),
    [orderVendidas, setOrderVendidas] = usePreference<StockOrder>(
      "estoque:ordem:vendidas",
      "recentes",
      stockOrders,
    );
  useEffect(() => {
    if (section === "a-receber") setOwedOpen(true);
    else if (section) setTab(section === "vendidas" ? "vendidas" : "venda");
  }, [section]);
  const now = today();
  const all = groupStock(records);
  const sold = tab === "vendidas";
  const order = sold ? orderVendidas : orderVenda;
  const list = sortStock(
    (sold ? all.paid : all.forSale).filter((r) => matches(r, search)),
    order,
    sold,
  );
  const owed = all.pending.reduce((sum, r) => sum + net(r), 0);
  const noCost = missingCost(records).length;
  const open = (r: Record) => go({ name: "peca", id: r.id });
  const choose = (o: StockOrder) => {
    (sold ? setOrderVendidas : setOrderVenda)(o);
    setSortOpen(false);
  };
  const tags = (r: Record) => (
    <>
      {r.reserved && <Tag tone="neutral">Reservada</Tag>}
      {!r.historical && r.cost === null && <Tag tone="amber">Sem custo</Tag>}
    </>
  );
  const price = (r: Record) =>
    r.listPrice != null ? (
      <strong>{money(r.listPrice)}</strong>
    ) : (
      <small>sem preço</small>
    );
  const result = (r: Record, short = false) => {
    const value = profit(r);
    if (value === null)
      return (
        <>
          <strong className="muted">Sem custo</strong>
          <small>{short ? "sem lucro" : "lucro não calculado"}</small>
        </>
      );
    return (
      <>
        <strong className={value < 0 ? "negative" : "positive"}>
          {signed(value)}
        </strong>
        <small>
          {short
            ? value < 0
              ? "prejuízo"
              : "lucro"
            : value < 0
              ? "de prejuízo"
              : "de lucro"}
        </small>
      </>
    );
  };
  const age = (r: Record, short = false) => {
    const n = daysBetween(r.date, now);
    if (stale(r, now)) return <span className="warn">Parada há {days(n)}</span>;
    if (!short) return inStock(r, now);
    return n <= 0 ? "Entrou hoje" : `Há ${days(n)}`;
  };
  const items = list.map((r) =>
    view === "grade" ? (
      <GridCard
        key={r.id}
        photo={r.photos?.[0]}
        tone={sold ? "neutral" : "sage"}
        title={r.name}
        tag={!sold && r.reserved && <span className="grid-tag">Reservada</span>}
        value={sold ? result(r, true) : price(r)}
        detail={sold ? `Vendida ${shortDate(r.saleDate)}` : age(r, true)}
        onOpen={() => open(r)}
      />
    ) : sold ? (
      <PieceRow
        key={r.id}
        photo={r.photos?.[0]}
        tone="neutral"
        title={r.name}
        detail={`Vendida ${shortDate(r.saleDate)} por ${money(r.sale!)}`}
        end={result(r)}
        onOpen={() => open(r)}
      />
    ) : (
      <PieceRow
        key={r.id}
        photo={r.photos?.[0]}
        title={r.name}
        tag={tags(r)}
        detail={age(r)}
        end={price(r)}
        onOpen={() => open(r)}
      />
    ),
  );
  return (
    <>
      <Hero
        title="Estoque"
        description="Todas as suas peças, de onde cada uma está."
        action={
          <div className="hero-actions">
            {all.pending.length > 0 && (
              <button
                type="button"
                className="hero-icon alert"
                aria-haspopup="dialog"
                onClick={() => setOwedOpen(true)}
              >
                <Bell size={22} strokeWidth={2} aria-hidden="true" />
                <span className="badge" aria-hidden="true">
                  {all.pending.length}
                </span>
                <span className="visually-hidden">
                  Falta receber: {plural(all.pending.length, "venda", "vendas")}
                </span>
              </button>
            )}
            <button type="button" className="hero-pill" onClick={onSync}>
              <RefreshCw size={18} aria-hidden="true" />
              Enjoei
              <span className="visually-hidden">: atualizar o estoque</span>
            </button>
          </div>
        }
      >
        <div className="hero-row">
          <label className="search hero-search">
            <Search size={20} strokeWidth={2.2} aria-hidden="true" />
            <input
              type="search"
              aria-label="Buscar uma peça"
              placeholder="Buscar peça"
              value={search}
              onChange={(e) => {
                // Uma busca conta ao começar a digitar, não a cada letra.
                if (!search && e.target.value) track("busca");
                setSearch(e.target.value);
              }}
            />
          </label>
          <div className="hero-switch" role="group" aria-label="Mostrar">
            <button
              type="button"
              aria-pressed={!sold}
              onClick={() => setTab("venda")}
            >
              À venda <span className="count">{all.forSale.length}</span>
            </button>
            <button
              type="button"
              aria-pressed={sold}
              onClick={() => setTab("vendidas")}
            >
              Vendidas <span className="count">{all.paid.length}</span>
            </button>
          </div>
        </div>
      </Hero>
      <main className="screen">
        {noCost > 0 && (
          <MissingCostCard count={noCost} onOpen={onReviewCosts} />
        )}
        <Section
          id="sec-estoque"
          title={sold ? "Vendidas e pagas" : "À venda"}
          description={
            sold
              ? "Tudo certo. Com quanto cada uma deu de lucro."
              : "Peças com você, com o preço do anúncio."
          }
        >
          <div className="list-tools">
            <button
              type="button"
              className="tool-button"
              aria-haspopup="dialog"
              onClick={() => setSortOpen(true)}
            >
              <ArrowUpDown size={18} strokeWidth={2.2} aria-hidden="true" />
              <span className="visually-hidden">Ordenar por: </span>
              {orderText[tab][order][0]}
              <ChevronDown
                size={16}
                strokeWidth={2.4}
                className="muted"
                aria-hidden="true"
              />
            </button>
            <div className="view-toggle" role="group" aria-label="Visualização">
              <button
                type="button"
                aria-label="Ver em lista"
                aria-pressed={view === "lista"}
                onClick={() => setView("lista")}
              >
                <List size={20} strokeWidth={2.2} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Ver em grade"
                aria-pressed={view === "grade"}
                onClick={() => setView("grade")}
              >
                <LayoutGrid size={20} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          </div>
          {!list.length ? (
            <div className="card">
              <p className="empty">
                {search
                  ? "Nenhuma peça encontrada."
                  : "Nenhuma peça aqui por enquanto."}
              </p>
            </div>
          ) : view === "grade" ? (
            <div className="piece-grid">{items}</div>
          ) : (
            <div className="card">{items}</div>
          )}
        </Section>
      </main>
      {sortOpen && (
        <Dialog title="Ordenar" onClose={() => setSortOpen(false)}>
          <div className="card">
            {stockOrders.map((o) => {
              const on = o === order;
              const [label, hint] = orderText[tab][o];
              return (
                <button
                  key={o}
                  type="button"
                  className={"choice" + (on ? " on" : "")}
                  aria-pressed={on}
                  onClick={() => choose(o)}
                >
                  <span className="row-main">
                    <span className="row-title">{label}</span>
                    {hint && <span className="row-sub small">{hint}</span>}
                  </span>
                  {on && (
                    <Check size={20} strokeWidth={2.75} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </Dialog>
      )}
      {owedOpen && (
        <Dialog
          title="Falta receber"
          description="Você vendeu, mas o dinheiro ainda não chegou."
          onClose={() => setOwedOpen(false)}
        >
          {all.pending.length ? (
            <>
              <div className="owed-total">
                <span>
                  {plural(all.pending.length, "venda", "vendas")} a caminho
                </span>
                <strong>{money(owed)}</strong>
              </div>
              <PendingList
                records={all.pending}
                stores={stores}
                onOpen={(r) => {
                  setOwedOpen(false);
                  open(r);
                }}
                onReceive={onReceive}
              />
              <p className="footnote">
                Ao tocar em Recebi, o valor passa a contar em “Entrou”.
              </p>
            </>
          ) : (
            <div className="card">
              <p className="empty">Tudo recebido. Nada falta receber.</p>
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}
