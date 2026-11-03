import { type Record, cents } from "./domain";
export const DEMO_KEY = "conta-mae-demo";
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
    !/^[a-zA-Z0-9_-]{1,128}$/.test(r.id) ||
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
  if (r.cost === null && !(r.kind === "piece" && r.historical))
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
export function backup(records: Record[]) {
  return JSON.stringify(
    {
      app: "conta-de-mae",
      version: 1,
      createdAt: new Date().toISOString(),
      records,
    },
    null,
    2,
  );
}
export function readBackup(text: string): Record[] {
  if (text.length > 10_000_000) throw Error("O arquivo excede 10 MB.");
  const data = JSON.parse(text);
  if (data.app !== "conta-de-mae" || data.version !== 1)
    throw Error("Este arquivo não é uma cópia do Conta de Mãe.");
  return parseRecords(JSON.stringify(data.records));
}
export function createSale(
  record: Record,
  price: string,
  fees: string,
  date: string,
  received: string,
  channel: string,
) {
  const next = {
    ...record,
    sale: cents(price),
    fees: cents(fees || "0"),
    saleDate: date,
    received,
    saleChannel: channel.trim(),
    reserved: false,
  };
  validateRecord(next);
  return next;
}
