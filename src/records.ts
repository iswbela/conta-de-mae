import {
  type Profile,
  type Record,
  type Store,
  type StoreType,
  cents,
  plain,
  storeTypes,
  storeUse,
} from "./domain";
export const DEMO_KEY = "conta-mae-demo";
// Lojas da demonstração ficam numa chave própria, separada dos registros.
export const DEMO_STORES_KEY = "conta-mae-demo-lojas";
export const DEMO_PROFILE_KEY = "conta-mae-demo-perfil";
const ID = /^[a-zA-Z0-9_-]{1,128}$/;
const ENJOEI_ID = /^\d{1,20}$/;
export const ENJOEI_HANDLE = /^[a-z0-9._-]{1,60}$/;
const optionalText = (value: unknown, max: number) =>
  value === undefined || (typeof value === "string" && value.length <= max);
const optionalId = (value: unknown) =>
  value === undefined ||
  value === "" ||
  (typeof value === "string" && ID.test(value));
const amount = (value: unknown) =>
  Number.isSafeInteger(value) &&
  Number(value) >= 0 &&
  Number(value) <= 99999999999;
export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(value + "T12:00:00Z");
  return (
    !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
  );
}
export function validateRecord(value: unknown): asserts value is Record {
  if (!value || typeof value !== "object") throw Error("Registro inválido.");
  const r = value as Record;
  if (
    typeof r.id !== "string" ||
    !ID.test(r.id) ||
    typeof r.name !== "string" ||
    !r.name.trim() ||
    r.name.length > 120
  )
    throw Error("Nome ou identificação inválidos.");
  if (!["piece", "income", "expense"].includes(r.kind) || !validDate(r.date))
    throw Error("Tipo ou data inválidos.");
  if (
    typeof r.origin !== "string" ||
    typeof r.notes !== "string" ||
    r.origin.length > 200 ||
    r.notes.length > 5000
  )
    throw Error("Origem ou observações inválidas.");
  if (typeof r.historical !== "boolean" || typeof r.reserved !== "boolean")
    throw Error("Situação inválida.");
  if (
    !(r.cost === null || amount(r.cost)) ||
    !amount(r.fees) ||
    !(r.sale === null || amount(r.sale))
  )
    throw Error("Valor inválido.");
  if (
    r.saleChannel !== undefined &&
    (typeof r.saleChannel !== "string" || r.saleChannel.length > 200)
  )
    throw Error("Canal da venda inválido.");
  if (
    !optionalId(r.purchaseStoreId) ||
    !optionalId(r.saleStoreId) ||
    !optionalText(r.saleStoreOther, 200) ||
    !(
      r.listingStoreIds === undefined ||
      (Array.isArray(r.listingStoreIds) &&
        r.listingStoreIds.length <= 20 &&
        r.listingStoreIds.every((id) => typeof id === "string" && ID.test(id)))
    )
  )
    throw Error("Loja inválida.");
  if (!(
    r.photos === undefined ||
    (Array.isArray(r.photos) &&
      r.photos.length <= 4 &&
      r.photos.every(
        (p) => typeof p === "string" && /^[a-zA-Z0-9/_.-]{1,300}$/.test(p),
      ))
  ))
    throw Error("Fotos inválidas.");
  if (!(
    r.listPrice === undefined ||
    r.listPrice === null ||
    amount(r.listPrice)
  ))
    throw Error("Preço anunciado inválido.");
  if (!(r.enjoeiId === undefined || ENJOEI_ID.test(r.enjoeiId)))
    throw Error("Anúncio do Enjoei inválido.");
  if (r.cost === null && r.kind !== "piece")
    throw Error("Informe o custo ou valor.");
  if (r.sale === null) {
    if (r.received !== "" || r.saleDate !== "" || r.fees !== 0)
      throw Error("Peças sem venda não podem ter recebimento ou taxas.");
  } else {
    if (r.kind !== "piece" || !validDate(r.saleDate) || r.fees > r.sale)
      throw Error("Confira os valores e a data da venda.");
    if (!r.historical && r.saleDate < r.date)
      throw Error("A venda não pode ser anterior à compra.");
    if (
      r.received !== "" &&
      (!validDate(r.received) || r.received < r.saleDate)
    )
      throw Error("O recebimento não pode ser anterior à venda.");
  }
}
export function parseRecords(raw: string): Record[] {
  const result: unknown = JSON.parse(raw);
  if (!Array.isArray(result) || result.length > 10000)
    throw Error("Arquivo de registros inválido.");
  const ids = new Set<string>();
  for (const item of result) {
    validateRecord(item);
    if (ids.has(item.id)) throw Error("Identificação duplicada.");
    ids.add(item.id);
  }
  return result;
}
// Compara sem depender da ordem dos campos, que o Firestore não preserva.
const canonical = (r: object | undefined) =>
  r === undefined
    ? ""
    : JSON.stringify(
        Object.entries(r)
          .filter(([, v]) => v !== undefined)
          .sort(([a], [b]) => (a < b ? -1 : 1)),
      );
