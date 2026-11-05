import { describe, it, expect } from "vitest";
import { type Record } from "./domain";
import { enjoeiHandle, parseListings } from "./importar";
import { handleImport } from "./importarServidor";
import {
  linkRecord,
  planSync,
  recordFromListing,
  unlinkRecord,
} from "./enjoeiSync";
import { createSale, parseProfile, validateRecord } from "./records";
const piece = (id: string, extra: Partial<Record> = {}): Record => ({
  id,
  name: "Peça " + id,
  kind: "piece",
  cost: 1000,
  date: "2026-10-01",
  origin: "",
  notes: "",
  historical: false,
  reserved: false,
  sale: null,
  fees: 0,
  saleDate: "",
  received: "",
  ...extra,
});
const listing = (id: string, title = "Anúncio " + id) => ({
  id,
  slug: "anuncio-" + id,
  title,
  price: 5000,
});
describe("perfil do Enjoei", () => {
  it("aceita @, nome solto e endereço completo", () => {
    for (const text of [
      "@isacisne",
      "isacisne",
      " IsaCisne ",
      "https://www.enjoei.com.br/@isacisne",
      "www.enjoei.com.br/@isacisne/",
      "enjoei.com.br/@isacisne?sid=1",
    ])
      expect(enjoeiHandle(text)).toBe("isacisne");
    expect(enjoeiHandle("@gabriel-dd8525")).toBe("gabriel-dd8525");
  });
  it("recusa o que não é perfil", () => {
    expect(enjoeiHandle("")).toBeNull();
    expect(enjoeiHandle("isa cisne")).toBeNull();
    expect(enjoeiHandle("https://www.enjoei.com.br/p/saia-45")).toBeNull();
    expect(enjoeiHandle("https://outro.com/@isacisne")).toBeNull();
  });
  it("perfil guardado só tem o @ válido", () => {
    expect(parseProfile(null)).toEqual({ enjoei: "" });
    expect(parseProfile('{"enjoei":"isacisne"}').enjoei).toBe("isacisne");
    expect(() => parseProfile('{"enjoei":"@Isa"}')).toThrow();
    expect(() => parseProfile('{"enjoei":"isa","x":1}')).toThrow();
  });
});
describe("lista de anúncios", () => {
  it("lê id, endereço, título e preço atual", () => {
    const { listings, cursor } = parseListings({
      data: {
        seller: {
          search: {
            products: {
              edges: [
                {
                  cursor: "c1",
                  node: {
                    id: "113952112",
                    path: "tenis-jordan-113952112",
                    title: { name: "tênis jordan" },
                    photo: { image_public_id: "czM6Ly9wa" },
                    price: { original: 300, current: 250 },
                  },
                },
                {
                  cursor: "c1b",
                  node: {
                    id: "5",
                    path: "bolsa-5",
                    photo: { image_public_id: "../../x" },
                  },
                },
                { cursor: "c2", node: { id: "x" } },
              ],
            },
          },
        },
      },
    });
    expect(listings).toEqual([
      {
        id: "113952112",
        slug: "tenis-jordan-113952112",
        title: "Tênis jordan",
        price: 25000,
        photo:
          "https://photos.enjoei.com.br/tenis-jordan-113952112/1200xN/czM6Ly9wa",
      },
      // Código de foto estranho fica de fora.
      { id: "5", slug: "bolsa-5", title: "", price: null },
    ]);
    expect(cursor).toBe("c2");
    expect(() => parseListings({})).toThrow();
  });
  it("servidor segue as páginas e para quando não há novidade", async () => {
    const calls: string[] = [];
    const page = (ids: string[]) => ({
      data: {
        seller: {
          search: {
            products: {
              edges: ids.map((id) => ({ cursor: "c" + id, node: { id } })),
            },
          },
        },
      },
    });
    const fetcher = (async (url: string) => {
      calls.push(url);
      if (url.includes("/stores/@isacisne/"))
        return Response.json({ seller_id: 7615882, on_vacation: false });
      if (url.includes("after=c2")) return Response.json(page(["3"]));
      if (url.includes("after=c3")) return Response.json(page([]));
      return Response.json(page(["1", "2"]));
    }) as unknown as typeof fetch;
    const response = await handleImport(
      new Request(
        "http://app/api/importar?perfil=" +
          encodeURIComponent("https://www.enjoei.com.br/@isacisne"),
      ),
      fetcher,
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.listings.map((l: { id: string }) => l.id)).toEqual([
      "1",
      "2",
      "3",
    ]);
    expect(calls[1]).toContain("seller_id=7615882");
    expect(calls).toHaveLength(4);
  });
  it("explica perfil inexistente e loja de férias", async () => {
    const get = (fetcher: typeof fetch) =>
      handleImport(
        new Request("http://app/api/importar?perfil=@isacisne"),
        fetcher,
      );
    const missing = (async () =>
      new Response(null, { status: 404 })) as unknown as typeof fetch;
    expect((await get(missing)).status).toBe(404);
    const away = (async () =>
      Response.json({
        seller_id: 1,
        on_vacation: true,
      })) as unknown as typeof fetch;
    expect((await get(away)).status).toBe(409);
    const bad = await handleImport(
      new Request("http://app/api/importar?perfil=isa%20cisne"),
      missing,
    );
    expect(bad.status).toBe(400);
  });
});
describe("comparação com o estoque", () => {
  it("separa sumidas, novas e peças de mesmo nome", () => {
    const records = [
      piece("a", { enjoeiId: "1" }),
      piece("b", { enjoeiId: "2" }),
      piece("c", { name: "Saia Azul" }),
      piece("d", {
        enjoeiId: "4",
        sale: 4000,
        saleDate: "2026-10-10",
      }),
      piece("e", { enjoeiId: "5", sale: 4000, saleDate: "2026-10-10" }),
    ];
    const plan = planSync(records, [
      listing("1"),
      listing("3", "saia azul"),
      listing("4"),
      listing("9"),
    ]);
    // "b" sumiu; "e" já está vendida e não entra na pergunta.
    expect(plan.gone.map((r) => r.id)).toEqual(["b"]);
    // "4" está vendida no app mas ainda ativa: não duplica.
    expect(plan.matched.map((m) => [m.record.id, m.listing.id])).toEqual([
      ["c", "3"],
    ]);
    expect(plan.fresh.map((l) => l.id)).toEqual(["9"]);
    // "a" e "d" estão ativas no Enjoei e sem foto: recebem as do anúncio.
    expect(plan.photoless.map((m) => [m.record.id, m.listing.id])).toEqual([
      ["a", "1"],
      ["d", "4"],
    ]);
  });
  it("peça vinculada com foto não volta a buscar fotos", () => {
    const plan = planSync(
      [piece("a", { enjoeiId: "1", photos: ["users/u/photos/a/f.jpg"] })],
      [listing("1")],
    );
    expect(plan.photoless).toEqual([]);
  });
  it("peça nova entra sem custo, sem marcar que já tinha, e é válida", () => {
    const r = recordFromListing(listing("9"), "m-enjoei", "novo-1", []);
    validateRecord(r);
    expect(r).toMatchObject({
      historical: false,
      cost: null,
      listPrice: 5000,
      enjoeiId: "9",
      listingStoreIds: ["m-enjoei"],
    });
  });
  it("vincular preserva o preço e retirar desfaz o vínculo", () => {
    const linked = linkRecord(
      piece("c", { listPrice: 3000, listingStoreIds: ["loja"] }),
      listing("3"),
      "m-enjoei",
    );
    expect(linked).toMatchObject({
      enjoeiId: "3",
      listPrice: 3000,
      listingStoreIds: ["loja", "m-enjoei"],
    });
    expect("photos" in linked).toBe(false);
    const withPhotos = linkRecord(piece("c"), listing("3"), "m", ["p.jpg"]);
    expect(withPhotos.photos).toEqual(["p.jpg"]);
    const kept = linkRecord(
      piece("c", { photos: ["minha.jpg"] }),
      listing("3"),
      "m",
      ["p.jpg"],
    );
    expect(kept.photos).toEqual(["minha.jpg"]);
    const removed = unlinkRecord(linked, "m-enjoei");
    expect("enjoeiId" in removed).toBe(false);
    expect(removed.listingStoreIds).toEqual(["loja"]);
    validateRecord(removed);
  });
  it("venda pelo Enjoei aceita custo informado só na venda", () => {
    const r = recordFromListing(listing("9"), "m-enjoei", "novo-1", []);
    const sold = createSale(
      { ...r, cost: 2000, date: "2026-11-04" },
      "50,00",
      "10,00",
      "2026-11-04",
      "",
      "Enjoei",
      "m-enjoei",
    );
    expect(sold).toMatchObject({ cost: 2000, sale: 5000, fees: 1000 });
    expect(() => validateRecord({ ...r, enjoeiId: "abc" })).toThrow();
  });
});
