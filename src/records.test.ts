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
    expect(readBackup(backup([piece])).records).toEqual([piece]));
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
  it("aceita peça sem custo, mas não lançamento avulso sem valor", () => {
    expect(() => validateRecord({ ...piece, cost: null })).not.toThrow();
    expect(() =>
      validateRecord({ ...piece, kind: "expense", cost: null }),
    ).toThrow();
  });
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
import {
  validateStore,
  assertStoreFree,
  checkStoreName,
  migrateStores,
  migratedStoreId,
} from "./records";
import { type Store, salePlace, purchasePlace } from "./domain";
const store: Store = { id: "s-1", name: "Enjoei", type: "site", notes: "" };
describe("lojas", () => {
  it("valida nome, tipo e observações", () => {
    expect(() => validateStore(store)).not.toThrow();
    expect(() => validateStore({ ...store, name: " " })).toThrow();
    expect(() => validateStore({ ...store, name: "x".repeat(81) })).toThrow();
    expect(() => validateStore({ ...store, type: "loja" })).toThrow();
    expect(() => validateStore({ ...store, notes: "x".repeat(501) })).toThrow();
    expect(() => validateStore({ ...store, extra: 1 })).toThrow();
  });
  it("não aceita nome repetido, mesmo com acento ou maiúscula", () => {
    expect(() =>
      checkStoreName({ ...store, id: "s-2", name: " enjoéi " }, [store]),
    ).toThrow();
    expect(() => checkStoreName(store, [store])).not.toThrow();
  });
  it("bloqueia a exclusão de loja em uso", () => {
    expect(() =>
      assertStoreFree(store, [{ ...piece, purchaseStoreId: "s-1" }]),
    ).toThrow();
    expect(() =>
      assertStoreFree(store, [
        { ...piece, sale: 100, saleDate: "2026-11-03", saleStoreId: "s-1" },
      ]),
    ).toThrow();
    expect(() => assertStoreFree(store, [piece])).not.toThrow();
  });
  it("rejeita vínculo de loja inválido no registro", () =>
    expect(() =>
      validateRecord({ ...piece, purchaseStoreId: "a/b" }),
    ).toThrow());
  it("guarda as lojas na cópia e lê cópias antigas", () => {
    const linked = { ...piece, purchaseStoreId: "s-1" };
    expect(readBackup(backup([linked], [store]))).toEqual({
      records: [linked],
      stores: [store],
    });
    const old = JSON.stringify({
      app: "conta-de-mae",
      version: 1,
      records: [piece],
    });
    expect(readBackup(old)).toEqual({ records: [piece], stores: [] });
  });
  it("rejeita cópia com loja inválida", () =>
    expect(() =>
      readBackup(backup([piece], [{ ...store, type: "x" as never }])),
    ).toThrow());
});
describe("migração para lojas", () => {
  const sold = createSale(piece, "70", "7", "2026-11-03", "", "Enjoei");
  const legacy = { ...sold, saleStoreId: undefined, saleStoreOther: undefined };
  it("cria uma loja por texto e vincula as peças", () => {
    const result = migrateStores(
      [legacy, { ...piece, id: "test-2", origin: "loja " }],
      [],
    );
    expect(result.stores.map((s) => s.name)).toEqual(["Loja", "Enjoei"]);
    expect(result.records[0]).toMatchObject({
      purchaseStoreId: migratedStoreId("Loja"),
      saleStoreId: migratedStoreId("Enjoei"),
    });
    expect(result.records[1].purchaseStoreId).toBe(migratedStoreId("Loja"));
  });
  it("reaproveita loja cadastrada com o mesmo nome", () => {
    const result = migrateStores([legacy], [store]);
    expect(result.stores.map((s) => s.name)).toEqual(["Loja"]);
    expect(result.records[0].saleStoreId).toBe("s-1");
  });
  it("respeita o nome livre escolhido em Outro", () =>
    expect(
      migrateStores(
        [
          {
            ...sold,
            purchaseStoreId: "",
            saleStoreId: "",
            saleStoreOther: "Feira",
          },
        ],
        [],
      ),
    ).toEqual({ stores: [], records: [] }));
  it("não mexe no que já tem vínculo nem em lançamentos avulsos", () =>
    expect(
      migrateStores(
        [
          { ...piece, purchaseStoreId: "s-1" },
          { ...piece, id: "x", kind: "expense", origin: "Correios" },
        ],
        [store],
      ),
    ).toEqual({ stores: [], records: [] }));
  it("mostra o nome atual da loja ou o texto antigo", () => {
    const renamed = [{ ...store, name: "Enjoei Brasil" }];
    expect(salePlace({ ...sold, saleStoreId: "s-1" }, renamed)).toBe(
      "Enjoei Brasil",
    );
    expect(salePlace(legacy, [])).toBe("Enjoei");
    expect(purchasePlace(piece, [])).toBe("Loja");
  });
});
describe("anúncio", () => {
  it("aceita preço anunciado e lugares de anúncio", () => {
    expect(() =>
      validateRecord({ ...piece, listPrice: 13990, listingStoreIds: ["s-1"] }),
    ).not.toThrow();
    expect(() => validateRecord({ ...piece, listPrice: null })).not.toThrow();
  });
  it("rejeita preço anunciado fracionário ou negativo", () => {
    expect(() => validateRecord({ ...piece, listPrice: 1.5 })).toThrow();
    expect(() => validateRecord({ ...piece, listPrice: -1 })).toThrow();
  });
  it("rejeita lista de anúncio inválida", () => {
    expect(() =>
      validateRecord({ ...piece, listingStoreIds: "s-1" as never }),
    ).toThrow();
    expect(() =>
      validateRecord({
        ...piece,
        listingStoreIds: Array.from({ length: 21 }, (_, i) => "s" + i),
      }),
    ).toThrow();
  });
  it("loja de anúncio conta como uso", () =>
    expect(() =>
      assertStoreFree(store, [{ ...piece, listingStoreIds: ["s-1"] }]),
    ).toThrow());
  it("preço anunciado não gera movimentação", () =>
    expect(movements([{ ...piece, listPrice: 9990 }])).toHaveLength(1));
});
import {
  type PhotoStore,
  enjoeiPhotoRef,
  fitSize,
  photoPath,
  removePhotos,
  MAX_PHOTOS,
} from "./photos";
describe("fotos", () => {
  it("aceita até quatro caminhos de foto", () => {
    const photos = ["users/u1/photos/test-1/a.jpg", "demo/test-1/b.jpg"];
    expect(() => validateRecord({ ...piece, photos })).not.toThrow();
    expect(MAX_PHOTOS).toBe(4);
    expect(() =>
      validateRecord({ ...piece, photos: Array(5).fill(photos[0]) }),
    ).toThrow();
    expect(() =>
      validateRecord({ ...piece, photos: ["https://exemplo.com/a.jpg"] }),
    ).toThrow();
  });
  it("reduz o lado maior a 1280 px sem ampliar", () => {
    expect(fitSize(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(fitSize(900, 1600)).toEqual({ width: 720, height: 1280 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
  it("guarda fotos da conta real na pasta da usuária", () => {
    expect(photoPath("u1", "test-1")).toMatch(
      /^users\/u1\/photos\/test-1\/[a-f0-9-]+\.jpg$/,
    );
    expect(photoPath(null, "test-1")).toMatch(/^demo\/test-1\//);
  });
  it("foto do Enjoei vira referência válida, sem cópia no Storage", () => {
    const ref = enjoeiPhotoRef(
      "https://photos.enjoei.com.br/tenis-jordan-113952112/1200xN/czM6Ly9wa",
    );
    expect(ref).toBe("enjoei/tenis-jordan-113952112/1200xN/czM6Ly9wa");
    expect(() => validateRecord({ ...piece, photos: [ref!] })).not.toThrow();
    expect(enjoeiPhotoRef("https://exemplo.com/a.jpg")).toBeNull();
    expect(
      enjoeiPhotoRef("https://photos.enjoei.com.br/a/1200xN/b?c=d"),
    ).toBeNull();
  });
  it("apagar fotos não alcança as que estão no Enjoei", async () => {
    const removed: string[] = [];
    const store = {
      remove: async (path: string) => void removed.push(path),
    } as PhotoStore;
    await removePhotos(store, ["enjoei/a/1200xN/b", "users/u1/photos/x/y.jpg"]);
    expect(removed).toEqual(["users/u1/photos/x/y.jpg"]);
  });
});
import { validateProfile } from "./records";
describe("perfil", () => {
  it("aceita o lembrete desativado", () => {
    expect(() =>
      validateProfile({ enjoei: "", costReminderOff: true }),
    ).not.toThrow();
    expect(() => validateProfile({ enjoei: "loja" })).not.toThrow();
    expect(() =>
      validateProfile({
        enjoei: "loja",
        costReminderOff: true,
        stockReminderOff: true,
      }),
    ).not.toThrow();
  });
  it("rejeita valores estranhos no lembrete", () => {
    expect(() =>
      validateProfile({ enjoei: "", costReminderOff: "sim" }),
    ).toThrow();
    expect(() =>
      validateProfile({ enjoei: "", stockReminderOff: 1 }),
    ).toThrow();
    expect(() => validateProfile({ enjoei: "", outro: true })).toThrow();
  });
});
