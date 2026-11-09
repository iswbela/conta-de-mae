import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type Record } from "./domain";
import {
  type LoggedChange,
  changeActions,
  changeEvents,
  changeFields,
  changeReport,
  changeRows,
  changeText,
  changeVias,
  changedFields,
  describeChange,
  parseChange,
} from "./changeLog";
const piece: Record = {
  id: "p-1",
  name: "Vestido",
  kind: "piece",
  cost: 3590,
  date: "2026-11-02",
  origin: "",
  notes: "",
  historical: false,
  reserved: false,
  sale: null,
  fees: 0,
  saleDate: "",
  received: "",
};
describe("o que mudou numa peça", () => {
  it("vazio, ausente e lista vazia não contam como mudança", () =>
    expect(
      changedFields(piece, {
        ...piece,
        saleChannel: "",
        listingStoreIds: [],
        photos: [],
        listPrice: undefined,
      }),
    ).toEqual([]));
  it("agrupa os campos como a pessoa vê", () => {
    expect(
      changedFields(piece, {
        ...piece,
        sale: 9000,
        fees: 500,
        saleDate: "2026-11-05",
        saleStoreId: "enjoei",
      }),
    ).toEqual(["sale", "salePlace"]);
    expect(
      changedFields(piece, { ...piece, cost: null, listPrice: 12000 }),
    ).toEqual(["cost", "listPrice"]);
    expect(
      changedFields({ ...piece, cost: null }, { ...piece, cost: 0 }),
    ).toEqual(["cost"]);
  });
});
describe("entrada do registro", () => {
  it("cadastro guarda por onde a peça entrou", () => {
    expect(describeChange(undefined, piece, false, "app")).toEqual({
      action: "create",
      recordId: "p-1",
      name: "Vestido",
      via: "app",
      what: ["peca_criada"],
      fields: [],
    });
    expect(describeChange(undefined, piece, false, "link")?.via).toBe("link");
    expect(describeChange(undefined, piece, false, "enjoei")?.via).toBe(
      "enjoei",
    );
  });
  it("alteração guarda o que mudou, sem os valores", () =>
    expect(
      describeChange(piece, { ...piece, name: "Vestido azul" }, false, "app"),
    ).toEqual({
      action: "update",
      recordId: "p-1",
      name: "Vestido azul",
      via: "app",
      what: ["peca_editada"],
      fields: ["name"],
    }));
  it("exclusão guarda o nome da peça que saiu", () =>
    expect(describeChange(piece, piece, true, "app")).toMatchObject({
      action: "delete",
      name: "Vestido",
      what: ["peca_excluida"],
      fields: [],
    }));
  it("despesas e entradas avulsas não entram", () =>
    expect(
      describeChange(undefined, { ...piece, kind: "expense" }, false, "app"),
    ).toBeNull());
});
describe("frase de cada entrada", () => {
  const text = (
    before: Record | undefined,
    after: Record,
    removed = false,
    via: "app" | "link" | "enjoei" = "app",
  ) => changeText(describeChange(before, after, removed, via)!);
  it("cadastro, por caminho", () => {
    expect(text(undefined, piece)).toBe("Cadastrada pelo formulário");
    expect(text(undefined, piece, false, "link")).toBe(
      "Cadastrada por link de anúncio",
    );
    expect(text(undefined, piece, false, "enjoei")).toBe(
      "Cadastrada pela atualização do Enjoei",
    );
  });
  it("venda, recebimento e valor de compra têm nome próprio", () => {
    const sold = { ...piece, sale: 9000, saleDate: "2026-11-05" };
    expect(text(piece, sold)).toBe("Venda registrada");
    expect(text(piece, sold, false, "enjoei")).toBe(
      "Venda registrada pela atualização do Enjoei",
    );
    expect(text(sold, { ...sold, received: "2026-11-06" })).toBe(
      "Recebimento confirmado",
    );
    expect(text({ ...piece, cost: null }, piece)).toBe(
      "Valor de compra informado",
    );
  });
  it("outras alterações dizem o que mudou", () => {
    expect(text(piece, { ...piece, listPrice: 12000, notes: "ok" })).toBe(
      "Alterada: observações, preço anunciado",
    );
    expect(text(piece, { ...piece, photos: ["a"] })).toBe("Alterada: fotos");
    expect(text(piece, piece, true)).toBe("Excluída");
  });
});
describe("leitura do registro", () => {
  it("ignora entrada que não dá para entender", () => {
    expect(parseChange(null, 1)).toBeNull();
    expect(parseChange({ action: "outra", name: "x", recordId: "1" }, 1)).toBe(
      null,
    );
    expect(
      parseChange({ action: "create", name: "x", recordId: "1" }, NaN),
    ).toBe(null);
  });
  it("mantém só o que conhece", () =>
    expect(
      parseChange(
        {
          action: "update",
          name: "Vestido",
          recordId: "p-1",
          via: "outra",
          what: ["peca_editada", "tela_resumo", 3],
          fields: ["name", "valor"],
          version: "1.4.0",
          cost: 3590,
        },
        1000,
      ),
    ).toEqual({
      at: 1000,
      action: "update",
      name: "Vestido",
      recordId: "p-1",
      via: "app",
      what: ["peca_editada"],
      fields: ["name"],
      version: "1.4.0",
    }));
});
describe("resumo do registro", () => {
  const entry = (
    at: number,
    action: LoggedChange["action"],
    via: LoggedChange["via"] = "app",
  ): LoggedChange => ({
    at,
    action,
    via,
    recordId: "p-" + at,
    name: "Peça " + at,
    what: [],
    fields: [],
    version: "1.4.0",
  });
  const report = changeReport(
    [
      entry(5, "create", "enjoei"),
      entry(30, "create", "enjoei"),
      entry(10, "create"),
      entry(20, "update"),
      entry(40, "delete"),
      entry(99, "create", "link"),
    ],
    10,
    50,
  );
  it("fica só com o período, da mais nova para a mais antiga", () =>
    expect(report.items.map((c) => c.at)).toEqual([40, 30, 20, 10]));
  it("conta os cadastros por caminho, inclusive os que não aconteceram", () =>
    expect(report.created.map((c) => c.count)).toEqual([1, 0, 1]));
  it("conta alterações e exclusões", () =>
    expect([report.updated, report.deleted]).toEqual([1, 1]));
});
describe("linhas do registro", () => {
  const entry = (
    at: number,
    via: LoggedChange["via"],
    action: LoggedChange["action"] = "create",
    fields: LoggedChange["fields"] = [],
  ): LoggedChange => ({
    at,
    action,
    via,
    recordId: "p-" + at,
    name: "Peça " + at,
    what: action === "create" ? ["peca_criada"] : ["peca_editada"],
    fields,
    version: "1.4.0",
  });
  const minute = 60_000;
  const rows = changeRows([
    entry(1000, "enjoei"),
    entry(1400, "enjoei"),
    entry(1800, "enjoei"),
    entry(2000, "enjoei", "update", ["photos"]),
    entry(2400, "enjoei", "update", ["photos"]),
    entry(10 * minute, "enjoei"),
    entry(11 * minute, "app"),
    entry(11 * minute + 5, "app"),
  ]);
  it("junta o lote da atualização pelo Enjoei numa linha", () =>
    expect(rows.map((r) => [r.title, r.text])).toEqual([
      ["Peça 660005", "Cadastrada pelo formulário"],
      ["Peça 660000", "Cadastrada pelo formulário"],
      ["Peça 600000", "Cadastrada pela atualização do Enjoei"],
      ["2 peças", "Alteradas pela atualização do Enjoei: fotos"],
      ["3 peças", "Cadastradas pela atualização do Enjoei"],
    ]));
  it("a linha do lote fica com a hora da mudança mais nova", () =>
    expect(rows.map((r) => r.at)).toEqual([
      660005, 660000, 600000, 2400, 1800,
    ]));
});
describe("regras do Firestore", () => {
  // validChange só aceita os valores que conhece; se elas funcionam de fato,
  // quem confere é `npm run regras`.
  const rules = readFileSync("firestore.rules", "utf8");
  const body = rules.slice(rules.indexOf("function validChange"));
  const list = (after: string) =>
    body
      .slice(body.indexOf(after))
      .split("]")[0]
      .match(/'[a-zA-Z_]+'/g)!
      .map((k) => k.slice(1, -1));
  it("conhecem as mesmas ações, origens, eventos e informações", () => {
    expect(list("l.action in [")).toEqual([...changeActions]);
    expect(list("l.via in [")).toEqual([...changeVias]);
    expect(list("l.what.hasOnly([")).toEqual([...changeEvents]);
    expect(list("l.fields.hasOnly([")).toEqual(changeFields);
  });
  it("aceitam todas as informações de uma vez", () =>
    expect(body).toContain(`l.fields.size() <= ${changeFields.length}`));
});