export const sameRecord = (a: object | undefined, b: object | undefined) =>
  canonical(a) === canonical(b);
export function changeRecords(
  current: Record[],
  next: Record,
  original: Record | undefined,
  remove = false,
) {
  validateRecord(next);
  const existing = current.find((r) => r.id === next.id);
  if (!sameRecord(existing, original))
    throw Error(
      "Este registro mudou em outra aba. Feche e abra novamente antes de salvar.",
    );
  return [
    ...current.filter((r) => r.id !== next.id),
    ...(remove ? [] : [next]),
  ];
}
export function validateStore(value: unknown): asserts value is Store {
  if (!value || typeof value !== "object") throw Error("Loja inválida.");
  const s = value as Store;
  if (typeof s.id !== "string" || !ID.test(s.id))
    throw Error("Identificação da loja inválida.");
  if (typeof s.name !== "string" || !s.name.trim() || s.name.length > 80)
    throw Error("Informe o nome da loja, com até 80 letras.");
  if (!Object.keys(storeTypes).includes(s.type))
    throw Error("Escolha o tipo da loja.");
  if (typeof s.notes !== "string" || s.notes.length > 500)
    throw Error("As observações da loja passam de 500 letras.");
  if (Object.keys(s).some((k) => !["id", "name", "type", "notes"].includes(k)))
    throw Error("Loja com campos desconhecidos.");
}
export function parseStores(raw: string): Store[] {
  const result: unknown = JSON.parse(raw);
  if (!Array.isArray(result) || result.length > 1000)
    throw Error("Arquivo de lojas inválido.");
  const ids = new Set<string>();
  for (const item of result) {
    validateStore(item);
    if (ids.has(item.id)) throw Error("Identificação duplicada.");
    ids.add(item.id);
  }
  return result;
}
export function validateProfile(value: unknown): asserts value is Profile {
  if (!value || typeof value !== "object") throw Error("Perfil inválido.");
  const p = value as Profile;
  if (
    Object.keys(p).some(
      (k) => !["enjoei", "costReminderOff", "stockReminderOff"].includes(k),
    ) ||
    typeof p.enjoei !== "string" ||
    [p.costReminderOff, p.stockReminderOff].some(
      (v) => v !== undefined && typeof v !== "boolean",
    ) ||
    !(p.enjoei === "" || ENJOEI_HANDLE.test(p.enjoei))
  )
    throw Error("Perfil do Enjoei inválido.");
}
export const parseProfile = (raw: string | null): Profile => {
  const p: unknown = raw ? JSON.parse(raw) : { enjoei: "" };
  validateProfile(p);
  return p;
};
// Nomes iguais sem contar acentos, maiúsculas e espaços são a mesma loja.
export const sameName = (a: string, b: string) =>
  plain(a).replace(/\s+/g, " ").trim() === plain(b).replace(/\s+/g, " ").trim();
