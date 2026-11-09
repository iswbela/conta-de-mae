export type Record = {
  id: string;
  name: string;
  kind: "piece" | "expense" | "income";
  cost: number | null;
  date: string;
  origin: string;
  notes: string;
  historical: boolean;
  reserved: boolean;
  sale: number | null;
  fees: number;
  saleDate: string;
  received: string;
  // origin e saleChannel guardam o nome em texto, por compatibilidade.
  saleChannel?: string;
  purchaseStoreId?: string;
  saleStoreId?: string;
  // Nome livre escolhido em "Outro", só para esta venda.
  saleStoreOther?: string;
  // Preço do anúncio, em centavos; só informativo, não gera movimentação.
  listPrice?: number | null;
  listingStoreIds?: string[];
  // Caminhos das fotos; a primeira aparece nas listas.
  photos?: string[];
  // Código do anúncio no Enjoei, para comparar com o perfil da usuária.
  enjoeiId?: string;
};
// Configurações da conta: o perfil no Enjoei, sem o @, e se os avisos ao
// abrir o app foram desativados (ausente = ativo): peças sem valor de
// compra e atualizar o estoque pelo Enjoei.
export type Profile = {
  enjoei: string;
  costReminderOff?: boolean;
  stockReminderOff?: boolean;
};
export type StoreType =
  "brecho" | "bazar" | "feira" | "site" | "rede" | "fisica" | "outro";
export type Store = {
  id: string;
  name: string;
  type: StoreType;
  notes: string;
};
export const storeTypes: { [t in StoreType]: string } = {
  brecho: "Brechó",
  bazar: "Bazar",
  feira: "Feira",
  site: "Site ou app",
  rede: "Rede social",
  fisica: "Loja física",
  outro: "Outro",
};
// Nome atual da loja vinculada; sem vínculo, o texto guardado no registro.
export const purchasePlace = (r: Record, stores: Store[]) =>
  stores.find((s) => s.id === r.purchaseStoreId)?.name || r.origin;
export const salePlace = (r: Record, stores: Store[]) =>
  stores.find((s) => s.id === r.saleStoreId)?.name ||
  r.saleStoreOther ||
  r.saleChannel ||
  "";
// Em quantas peças a loja aparece, para mostrar o uso e impedir exclusão.
export const storeUse = (store: Store, records: Record[]) =>
  records.filter(
    (r) =>
      r.purchaseStoreId === store.id ||
      r.saleStoreId === store.id ||
      !!r.listingStoreIds?.includes(store.id),
  ).length;
export const listingPlaces = (r: Record, stores: Store[]) =>
  (r.listingStoreIds ?? [])
    .map((id) => stores.find((s) => s.id === id)?.name)
    .filter(Boolean)
    .join(", ");
const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
// Negativos com o sinal de menos tipográfico, como no restante da interface.
export const money = (n: number) =>
  (n < 0 ? "− " : "") + brl.format(Math.abs(n) / 100);
export function cents(s: string) {
  if (!/^\d+([.,]\d{1,2})?$/.test(s))
    throw Error("Informe um valor positivo com até duas casas decimais.");
  const [whole, fraction = ""] = s.replace(",", ".").split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(result) || result > 99999999999)
    throw Error("Valor acima do limite permitido.");
  return result;
}
// Para prévias ao vivo: valor inválido ou vazio vira null em vez de erro.
export function centsOrNull(s: string) {
  try {
    return cents(s.trim());
  } catch {
    return null;
  }
}
// Centavos no formato dos campos de valor: "45,00".
export const fieldValue = (n: number | null | undefined) =>
  n === null || n === undefined ? "" : (n / 100).toFixed(2).replace(".", ",");
