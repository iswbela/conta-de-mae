import { describe, it, expect } from "vitest";
import { parseRoute, routeHash, transition, type Route } from "./navigation";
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
      { name: "uso" },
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
describe("animação entre telas", () => {
  it("detalhe e edição entram pela direita e saem para a direita", () => {
    expect(transition({ name: "estoque" }, { name: "peca", id: "1" })).toEqual({
      open: true,
      motion: "right",
    });
    expect(
      transition({ name: "peca", id: "1" }, { name: "editar", id: "1" }),
    ).toEqual({ open: true, motion: "right" });
    expect(
      transition({ name: "editar", id: "1" }, { name: "peca", id: "1" }),
    ).toEqual({ open: false, motion: "right" });
    expect(transition({ name: "peca", id: "1" }, { name: "estoque" })).toEqual({
      open: false,
      motion: "right",
    });
  });
  it("nova peça sobe e desce, inclusive ao virar a peça salva", () => {
    expect(transition({ name: "resumo" }, { name: "editar" })).toEqual({
      open: true,
      motion: "up",
    });
    expect(transition({ name: "editar" }, { name: "resumo" })).toEqual({
      open: false,
      motion: "up",
    });
    expect(transition({ name: "editar" }, { name: "peca", id: "1" })).toEqual({
      open: false,
      motion: "up",
    });
  });
  it("troca de aba não anima", () => {
    expect(transition({ name: "resumo" }, { name: "estoque" })).toBeNull();
    expect(transition({ name: "estoque" }, { name: "estoque" })).toBeNull();
  });
});
