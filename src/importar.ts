// Importação de peças anunciadas em outros sites. A leitura do anúncio passa
// pelo servidor do app (/api/importar), porque os sites não aceitam chamadas
// diretas do navegador.
export type ImportSite = { id: "enjoei"; name: string; host: string };
export const importSites: ImportSite[] = [
  { id: "enjoei", name: "Enjoei", host: "enjoei.com.br" },
];
// O que o anúncio traz: título, preço em centavos e endereços das fotos.
export type Imported = {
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
export const enjoeiId = (slug: string) => slug.split("-").pop()!;
// Títulos do Enjoei vêm em minúsculas; só a primeira letra sobe.
const firstUpper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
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
    [d.fallback_pricing?.price?.sale, d.fallback_pricing?.price?.listed]
      .map((n) => (typeof n === "number" && n > 0 ? Math.round(n * 100) : null))
      .find((n) => n !== null) ?? null;
  const path =
    typeof d.canonical_url === "string"
      ? (d.canonical_url.match(/\/p\/([a-z0-9-]+)/i)?.[1] ?? slug)
      : slug;
  const photos = Array.isArray(d.photos)
    ? d.photos
        .filter((p): p is string => typeof p === "string" && /^[\w-]+$/.test(p))
        .map((p) => `${ENJOEI_PHOTOS}${path}/1200xN/${p}`)
    : [];
  if (!title && price === null && !photos.length)
    throw Error("O anúncio veio vazio. Confira o link.");
  return { title, price, photos };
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