// Valor com sinal, como aparece nas listas: "+ R$ 10,00" ou "− R$ 10,00".
export const signed = (n: number) => (n < 0 ? "− " : "+ ") + money(Math.abs(n));
export function profit(r: Record) {
  return r.sale === null || r.cost === null ? null : r.sale - r.fees - r.cost;
}
// O que efetivamente chega: venda menos taxas.
export const net = (r: Record) => (r.sale ?? 0) - r.fees;
export type MovementType = "purchase" | "sale" | "expense" | "income";
export type Movement = {
  id: string;
  recordId: string;
  type: MovementType;
  name: string;
  title: string;
  date: string;
  value: number;
};
export const movementLabel: { [type in MovementType]: string } = {
  sale: "venda recebida",
  purchase: "compra de peça",
  expense: "despesa",
  income: "entrada avulsa",
};
export function movements(records: Record[]) {
  return records
    .flatMap((r) => {
      const rows: Movement[] = [];
      if (r.kind !== "piece")
        rows.push({
          id: r.id,
          recordId: r.id,
          type: r.kind,
          name: r.name,
          title: r.name,
          date: r.date,
          value: (r.cost || 0) * (r.kind === "income" ? 1 : -1),
        });
      else {
        if (!r.historical && r.cost !== null)
          rows.push({
            id: r.id + "purchase",
            recordId: r.id,
            type: "purchase",
            name: "Compra · " + r.name,
            title: r.name,
            date: r.date,
            value: -r.cost,
          });
        if (r.sale !== null && r.received)
          rows.push({
            id: r.id + "sale",
            recordId: r.id,
            type: "sale",
            name: "Venda · " + r.name,
            title: r.name,
            date: r.received,
            value: r.sale - r.fees,
          });
      }
      return rows;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}
export type Period = { start: string; end: string };
export const inPeriod = (date: string, period: Period) =>
  (!period.start || date >= period.start) &&
  (!period.end || date <= period.end);
const pad = (n: number) => String(n).padStart(2, "0");
const isoDay = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => isoDay(new Date());
export const shortDate = (date: string) =>
  date.slice(8, 10) + "/" + date.slice(5, 7);
export const fullDate = (date: string) => date.split("-").reverse().join("/");
// Dias corridos entre duas datas no formato AAAA-MM-DD.
export const daysBetween = (from: string, to: string) =>
  Math.round(
    (Date.parse(to + "T12:00:00Z") - Date.parse(from + "T12:00:00Z")) /
      86_400_000,
  );
// A partir daqui a peça aparece como parada.
export const STALE_DAYS = 60;
export const stale = (r: Record, on: string) =>
  r.sale === null && daysBetween(r.date, on) > STALE_DAYS;
export const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
export const monthName = (month: string) =>
  MONTHS[Number(month.slice(5, 7)) - 1];
export function addMonths(month: string, n: number) {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
  const next = total + n;
  return `${Math.floor(next / 12)}-${pad((next % 12) + 1)}`;
}
export const monthPeriod = (month: string): Period => ({
  start: month + "-01",
  end: isoDay(
    new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0),
  ),
});
export type Preset = "month" | "lastMonth" | "90days" | "all" | "custom";
export const presetLabel: { [p in Preset]: string } = {
  month: "Este mês",
  lastMonth: "Mês passado",
  "90days": "90 dias",
  all: "Todo o período",
  custom: "Personalizado",
};
export function presetPeriod(preset: Preset, on: string): Period {
  const month = on.slice(0, 7);
  if (preset === "month") return monthPeriod(month);
  if (preset === "lastMonth") return monthPeriod(addMonths(month, -1));
  if (preset === "90days") return { start: daysBefore(on, 89), end: on };
  return { start: "", end: "" };
}
// O dia que fica n dias antes de outro.
export function daysBefore(on: string, n: number) {
  const d = new Date(on + "T12:00:00");
  d.setDate(d.getDate() - n);
  return isoDay(d);
}
// Entradas e saídas de cada mês, do mais antigo ao mais recente.
export function monthlyTotals(records: Record[], last: string, count = 6) {
  const rows = movements(records);
  return Array.from({ length: count }, (_, i) => {
    const month = addMonths(last, i - count + 1);
    const inMonth = rows.filter((r) => r.date.startsWith(month));
    const income = inMonth.reduce((s, r) => s + Math.max(r.value, 0), 0);
    const expense = inMonth.reduce((s, r) => s - Math.min(r.value, 0), 0);
    return { month, income, expense, balance: income - expense };
  });
}
// Divide o que saiu entre compras de peças e despesas avulsas.
export function expenseSplit(records: Record[], period: Period) {
  const rows = movements(records).filter((r) => inPeriod(r.date, period));
  const sum = (type: MovementType) =>
    rows.filter((r) => r.type === type).reduce((s, r) => s - r.value, 0);
  return { purchases: sum("purchase"), expenses: sum("expense") };
}
// Separa as peças pelo momento em que cada uma está.
export function groupStock(records: Record[]) {
  const pieces = records.filter((r) => r.kind === "piece");
  return {
    forSale: pieces
      .filter((r) => r.sale === null)
      .sort((a, b) => b.date.localeCompare(a.date)),
    pending: pieces
      .filter((r) => r.sale !== null && !r.received)
      .sort((a, b) => a.saleDate.localeCompare(b.saleDate)),
    paid: pieces
      .filter((r) => r.sale !== null && !!r.received)
      .sort((a, b) => b.received.localeCompare(a.received)),
  };
}
// Peças sem valor de compra e sem a marca "já tinha": o lucro delas não
// aparece. As mais antigas primeiro, na ordem em que entraram no estoque.
export const missingCost = (records: Record[]) =>
  records
    .filter((r) => r.kind === "piece" && !r.historical && r.cost === null)
    .sort(
      (a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name),
    );
// O aviso da revisão aparece uma vez por dia: só se ainda não foi visto hoje.
export const reviewDue = (lastShown: string | null, on: string) =>
  lastShown !== on;
export type StockOrder = "recentes" | "antigas" | "maior" | "menor" | "nome";
export const stockOrders: StockOrder[] = [
  "recentes",
  "antigas",
  "maior",
  "menor",
  "nome",
];
// Ordena uma cópia da lista. À venda usa a data de entrada e o preço do
// anúncio; vendidas, a data da venda e o lucro. Sem valor fica no fim.
export function sortStock(list: Record[], order: StockOrder, sold: boolean) {
  const date = (r: Record) => (sold ? r.saleDate : r.date);
  const value = (r: Record) => (sold ? profit(r) : (r.listPrice ?? null));
  const byValue = (dir: 1 | -1) => (a: Record, b: Record) => {
    const x = value(a),
      y = value(b);
    if (x === null || y === null)
      return Number(x === null) - Number(y === null);
    return dir * (x - y);
  };
  const compare: { [o in StockOrder]: (a: Record, b: Record) => number } = {
    recentes: (a, b) => date(b).localeCompare(date(a)),
    antigas: (a, b) => date(a).localeCompare(date(b)),
    maior: byValue(-1),
    menor: byValue(1),
    nome: () => 0,
  };
  return [...list].sort(
    (a, b) =>
      compare[order](a, b) ||
      a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
  );
}
export const plain = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const matchesText = (text: string, query: string) =>
  plain(text).includes(plain(query));
// Busca sem acentos no nome, na origem, no canal e nas observações.
export const matches = (r: Record, query: string) =>
  matchesText(
    [r.name, r.origin, r.saleChannel || "", r.notes].join(" "),
    query,
  );
export const status = (r: Record) =>
  r.sale !== null ? "Vendida" : r.reserved ? "Reservada" : "Disponível";
export function summarize(records: Record[], period: Period) {
  const rows = movements(records).filter((r) => inPeriod(r.date, period));
  const sales = records.filter(
    (r) =>
      r.kind === "piece" && r.sale !== null && inPeriod(r.saleDate, period),
  );
  return {
    income: rows.reduce((s, r) => s + Math.max(r.value, 0), 0),
    expense: rows.reduce((s, r) => s - Math.min(r.value, 0), 0),
    profit: sales.reduce((s, r) => s + (profit(r) ?? 0), 0),
    unknown: sales.filter((r) => profit(r) === null).length,
    pending: sales
      .filter((r) => !r.received)
      .reduce((s, r) => s + r.sale! - r.fees, 0),
  };
}
export function csv(rows: unknown[][]) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((value) => {
            let text = String(value ?? "");
            if (/^[\s]*[=+@\-]/.test(text)) text = "'" + text;
            return '"' + text.replaceAll('"', '""') + '"';
          })
          .join(";"),
      )
      .join("\r\n")
  );
}
export function exportPieces(records: Record[]) {
  return csv([
    [
      "Nome",
      "Situação",
      "Data da compra",
      "Origem",
      "Custo (R$)",
      "Preço anunciado (R$)",
      "Venda (R$)",
      "Taxas (R$)",
      "Data da venda",
      "Recebimento",
      "Resultado (R$)",
      "Observações",
    ],
    ...records
      .filter((r) => r.kind === "piece")
      .map((r) => [
        r.name,
        status(r),
        r.date,
        r.origin,
        r.cost === null ? "" : (r.cost / 100).toFixed(2),
        r.listPrice == null ? "" : (r.listPrice / 100).toFixed(2),
        r.sale === null ? "" : (r.sale / 100).toFixed(2),
        (r.fees / 100).toFixed(2),
        r.saleDate,
        r.received,
        profit(r) === null ? "" : (profit(r)! / 100).toFixed(2),
        r.notes,
      ]),
  ]);
}
export function exportMovements(records: Record[], period: Period) {
  return csv([
    ["Data", "Descrição", "Tipo", "Valor (R$)"],
    ...movements(records)
      .filter((r) => inPeriod(r.date, period))
      .map((r) => [
        r.date,
        r.name,
        r.value < 0 ? "Saída" : "Entrada",
        (Math.abs(r.value) / 100).toFixed(2),
      ]),
  ]);
}
export function downloadCsv(content: string, name: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