// Loja usada em alguma peça só pode ser editada, nunca excluída.
export function assertStoreFree(store: Store, records: Record[]) {
  const n = storeUse(store, records);
  if (n)
    throw Error(
      `Esta loja está em ${n === 1 ? "1 peça" : n + " peças"} e não pode ser excluída.`,
    );
}
export function checkStoreName(store: Store, stores: Store[]) {
  if (stores.some((s) => s.id !== store.id && sameName(s.name, store.name)))
    throw Error("Já existe uma loja com esse nome.");
}
// A identificação vem do nome, para que dois aparelhos migrando ao mesmo
// tempo cheguem à mesma loja em vez de duplicá-la.
export const migratedStoreId = (name: string) =>
  "m-" +
  (plain(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100) || "loja");
// Cria lojas a partir dos textos de origem e canal ainda sem vínculo e
// devolve só o que mudou. Só olha registros anteriores às lojas, que não
// têm os campos de vínculo: um vínculo vazio ("") é escolha de "Outro".
export function migrateStores(records: Record[], stores: Store[]) {
  const all = [...stores];
  const created: Store[] = [];
  const find = (name: string) => {
    const text = name.trim();
    if (!text) return undefined;
    let store = all.find((s) => sameName(s.name, text));
    if (!store) {
      store = {
        id: migratedStoreId(text),
        name: text.slice(0, 80),
        type: "outro",
        notes: "",
      };
      all.push(store);
      created.push(store);
    }
    return store;
  };
  const changed: Record[] = [];
  for (const r of records) {
    if (r.kind !== "piece") continue;
    const next = { ...r };
    if (r.purchaseStoreId === undefined) {
      const store = find(r.origin);
      if (store) next.purchaseStoreId = store.id;
    }
    if (
      r.sale !== null &&
      r.saleStoreId === undefined &&
      r.saleStoreOther === undefined
    ) {
      const store = find(r.saleChannel || "");
      if (store) next.saleStoreId = store.id;
    }
    if (
      next.purchaseStoreId !== r.purchaseStoreId ||
      next.saleStoreId !== r.saleStoreId
    )
      changed.push(next);
  }
  return { stores: created, records: changed };
}
export const emptyStore = (type: StoreType = "brecho"): Store => ({
  id: crypto.randomUUID(),
  name: "",
  type,
  notes: "",
});
export function backup(records: Record[], stores: Store[] = []) {
  return JSON.stringify(
    {
      app: "conta-de-mae",
      version: 2,
      createdAt: new Date().toISOString(),
      records,
      stores,
    },
    null,
    2,
  );
}
// Aceita cópias antigas (versão 1), que não tinham lojas.
export function readBackup(text: string): {
  records: Record[];
  stores: Store[];
} {
  if (text.length > 10_000_000) throw Error("O arquivo excede 10 MB.");
  const data = JSON.parse(text);
  if (data.app !== "conta-de-mae" || ![1, 2].includes(data.version))
    throw Error("Este arquivo não é uma cópia do Conta de Mãe.");
  return {
    records: parseRecords(JSON.stringify(data.records)),
    stores:
      data.version === 1 ? [] : parseStores(JSON.stringify(data.stores ?? [])),
  };
}
// Onde vendeu: loja cadastrada (storeId) ou nome livre de "Outro" (other).
// O nome também fica em saleChannel, por compatibilidade.
export function createSale(
  record: Record,
  price: string,
  fees: string,
  date: string,
  received: string,
  channel: string,
  storeId = "",
  other = "",
) {
  const next = {
    ...record,
    sale: cents(price),
    fees: cents(fees || "0"),
    saleDate: date,
    received,
    saleChannel: channel.trim(),
    saleStoreId: storeId,
    saleStoreOther: other.trim(),
    reserved: false,
  };
  validateRecord(next);
  return next;
}
