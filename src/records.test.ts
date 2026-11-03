import { describe, it, expect } from "vitest";
import { type Record, movements } from "./domain";
import {
  validateRecord,
  parseRecords,
  changeRecords,
  backup,
  readBackup,
  createSale,
  validDate,
  sameRecord,
} from "./records";
const piece: Record = {
  id: "test-1",
  name: "Peça",
  kind: "piece",
  cost: 3590,
  date: "2026-11-02",
  origin: "Loja",
  notes: "",
  historical: false,
  reserved: false,
  sale: null,
  fees: 0,
  saleDate: "",
  received: "",
};
describe("integridade dos registros", () => {
  it("restaura uma cópia completa", () =>
    expect(readBackup(backup([piece]))).toEqual([piece]));
  it("rejeita identificações duplicadas", () =>
    expect(() => parseRecords(JSON.stringify([piece, piece]))).toThrow());
  it("rejeita dados incompletos", () =>
    expect(() => parseRecords('[{"name":"x"}]')).toThrow());
  it("não aceita datas inexistentes", () => {
    expect(validDate("2026-02-30")).toBe(false);
    expect(validDate("2028-02-29")).toBe(true);
  });
  it("rejeita recebimento anterior à venda", () =>
    expect(() =>
      createSale(piece, "70", "7", "2026-11-03", "2026-11-02", "Enjoei"),
    ).toThrow());
  it("preserva origem e guarda canal separado", () => {
    const sale = createSale(piece, "70", "7", "2026-11-03", "", "Enjoei");
    expect(sale.origin).toBe("Loja");
    expect(sale.saleChannel).toBe("Enjoei");
  });
  it("impede sobrescrita de alterações de outra aba", () =>
    expect(() =>
      changeRecords(
        [{ ...piece, name: "Alterada" }],
        { ...piece, cost: 5000 },
        piece,
      ),
    ).toThrow());
  it("preserva registros novos de outras abas", () =>
    expect(
      changeRecords(
        [piece, { ...piece, id: "test-2" }],
        { ...piece, cost: 5000 },
        piece,
      ),
    ).toHaveLength(2));
  it("não aceita registro apagado em outra aba", () =>
    expect(() => changeRecords([], { ...piece, cost: 5000 }, piece)).toThrow());
  it("rejeita cópia de outro aplicativo", () =>
    expect(() =>
      readBackup('{"app":"other","version":1,"records":[]}'),
    ).toThrow());
  it("rejeita valores fracionários em centavos", () =>
    expect(() => validateRecord({ ...piece, cost: 1.5 })).toThrow());
  it("desfazer venda mantém apenas a compra", () => {
    const sale = createSale(
      piece,
      "70",
      "7",
      "2026-11-03",
      "2026-11-03",
      "Enjoei",
    );
    const reverted = {
      ...sale,
      sale: null,
      fees: 0,
      saleDate: "",
      received: "",
    };
    validateRecord(reverted);
    expect(movements([reverted])).toHaveLength(1);
  });
});
describe("comparação de registros", () => {
  it("ignora a ordem dos campos vinda do Firestore", () => {
    const reordered = Object.fromEntries(Object.entries(piece).reverse());
    expect(sameRecord(reordered, piece)).toBe(true);
  });
  it("trata campos indefinidos como ausentes", () =>
    expect(sameRecord({ ...piece, saleChannel: undefined }, piece)).toBe(true));
  it("detecta alteração e registro inexistente", () => {
    expect(sameRecord({ ...piece, cost: 1 }, piece)).toBe(false);
    expect(sameRecord(undefined, piece)).toBe(false);
    expect(sameRecord(undefined, undefined)).toBe(true);
  });
});
