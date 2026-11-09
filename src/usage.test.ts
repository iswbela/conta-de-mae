import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Record } from "./domain";
import {
  type Counts,
  type UsageDay,
  createTracker,
  parseUsage,
  recordEvents,
  screenEvent,
  startUsage,
  track,
  usageEvents,
  usageReport,
} from "./usage";
const piece: Record = {
  id: "p-1",
  name: "Peça",
  kind: "piece",
  cost: 3590,
  date: "2026-11-02",
  origin: "",
  notes: "",
  historical: false,
  reserved: false,
  sale: null,
  fees: 0,
  saleDate: "",
  received: "",
};
const sold: Record = { ...piece, sale: 9000, saleDate: "2026-11-05" };
describe("o que cada gravação representa", () => {
  it("cadastro, com ou sem foto", () => {
    expect(recordEvents(undefined, piece)).toEqual(["peca_criada"]);
    expect(recordEvents(undefined, { ...piece, photos: ["a"] })).toEqual([
      "peca_criada",
      "foto_adicionada",
    ]);
  });
  it("venda, venda desfeita e recebimento", () => {
    expect(recordEvents(piece, sold)).toEqual(["venda_registrada"]);
    expect(recordEvents(sold, piece)).toEqual(["venda_desfeita"]);
    expect(recordEvents(sold, { ...sold, received: "2026-11-06" })).toEqual([
      "recebimento",
    ]);
  });
  it("venda já recebida conta como venda", () =>
    expect(recordEvents(piece, { ...sold, received: "2026-11-05" })).toEqual([
      "venda_registrada",
    ]));
  it("valor de compra informado ou peça marcada como já minha", () => {
    const noCost = { ...piece, cost: null };
    expect(recordEvents(noCost, piece)).toEqual(["custo_informado"]);
    expect(recordEvents(noCost, { ...noCost, historical: true })).toEqual([
      "custo_informado",
    ]);
  });
  it("só fotos novas não contam como edição", () => {
    expect(recordEvents(piece, { ...piece, photos: ["a"] })).toEqual([
      "foto_adicionada",
    ]);
    expect(recordEvents(piece, { ...piece, name: "Outra" })).toEqual([
      "peca_editada",
    ]);
    expect(
      recordEvents(piece, { ...piece, name: "Outra", photos: ["a"] }),
    ).toEqual(["peca_editada", "foto_adicionada"]);
  });
  it("exclusão e avulsos", () => {
    const expense: Record = { ...piece, kind: "expense" };
    expect(recordEvents(piece, piece, true)).toEqual(["peca_excluida"]);
    expect(recordEvents(undefined, expense)).toEqual(["avulso_salvo"]);
    expect(recordEvents(expense, expense, true)).toEqual(["avulso_excluido"]);
  });
});
describe("tela de cada rota", () => {
  it("separa nova peça de edição e não conta o painel de uso", () => {
    expect(screenEvent({ name: "estoque", section: "vendidas" })).toBe(
      "tela_estoque",
    );
    expect(screenEvent({ name: "editar" })).toBe("tela_nova_peca");
    expect(screenEvent({ name: "editar", id: "1" })).toBe("tela_editar_peca");
    expect(screenEvent({ name: "uso" })).toBeNull();
  });
});
describe("envio das contagens", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const sender = (fails = false) => {
    const sent: [string, Counts][] = [];
    const send = vi.fn((day: string, counts: Counts) => {
      sent.push([day, counts]);
      return fails ? Promise.reject(Error("negado")) : Promise.resolve();
    });
    return { sent, send };
  };
  it("junta os eventos e envia uma vez, separando por dia", () => {
    const { sent, send } = sender();
    const t = createTracker(send, 1000);
    t.track("tela_resumo", "2026-11-09");
    t.track("tela_resumo", "2026-11-09");
    t.track("venda_registrada", "2026-11-09");
    t.track("tela_estoque", "2026-11-10");
    expect(send).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(sent).toEqual([
      ["2026-11-09", { tela_resumo: 2, venda_registrada: 1 }],
      ["2026-11-10", { tela_estoque: 1 }],
    ]);
    vi.advanceTimersByTime(5000);
    expect(send).toHaveBeenCalledTimes(2);
  });
  it("envia na hora quando pedem e não repete o que já foi", () => {
    const { sent, send } = sender();
    const t = createTracker(send, 1000);
    t.track("busca", "2026-11-09");
    t.flush();
    t.flush();
    vi.advanceTimersByTime(1000);
    expect(sent).toEqual([["2026-11-09", { busca: 1 }]]);
  });
  it("para de registrar depois de uma recusa", async () => {
    const { send } = sender(true);
    const t = createTracker(send, 1000);
    t.track("busca", "2026-11-09");
    t.flush();
    await vi.runAllTimersAsync();
    t.track("busca", "2026-11-09");
    t.flush();
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("sem conta aberta, não registra; ao encerrar, envia o pendente", () => {
    const { sent, send } = sender();
    track("tela_resumo");
    const stop = startUsage(send);
    track("tela_lojas");
    stop();
    track("tela_resumo");
    vi.runAllTimers();
    expect(sent.map(([, counts]) => counts)).toEqual([{ tela_lojas: 1 }]);
  });
});
describe("leitura das contagens", () => {
  it("ignora o que não é contagem conhecida", () =>
    expect(
      parseUsage("2026-11-09", {
        day: "2026-11-09",
        version: "1.3.0",
        counts: {
          tela_resumo: 3,
          busca: "7",
          venda_registrada: -1,
          tela_lojas: 1.5,
          outra: 9,
        },
      }),
    ).toEqual({
      day: "2026-11-09",
      version: "1.3.0",
      counts: { tela_resumo: 3 },
    }));
  it("aceita documento vazio ou estranho", () => {
    expect(parseUsage("2026-11-09", null).counts).toEqual({});
    expect(parseUsage("2026-11-09", { counts: 5, version: 2 })).toEqual({
      day: "2026-11-09",
      counts: {},
      version: "",
    });
  });
});
describe("resumo do período", () => {
  const days: UsageDay[] = [
    {
      day: "2026-10-01",
      version: "1.3.0",
      counts: { tela_resumo: 50, abertura_computador: 9 },
    },
    {
      day: "2026-11-07",
      version: "1.3.0",
      counts: {
        abertura_celular: 3,
        tela_resumo: 4,
        tela_estoque: 6,
        tela_nova_peca: 4,
        peca_criada: 1,
        painel_avulso: 2,
        avulso_salvo: 1,
        avulso_excluido: 1,
        aviso_estoque: 3,
        aviso_estoque_adiado: 2,
      },
    },
    {
      day: "2026-11-09",
      version: "1.3.1",
      counts: {
        abertura_celular: 1,
        abertura_computador: 1,
        tela_estoque: 2,
        peca_criada: 1,
        erro_exibido: 2,
      },
    },
    { day: "2026-11-08", version: "1.3.0", counts: {} },
  ];
  const report = usageReport(days, "2026-11-03", "2026-11-09");
  it("considera só os dias do período que tiveram uso", () => {
    expect(report.days).toBe(7);
    expect(report.activeDays).toBe(2);
    expect(report.lastDay).toBe("2026-11-09");
    expect(report.version).toBe("1.3.1");
    expect([report.mobile, report.desktop]).toEqual([4, 1]);
    expect(report.errors).toBe(2);
  });
  it("ordena telas e ações da mais usada para a menos", () => {
    expect(report.screens.map((r) => [r.event, r.count])).toEqual([
      ["tela_estoque", 8],
      ["tela_nova_peca", 4],
      ["tela_resumo", 4],
    ]);
    expect(report.actions.map((r) => [r.event, r.count])).toEqual([
      ["peca_criada", 2],
      ["avulso_excluido", 1],
      ["avulso_salvo", 1],
    ]);
  });
  it("compara o que foi aberto com o que foi concluído", () => {
    const by = (label: string) => report.funnels.find((f) => f.label === label);
    expect(by("Cadastrar peça")).toMatchObject({ started: 4, done: 2 });
    expect(by("Despesa ou entrada")).toMatchObject({ started: 2, done: 2 });
    expect(by("Registrar venda")).toMatchObject({ started: 0, done: 0 });
  });
  it("mostra a resposta aos avisos e o que ficou sem uso", () => {
    expect(report.reminders[1]).toMatchObject({
      shown: 3,
      accepted: 0,
      snoozed: 2,
    });
    expect(report.unused).toContain("Movimentações");
    expect(report.unused).toContain("Venda registrada");
    expect(report.unused).not.toContain("Estoque");
  });
});
describe("regras do Firestore", () => {
  // As regras só aceitam os eventos que conhecem: a lista de chaves e a
  // conferência de cada valor precisam acompanhar usageEvents. Se elas
  // ainda cabem no limite de expressões, quem confere é `npm run regras`.
  it("conhecem todos os eventos, e só eles", () => {
    const rules = readFileSync("firestore.rules", "utf8");
    const named = [...rules.matchAll(/c\.get\('([a-z_]+)', 0\) is int/g)].map(
      (m) => m[1],
    );
    expect(named.sort()).toEqual([...usageEvents].sort());
    const listed = rules
      .slice(rules.indexOf("c.keys().hasOnly(["))
      .split("])")[0]
      .match(/'[a-z_]+'/g)!
      .map((k) => k.slice(1, -1));
    expect(listed.sort()).toEqual([...usageEvents].sort());
  });
});
