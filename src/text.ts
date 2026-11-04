import { type Record, daysBetween } from "./domain";
// Textos de tempo usados nas listas e no detalhe da peça.
export const days = (n: number) => (n === 1 ? "1 dia" : `${n} dias`);
export const ago = (date: string, on: string) => {
  const n = daysBetween(date, on);
  return n <= 0 ? "desde hoje" : `há ${days(n)}`;
};
export function inStock(r: Record, on: string) {
  const n = daysBetween(r.date, on);
  return n <= 0 ? "Entrou hoje no estoque" : `Há ${days(n)} no estoque`;
}
