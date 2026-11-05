// Importação de peças anunciadas em outros sites. A leitura do anúncio passa
// pelo servidor do app (/api/importar), porque os sites não aceitam chamadas
// diretas do navegador.
export type ImportSite = { id: "enjoei"; name: string; host: string };
export const importSites: ImportSite[] = [
  { id: "enjoei", name: "Enjoei", host: "enjoei.com.br" },
];
// O que o anúncio traz: título, preço em centavos e endereços das fotos.
export type Imported = {
  id: string;
  title: string;
  price: number | null;
  photos: string[];
};
export const ENJOEI_PHOTOS = "https://photos.enjoei.com.br/";
export const BAD_LINK =
  "Cole o link de um anúncio do Enjoei, como enjoei.com.br/p/nome-da-peca-123.";
// Aceita o link sozinho ou a mensagem de compartilhar com o link no meio.
// Devolve o trecho depois de /p/, como "vestido-azul-123456", ou null.
export function enjoeiSlug(text: string) {
  const found = text.match(/(https?:\/\/)?[\w.-]*enjoei\.com\.br\/\S+/i);
  if (!found) return null;
  let url: URL;
  try {
    url = new URL(
      /^https?:/i.test(found[0]) ? found[0] : "https://" + found[0],
    );
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (host !== "enjoei.com.br" && !host.endsWith(".enjoei.com.br")) return null;
  const slug = url.pathname.match(/^\/p\/([a-z0-9-]*?-)?(\d+)\/?$/i);
  return slug ? (slug[1] ?? "") + slug[2] : null;
}
// Títulos do Enjoei vêm em minúsculas; só a primeira letra sobe.
const firstUpper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const enjoeiId = (slug: string) => slug.split("-").pop()!;
// Aceita "@nome", "nome" ou o endereço do perfil; devolve "nome" ou null.
export function enjoeiHandle(text: string) {
  const t = text.trim().toLowerCase();
  const found =
    t.match(/enjoei\.com\.br\/@([a-z0-9._-]+)\/?(?:[?#].*)?$/) ??
    t.match(/^@?([a-z0-9._-]+)$/);
  return found && found[1].length <= 60 ? found[1] : null;
}
export const BAD_HANDLE =
  "Informe o seu @ no Enjoei, como @nome, ou o endereço do perfil.";
// Anúncio ativo do perfil, como aparece na lista da loja.
export type Listing = {
  id: string;
  slug: string;
  title: string;
  price: number | null;
  // Foto de capa, usada se o anúncio completo não trouxer as fotos.
  photo?: string;
};
// Endereço da foto no Enjoei a partir do código que a página do anúncio usa.
const photoUrl = (path: string, id: unknown) =>
  typeof id === "string" && /^[\w-]+$/.test(id)
    ? `${ENJOEI_PHOTOS}${path}/1200xN/${id}`
    : null;
const reais = (n: unknown) =>
  typeof n === "number" && n > 0 ? Math.round(n * 100) : null;
// Lê uma página da busca de produtos da loja (enjusearch).
export function parseListings(data: unknown) {
  const products = (
    data as {
      data?: {
        seller?: {
          search?: {
            products?: {
              edges?: {
                cursor?: unknown;
                node?: {
                  id?: unknown;
                  path?: unknown;
                  title?: { name?: unknown };
                  photo?: { image_public_id?: unknown };
                  price?: { current?: unknown; original?: unknown };
                };
              }[];
            };
          };
        };
      };
    } | null
  )?.data?.seller?.search?.products;
  if (!products || !Array.isArray(products.edges))
    throw Error("O Enjoei respondeu num formato inesperado.");
  const listings: Listing[] = [];
  for (const { node } of products.edges) {
    const id = String(node?.id ?? "");
    if (!/^\d{1,20}$/.test(id)) continue;
    const slug = typeof node?.path === "string" ? node.path : id;
    const name = node?.title?.name;
    const path = /^[a-z0-9-]+$/i.test(slug) ? slug : id;
    const photo = photoUrl(path, node?.photo?.image_public_id);
    listings.push({
      id,
      slug: path,
      title:
        typeof name === "string" ? firstUpper(name.trim()).slice(0, 120) : "",
      price: reais(node?.price?.current) ?? reais(node?.price?.original),
      ...(photo && { photo }),
    });
  }
  const last = products.edges.at(-1)?.cursor;
  return { listings, cursor: typeof last === "string" ? last : null };
}
// Lê a resposta de pages.enjoei.com.br/products/ID/v2.json.
export function parseEnjoei(data: unknown, slug: string): Imported {
  const d = (data ?? {}) as {
    title?: unknown;
    canonical_url?: unknown;
    photos?: unknown;
    fallback_pricing?: { price?: { sale?: unknown; listed?: unknown } };
  };
  const title =
    typeof d.title === "string" ? firstUpper(d.title.trim()).slice(0, 120) : "";
  const price =
    reais(d.fallback_pricing?.price?.sale) ??
    reais(d.fallback_pricing?.price?.listed);
  const path =
    typeof d.canonical_url === "string"
      ? (d.canonical_url.match(/\/p\/([a-z0-9-]+)/i)?.[1] ?? slug)
      : slug;
  const photos = Array.isArray(d.photos)
    ? d.photos
        .map((p) => photoUrl(path, p))
        .filter((p): p is string => p !== null)
    : [];
  if (!title && price === null && !photos.length)
    throw Error("O anúncio veio vazio. Confira o link.");
  return { id: enjoeiId(slug), title, price, photos };
}
async function failure(response: Response) {
  const body = await response.json().catch(() => null);
  return Error(
    (body as { error?: string } | null)?.error ||
      "Não foi possível importar agora. Tente de novo em instantes.",
  );
}
// Lado do navegador: pede os dados do anúncio ao servidor do app.
export async function importPiece(site: ImportSite, link: string) {
  if (!enjoeiSlug(link)) throw Error(BAD_LINK);
  const response = await fetch(
    `/api/importar?site=${site.id}&url=${encodeURIComponent(link)}`,
  ).catch(() => null);
  if (!response)
    throw Error("Sem conexão. Confira a internet e tente de novo.");
  if (!response.ok) throw await failure(response);
  return (await response.json()) as Imported;
}
// Baixa uma foto do anúncio pelo servidor do app.
export async function importPhoto(url: string) {
  const response = await fetch(`/api/importar?foto=${encodeURIComponent(url)}`);
  if (!response.ok) throw await failure(response);
  return response.blob();
}
// Anúncios ativos do perfil, lidos pelo servidor do app.
export async function importProfile(handle: string) {
  const response = await fetch(
    `/api/importar?perfil=${encodeURIComponent(handle)}`,
  ).catch(() => null);
  if (!response)
    throw Error("Sem conexão. Confira a internet e tente de novo.");
  if (!response.ok) throw await failure(response);
  return (await response.json()) as { listings: Listing[] };
}
