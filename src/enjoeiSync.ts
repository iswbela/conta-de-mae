// Compara os anúncios ativos do perfil no Enjoei com as peças do app.
import { type Record, type Store, today } from "./domain";
import { type Listing } from "./importar";
import { migratedStoreId, sameName } from "./records";
export type SyncPlan = {
  // À venda no app, vinculadas a um anúncio que não está mais ativo.
  gone: Record[];
  // Peças à venda sem vínculo, com o mesmo nome de um anúncio: só vincula.
  matched: { record: Record; listing: Listing }[];
  // Anúncios sem peça no app: viram peças novas.
  fresh: Listing[];
  // Peças já vinculadas a um anúncio ativo, mas sem foto: ganham as fotos.
  photoless: { record: Record; listing: Listing }[];
};
const hasPhotos = (r: Record) => !!r.photos?.length;
export function planSync(records: Record[], listings: Listing[]): SyncPlan {
  const pieces = records.filter((r) => r.kind === "piece");
  const active = new Set(listings.map((l) => l.id));
  const known = new Set(pieces.map((r) => r.enjoeiId).filter(Boolean));
  const gone = pieces.filter(
    (r) => r.sale === null && !!r.enjoeiId && !active.has(r.enjoeiId),
  );
  const free = pieces.filter((r) => r.sale === null && !r.enjoeiId);
  const matched: SyncPlan["matched"] = [];
  const fresh: Listing[] = [];
  const photoless: SyncPlan["photoless"] = [];
  for (const listing of listings) {
    if (known.has(listing.id)) {
      for (const record of pieces)
        if (record.enjoeiId === listing.id && !hasPhotos(record))
          photoless.push({ record, listing });
      continue;
    }
    const record = free.find(
      (r) =>
        sameName(r.name, listing.title) &&
        !matched.some((m) => m.record.id === r.id),
    );
    if (record) matched.push({ record, listing });
    else fresh.push(listing);
  }
  return { gone, matched, fresh, photoless };
}
export const ENJOEI_STORE: Store = {
  id: migratedStoreId("Enjoei"),
  name: "Enjoei",
  type: "site",
  notes: "",
};
export const enjoeiStore = (stores: Store[]) =>
  stores.find((s) => sameName(s.name, "Enjoei"));
const withStore = (ids: string[] | undefined, storeId: string) =>
  ids?.includes(storeId) ? ids : [...(ids ?? []), storeId].slice(0, 20);
// Vincula uma peça já cadastrada ao anúncio; preço e fotos só se estiverem
// vazios.
export const linkRecord = (
  r: Record,
  listing: Listing,
  storeId: string,
  photos: string[] = [],
): Record => ({
  ...r,
  enjoeiId: listing.id,
  listPrice: r.listPrice ?? listing.price,
  listingStoreIds: withStore(r.listingStoreIds, storeId),
  ...(!hasPhotos(r) && photos.length > 0 && { photos }),
});
// Quantas mudanças a atualização tem a fazer.
export const syncWork = (plan: SyncPlan) =>
  plan.gone.length +
  plan.matched.length +
  plan.fresh.length +
  plan.photoless.length;
// Peça nova vinda do Enjoei. O custo fica em branco até ser informado e,
// enquanto isso, não gera saída de caixa inventada.
export const recordFromListing = (
  listing: Listing,
  storeId: string,
  id: string,
  photos: string[],
): Record => ({
  id,
  name: listing.title || "Peça do Enjoei",
  kind: "piece",
  cost: null,
  date: today(),
  origin: "",
  notes: "",
  historical: false,
  reserved: false,
  sale: null,
  fees: 0,
  saleDate: "",
  received: "",
  listPrice: listing.price,
  listingStoreIds: [storeId],
  enjoeiId: listing.id,
  photos,
});
// Anúncio retirado: a peça continua no estoque, sem o vínculo com o Enjoei.
export function unlinkRecord(r: Record, storeId: string | undefined): Record {
  const { enjoeiId: _, ...rest } = r;
  return {
    ...rest,
    listingStoreIds: (r.listingStoreIds ?? []).filter((id) => id !== storeId),
  };
}
