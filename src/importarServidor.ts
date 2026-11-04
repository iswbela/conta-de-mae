// Servidor da importação: busca o anúncio e as fotos no Enjoei e devolve ao
// app. Só alcança endereços do Enjoei, para não virar um intermediário aberto.
import {
  BAD_LINK,
  ENJOEI_PHOTOS,
  enjoeiId,
  enjoeiSlug,
  parseEnjoei,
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
// GET /api/importar?site=enjoei&url=LINK ou GET /api/importar?foto=URL.
export async function handleImport(request: Request, fetcher = fetch) {
  if (request.method !== "GET") return problem("Método não aceito.", 405);
  const params = new URL(request.url).searchParams;
  const foto = params.get("foto");
  if (foto) return photo(foto, fetcher);
  if (params.get("site") !== "enjoei")
    return problem("Site não suportado.", 400);
  return product(params.get("url") ?? "", fetcher);
}
