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
  | { name: "lojas" }
  | { name: "uso" };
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
    case "uso":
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
// Como cada tela entra: pela direita (detalhe, edição, configurações) ou de
// baixo (nova peça). As abas ficam no nível 0.
export type Motion = "right" | "up";
function place(r: Route): { depth: number; motion: Motion | null } {
  switch (r.name) {
    case "peca":
    case "configuracoes":
      return { depth: 1, motion: "right" };
    case "lojas":
    case "uso":
      return { depth: 2, motion: "right" };
    case "editar":
      return r.id ? { depth: 2, motion: "right" } : { depth: 1, motion: "up" };
    default:
      return { depth: 0, motion: null };
  }
}
// Abrir uma tela mais funda anima a que entra; voltar anima a que sai, no
// sentido inverso. Nova peça salva vira a peça: a edição desce.
export function transition(
  from: Route,
  to: Route,
): { open: boolean; motion: Motion } | null {
  if (routeHash(from) === routeHash(to)) return null;
  const a = place(from),
    b = place(to);
  if (b.depth > a.depth && b.motion) return { open: true, motion: b.motion };
  if (b.depth < a.depth && a.motion) return { open: false, motion: a.motion };
  if (a.motion === "up") return { open: false, motion: "up" };
  if (b.motion === "up") return { open: true, motion: "up" };
  return null;
}
// Rolagem de antes de go() levar a página ao topo, para a tela que sai
// continuar onde estava durante a animação. Vale só logo após a troca.
let scrolled: { y: number; at: number } | null = null;
export function takeScrollBefore() {
  const y = scrolled && performance.now() - scrolled.at < 200 ? scrolled.y : 0;
  scrolled = null;
  return y;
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
    scrolled = { y: window.scrollY, at: performance.now() };
    setRoute(next);
    window.scrollTo(0, 0);
  };
  const back = (fallback: Route) => {
    if ((history.state?.depth ?? 0) > 0) history.back();
    else go(fallback, true);
  };
  return { route, go, back };
}
