import { useEffect, useState } from "react";
export type Tab = "resumo" | "estoque" | "movimentacoes";
export type StockSection = "a-venda" | "a-receber" | "vendidas";
export type Route =
  | { name: "resumo" }
  | { name: "estoque"; section?: StockSection }
  | { name: "movimentacoes" }
  | { name: "peca"; id: string }
  | { name: "editar"; id?: string }
  | { name: "configuracoes" }
  | { name: "lojas" };
export const tabs: Tab[] = ["resumo", "estoque", "movimentacoes"];
const sections: StockSection[] = ["a-venda", "a-receber", "vendidas"];
// Rotas ficam no fragmento do endereço para sobreviver a recarregamentos
// sem exigir configuração no servidor.
export function parseRoute(hash: string): Route {
  const [name = "", param = ""] = hash.replace(/^#\/?/, "").split("/");
  const id = decodeURIComponent(param);
  switch (name) {
    case "estoque":
      return sections.includes(id as StockSection)
        ? { name, section: id as StockSection }
        : { name };
    case "movimentacoes":
    case "configuracoes":
    case "lojas":
      return { name };
    case "peca":
      return id ? { name, id } : { name: "estoque" };
    case "editar":
      return id ? { name, id } : { name };
    default:
      return { name: "resumo" };
  }
}
export function routeHash(route: Route) {
  const param =
    route.name === "peca" || route.name === "editar"
      ? route.id
      : route.name === "estoque"
        ? route.section
        : undefined;
  return "#/" + route.name + (param ? "/" + encodeURIComponent(param) : "");
}
// Navegação por estado + History API. A profundidade guardada no histórico
// indica se "voltar" ainda está dentro do aplicativo.
export function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    if (typeof history.state?.depth !== "number")
      history.replaceState({ depth: 0 }, "", routeHash(route));
    const sync = () => setRoute(parseRoute(location.hash));
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const go = (next: Route, replace = false) => {
    const depth = (history.state?.depth ?? 0) + (replace ? 0 : 1);
    if (replace) history.replaceState({ depth }, "", routeHash(next));
    else history.pushState({ depth }, "", routeHash(next));
    setRoute(next);
    window.scrollTo(0, 0);
  };
  const back = (fallback: Route) => {
    if ((history.state?.depth ?? 0) > 0) history.back();
    else go(fallback, true);
  };
  return { route, go, back };
}
