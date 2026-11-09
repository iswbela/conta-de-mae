import { describe, it, expect } from "vitest";
import {
  cents,
  profit,
  movements,
  missingCost,
  reviewDue,
  type Record,
} from "./domain";
const piece: Record = {
  id: "1",
  name: "Vestido",
  kind: "piece",
  cost: 3000,
  date: "2026-11-01",
  origin: "",
  notes: "",
  historical: false,
  reserved: false,
  sale: 6000,
  fees: 500,
  saleDate: "2026-11-02",
  received: "",
};
describe("financeiro", () => {
  it("usa centavos", () => expect(cents("12,34")).toBe(1234));
  it("rejeita precisão inválida", () => expect(() => cents("1,123")).toThrow());
  it("desconta custos e taxas", () => expect(profit(piece)).toBe(2500));
  it("não inventa custo desconhecido", () =>
    expect(profit({ ...piece, cost: null })).toBeNull());
  it("não recebe uma venda pendente", () =>
    expect(movements([piece]).length).toBe(1));
  it("recebe uma única vez", () =>
    expect(
      movements([{ ...piece, received: "2026-11-03" }]).reduce(
        (s, r) => s + r.value,
        0,
      ),
    ).toBe(2500));
  it("estoque antigo não gera saída", () =>
    expect(movements([{ ...piece, historical: true }])).toEqual([]));
  it("desfazer venda remove recebimento", () =>
    expect(
      movements([{ ...piece, sale: null, received: "2026-11-03" }]).length,
    ).toBe(1));
});
import { summarize, csv, exportMovements } from "./domain";
describe("períodos e exportação", () => {
  it("separa resultado da venda e recebimento em meses diferentes", () => {
    const r = { ...piece, received: "2026-12-03" };
    const nov = summarize([r], { start: "2026-11-01", end: "2026-11-30" });
    expect(nov.income).toBe(0);
    expect(nov.profit).toBe(2500);
    expect(
      summarize([r], { start: "2026-12-01", end: "2026-12-31" }).income,
    ).toBe(5500);
  });
  it("inclui datas limite", () =>
    expect(
      summarize([piece], { start: "2026-11-01", end: "2026-11-01" }).expense,
    ).toBe(3000));
  it("informa vendas com custo desconhecido", () =>
    expect(
      summarize([{ ...piece, cost: null }], { start: "", end: "" }).unknown,
    ).toBe(1));
  it("protege CSV de fórmulas e escapa aspas", () => {
    expect(csv([["=1+1", 'Peça "azul"']])).toContain("'=1+1");
    expect(csv([['Peça "azul"']])).toContain('""azul""');
  });
  it("exporta somente movimentações do período", () =>
    expect(
      exportMovements([piece], { start: "2026-12-01", end: "" }),
    ).not.toContain("Vestido"));
  it("rejeita valores fora do limite seguro", () =>
    expect(() => cents("9999999999999999999")).toThrow());
  it("preserva centavos sem arredondar frações extras", () =>
    expect(cents("0,29")).toBe(29));
});
import {
  monthlyTotals,
  expenseSplit,
  groupStock,
  daysBetween,
  stale,
  STALE_DAYS,
  addMonths,
  presetPeriod,
  matches,
  sortStock,
} from "./domain";
const expense: Record = {
  ...piece,
  id: "2",
  name: "Embalagens",
  kind: "expense",
  cost: 1000,
  date: "2026-10-20",
  sale: null,
  fees: 0,
  saleDate: "",
};
describe("mês a mês", () => {
  const sold = { ...piece, received: "2026-11-03" };
  const months = monthlyTotals([sold, expense], "2026-11");
  it("traz seis meses terminando no mês pedido", () => {
    expect(months.map((m) => m.month)).toEqual([
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
    ]);
  });
  it("soma entradas, saídas e saldo de cada mês", () => {
    expect(months[5]).toEqual({
      month: "2026-11",
      income: 5500,
      expense: 3000,
      balance: 2500,
    });
    expect(months[4]).toMatchObject({ income: 0, expense: 1000 });
  });
  it("atravessa a virada do ano", () => {
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2025-12", 1)).toBe("2026-01");
  });
});
describe("para onde foi o que saiu", () => {
  it("separa compras de peças e despesas avulsas", () =>
    expect(expenseSplit([piece, expense], { start: "", end: "" })).toEqual({
      purchases: 3000,
      expenses: 1000,
    }));
  it("respeita o período", () =>
    expect(
      expenseSplit([piece, expense], { start: "2026-11-01", end: "" }),
    ).toEqual({ purchases: 3000, expenses: 0 }));
  it("ignora entradas avulsas e estoque antigo", () =>
    expect(
      expenseSplit(
        [
          { ...expense, kind: "income" },
          { ...piece, historical: true },
        ],
        { start: "", end: "" },
      ),
    ).toEqual({ purchases: 0, expenses: 0 }));
});
describe("agrupamento do estoque", () => {
  const forSale = { ...piece, id: "a", sale: null, fees: 0, saleDate: "" };
  const older = { ...forSale, id: "b", date: "2026-09-01" };
  const pending = { ...piece, id: "c" };
  const paid = { ...piece, id: "d", received: "2026-11-04" };
  const groups = groupStock([paid, older, expense, pending, forSale]);
  it("separa à venda, falta receber e pagas", () => {
    expect(groups.forSale.map((r) => r.id)).toEqual(["a", "b"]);
    expect(groups.pending.map((r) => r.id)).toEqual(["c"]);
    expect(groups.paid.map((r) => r.id)).toEqual(["d"]);
  });
  it("deixa lançamentos avulsos de fora", () =>
    expect(
      [...groups.forSale, ...groups.pending, ...groups.paid].some(
        (r) => r.kind !== "piece",
      ),
    ).toBe(false));
  it("busca sem acentos", () => {
    expect(matches({ ...piece, name: "Cardigã de tricô" }, "cardiga")).toBe(
      true,
    );
    expect(matches(piece, "bolsa")).toBe(false);
  });
});
describe("ordenação do estoque", () => {
  const base = { ...piece, sale: null, fees: 0, saleDate: "" };
  const forSale: Record[] = [
    { ...base, id: "a", name: "Bolsa", date: "2026-10-01", listPrice: 5000 },
    { ...base, id: "b", name: "Anel", date: "2026-11-01", listPrice: null },
    { ...base, id: "c", name: "Casaco", date: "2026-09-01", listPrice: 9000 },
  ];
  const ids = (list: Record[]) => list.map((r) => r.id);
  it("ordena peças à venda pela data e pelo preço", () => {
    expect(ids(sortStock(forSale, "recentes", false))).toEqual(["b", "a", "c"]);
    expect(ids(sortStock(forSale, "antigas", false))).toEqual(["c", "a", "b"]);
    expect(ids(sortStock(forSale, "maior", false))).toEqual(["c", "a", "b"]);
    expect(ids(sortStock(forSale, "menor", false))).toEqual(["a", "c", "b"]);
    expect(ids(sortStock(forSale, "nome", false))).toEqual(["b", "a", "c"]);
  });
  it("ordena vendidas pela data da venda e pelo lucro", () => {
    const sold: Record[] = [
      { ...piece, id: "x", saleDate: "2026-11-05", cost: 1000 },
      { ...piece, id: "y", saleDate: "2026-11-01", cost: null },
      { ...piece, id: "z", saleDate: "2026-11-03", cost: 6000 },
    ];
    expect(ids(sortStock(sold, "recentes", true))).toEqual(["x", "z", "y"]);
    expect(ids(sortStock(sold, "maior", true))).toEqual(["x", "z", "y"]);
    expect(ids(sortStock(sold, "menor", true))).toEqual(["z", "x", "y"]);
  });
  it("não altera a lista original", () => {
    sortStock(forSale, "nome", false);
    expect(ids(forSale)).toEqual(["a", "b", "c"]);
  });
});
describe("dias em estoque", () => {
  const forSale = { ...piece, sale: null, fees: 0, saleDate: "" };
  it("conta dias corridos", () => {
    expect(daysBetween("2026-10-31", "2026-11-02")).toBe(2);
    expect(daysBetween("2026-02-28", "2026-03-01")).toBe(1);
  });
  it("só marca como parada depois de 60 dias", () => {
    expect(STALE_DAYS).toBe(60);
    expect(stale(forSale, "2026-12-31")).toBe(false);
    expect(stale(forSale, "2027-01-01")).toBe(true);
  });
  it("peça vendida nunca está parada", () =>
    expect(stale(piece, "2027-06-01")).toBe(false));
});
describe("períodos prontos", () => {
  it("este mês e mês passado", () => {
    expect(presetPeriod("month", "2026-11-04")).toEqual({
      start: "2026-11-01",
      end: "2026-11-30",
    });
    expect(presetPeriod("lastMonth", "2026-03-15")).toEqual({
      start: "2026-02-01",
      end: "2026-02-28",
    });
  });
  it("90 dias incluem hoje", () =>
    expect(presetPeriod("90days", "2026-11-04")).toEqual({
      start: "2026-08-07",
      end: "2026-11-04",
    }));
  it("todo o período não tem limites", () =>
    expect(presetPeriod("all", "2026-11-04")).toEqual({ start: "", end: "" }));
});
describe("revisão de valor de compra", () => {
  const sem = { ...piece, cost: null };
  it("lista só peças sem valor e sem a marca de já tinha", () => {
    const list = missingCost([
      { ...sem, id: "a" },
      { ...sem, id: "b", historical: true },
      { ...piece, id: "c" },
      { ...sem, id: "d", kind: "expense" },
      { ...sem, id: "e", cost: 0 },
    ]);
    expect(list.map((r) => r.id)).toEqual(["a"]);
  });
  it("começa pelas mais antigas", () =>
    expect(
      missingCost([
        { ...sem, id: "novo", date: "2026-11-05" },
        { ...sem, id: "velho", date: "2026-01-02" },
      ]).map((r) => r.id),
    ).toEqual(["velho", "novo"]));
  it("avisa uma vez por dia", () => {
    expect(reviewDue(null, "2026-11-09")).toBe(true);
    expect(reviewDue("2026-11-08", "2026-11-09")).toBe(true);
    expect(reviewDue("2026-11-09", "2026-11-09")).toBe(false);
  });
});
