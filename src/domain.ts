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
  saleChannel?: string;
};
export const money = (n: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    n / 100,
  );
export function cents(s: string) {
  if (!/^\d+([.,]\d{1,2})?$/.test(s))
    throw Error("Informe um valor positivo com até duas casas decimais.");
  const [whole, fraction = ""] = s.replace(",", ".").split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(result) || result > 99999999999)
    throw Error("Valor acima do limite permitido.");
  return result;
}
export function profit(r: Record) {
  return r.sale === null || r.cost === null ? null : r.sale - r.fees - r.cost;
}
export function movements(records: Record[]) {
  return records
    .flatMap((r) => {
      const rows: { id: string; name: string; date: string; value: number }[] =
        [];
      if (r.kind !== "piece")
        rows.push({
          id: r.id,
          name: r.name,
          date: r.date,
          value: (r.cost || 0) * (r.kind === "income" ? 1 : -1),
        });
      else {
        if (!r.historical && r.cost !== null)
          rows.push({
            id: r.id + "purchase",
            name: "Compra · " + r.name,
            date: r.date,
            value: -r.cost,
          });
        if (r.sale !== null && r.received)
          rows.push({
            id: r.id + "sale",
            name: "Venda · " + r.name,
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
