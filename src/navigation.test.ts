import { describe, it, expect } from "vitest";
import { parseRoute, routeHash, type Route } from "./navigation";
describe("navegação", () => {
  it("lê e escreve as rotas no endereço", () => {
    const routes: Route[] = [
      { name: "resumo" },
      { name: "estoque" },
      { name: "estoque", section: "a-receber" },
      { name: "movimentacoes" },
      { name: "peca", id: "abc-1" },
      { name: "editar" },
      { name: "editar", id: "abc-1" },
      { name: "configuracoes" },
      { name: "lojas" },
    ];
    for (const route of routes)
      expect(parseRoute(routeHash(route))).toEqual(route);
  });
  it("cai no resumo com endereço desconhecido", () => {
    expect(parseRoute("")).toEqual({ name: "resumo" });
    expect(parseRoute("#/qualquer")).toEqual({ name: "resumo" });
    expect(parseRoute("#/estoque/outra")).toEqual({ name: "estoque" });
  });
});
