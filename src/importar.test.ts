import { describe, it, expect } from "vitest";
import { enjoeiSlug, parseEnjoei } from "./importar";
import { handleImport } from "./importarServidor";
const product = {
  id: 148298739,
  title: "tênis peak rosa tamanho 36",
  canonical_url:
    "https://www.enjoei.com.br/p/tenis-peak-rosa-tamanho-36-148298739",
  fallback_pricing: { price: { listed: 499, sale: 399.9 } },
  photos: ["czM6Ly9waG90b3M", "outra-foto_2", "../fora"],
};
const respond = (body: BodyInit | null, init: ResponseInit = {}) =>
  (async () => new Response(body, init)) as unknown as typeof fetch;
describe("link do Enjoei", () => {
  it("aceita link com e sem www, com parâmetros ou no meio da mensagem", () => {
    expect(
      enjoeiSlug("https://www.enjoei.com.br/p/vestido-azul-123?ref=home&rsp=1"),
    ).toBe("vestido-azul-123");
    expect(enjoeiSlug("enjoei.com.br/p/vestido-azul-123/")).toBe(
      "vestido-azul-123",
    );
    expect(
      enjoeiSlug(
        "Olha que achado no enjoei: https://enjoei.com.br/p/saia-45 :)",
      ),
    ).toBe("saia-45");
  });
  it("recusa outros sites e páginas que não são de peça", () => {
    expect(enjoeiSlug("https://enjoei.com.br.golpe.com/p/saia-45")).toBeNull();
    expect(enjoeiSlug("https://www.enjoei.com.br/@loja")).toBeNull();
    expect(enjoeiSlug("https://www.enjoei.com.br/p/sem-numero")).toBeNull();
    expect(enjoeiSlug("vestido azul")).toBeNull();
  });
});
describe("leitura do anúncio", () => {
  it("traz título com inicial maiúscula, preço de venda em centavos e fotos", () => {
    const r = parseEnjoei(product, "x-148298739");
    expect(r.title).toBe("Tênis peak rosa tamanho 36");
    expect(r.price).toBe(39990);
    expect(r.photos).toEqual([
      "https://photos.enjoei.com.br/tenis-peak-rosa-tamanho-36-148298739/1200xN/czM6Ly9waG90b3M",
      "https://photos.enjoei.com.br/tenis-peak-rosa-tamanho-36-148298739/1200xN/outra-foto_2",
    ]);
  });
  it("usa o preço cheio sem preço de venda e falha com resposta vazia", () => {
    expect(
      parseEnjoei(
        { title: "saia", fallback_pricing: { price: { listed: 80 } } },
        "saia-1",
      ).price,
    ).toBe(8000);
    expect(() => parseEnjoei({}, "saia-1")).toThrow();
  });
});
describe("servidor da importação", () => {
  const get = (query: string, fetcher: typeof fetch) =>
    handleImport(new Request("http://app/api/importar?" + query), fetcher);
  it("devolve os dados do anúncio", async () => {
    const response = await get(
      "site=enjoei&url=" + encodeURIComponent(product.canonical_url),
      respond(JSON.stringify(product)),
    );
    expect(response.status).toBe(200);
    expect((await response.json()).price).toBe(39990);
  });
  it("explica link inválido e anúncio inexistente", async () => {
    const calls: string[] = [];
    const spy = (async (url: string) => {
      calls.push(url);
      return new Response(null, { status: 404 });
    }) as unknown as typeof fetch;
    expect(
      (await get("site=enjoei&url=https://outro.com/p/a-1", spy)).status,
    ).toBe(400);
    expect(calls).toEqual([]);
    const missing = await get("site=enjoei&url=enjoei.com.br/p/a-1", spy);
    expect(missing.status).toBe(404);
    expect(calls).toEqual(["https://pages.enjoei.com.br/products/1/v2.json"]);
  });
  it("só busca fotos do Enjoei e só aceita imagens", async () => {
    const image = respond("jpg", { headers: { "content-type": "image/jpeg" } });
    expect((await get("foto=https://example.com/a.jpg", image)).status).toBe(
      400,
    );
    expect(
      (await get("foto=https://photos.enjoei.com.br/../a.jpg", image)).status,
    ).toBe(400);
    const ok = await get(
      "foto=https://photos.enjoei.com.br/p/1200xN/abc",
      image,
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("image/jpeg");
    const page = respond("<html>", {
      headers: { "content-type": "text/html" },
    });
    expect(
      (await get("foto=https://photos.enjoei.com.br/p/1200xN/abc", page))
        .status,
    ).toBe(422);
  });
});
