// Servidor da importação: busca o anúncio e as fotos no Enjoei e devolve ao
// app. Só alcança endereços do Enjoei, para não virar um intermediário aberto.
import {
  BAD_HANDLE,
  BAD_LINK,
  ENJOEI_PHOTOS,
  type Listing,
  enjoeiHandle,
  enjoeiId,
  enjoeiSlug,
  parseEnjoei,
  parseListings,
} from "./importar.ts";
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
const problem = (error: string, status: number) => json({ error }, status);
const offline = () =>
  problem("Não foi possível falar com o Enjoei agora. Tente de novo.", 502);
async function product(link: string, request = fetch) {
  const slug = enjoeiSlug(link);
  if (!slug) return problem(BAD_LINK, 400);
  const response = await request(
    `https://pages.enjoei.com.br/products/${enjoeiId(slug)}/v2.json`,
    {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    },
  ).catch(() => null);
  if (!response) return offline();
  if (response.status === 404)
    return problem(
      "Não encontramos esse anúncio no Enjoei. Confira o link.",
      404,
    );
  if (!response.ok) return offline();
  try {
    return json(parseEnjoei(await response.json(), slug));
  } catch (err) {
    return problem((err as Error).message, 422);
  }
}
// Busca da loja usada pelo próprio site do Enjoei; até 40 páginas de 30.
const SEARCH =
  "https://enjusearch.enjoei.com.br/graphql-search-x?first=30&operation_name=searchProductsForStore&query_id=a626b8fc399a43f5eddf80b59a473795&search_context=products_search_store_page_default&term=";
async function profile(text: string, request = fetch) {
  const handle = enjoeiHandle(text);
  if (!handle) return problem(BAD_HANDLE, 400);
  const get = (url: string) =>
    request(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    }).catch(() => null);
  const store = await get(
    `https://pages.enjoei.com.br/stores/@${encodeURIComponent(handle)}/v2.json`,
  );
  if (!store) return offline();
  if (store.status === 404)
    return problem(`Não encontramos o perfil @${handle} no Enjoei.`, 404);
  if (!store.ok) return offline();
  const info = (await store.json().catch(() => null)) as {
    seller_id?: unknown;
    on_vacation?: unknown;
  } | null;
  if (!info || !/^\d+$/.test(String(info.seller_id ?? "")))
    return problem("O Enjoei respondeu num formato inesperado.", 502);
  if (info.on_vacation === true)
    return problem(
      "A loja está de férias no Enjoei, e os anúncios não aparecem. Atualize quando voltar.",
      409,
    );
  const listings: Listing[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 40; page++) {
    const response = await get(
      `${SEARCH}&seller_id=${info.seller_id}` +
        (cursor ? `&after=${encodeURIComponent(cursor)}` : ""),
    );
    if (!response?.ok) return offline();
    let result: ReturnType<typeof parseListings>;
    try {
      result = parseListings(await response.json());
    } catch (err) {
      return problem((err as Error).message, 502);
    }
    const fresh = result.listings.filter(
      (l) => !listings.some((x) => x.id === l.id),
    );
    listings.push(...fresh);
    if (!fresh.length || !result.cursor || result.cursor === cursor) break;
    cursor = result.cursor;
  }
  return json({ listings });
}
async function photo(url: string, request = fetch) {
  if (!url.startsWith(ENJOEI_PHOTOS) || url.includes(".."))
    return problem("Foto fora do Enjoei.", 400);
  const response = await request(url, {
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  if (!response?.ok) return offline();
  const type = response.headers.get("content-type") ?? "";
  if (!type.startsWith("image/"))
    return problem("A foto não é uma imagem.", 422);
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > MAX_PHOTO_BYTES)
    return problem("Foto grande demais.", 422);
  return new Response(bytes, {
    headers: { "content-type": type, "cache-control": "private, max-age=600" },
  });
}
// GET /api/importar?site=enjoei&url=LINK, ?foto=URL ou ?perfil=@NOME.
export async function handleImport(request: Request, fetcher = fetch) {
  if (request.method !== "GET") return problem("Método não aceito.", 405);
  const params = new URL(request.url).searchParams;
  const foto = params.get("foto");
  if (foto) return photo(foto, fetcher);
  const perfil = params.get("perfil");
  if (perfil) return profile(perfil, fetcher);
  if (params.get("site") !== "enjoei")
    return problem("Site não suportado.", 400);
  return product(params.get("url") ?? "", fetcher);
}
