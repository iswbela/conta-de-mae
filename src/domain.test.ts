import { describe, it, expect } from "vitest";
import { cents, profit, movements, type Record } from "./domain";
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
