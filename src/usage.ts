import { type Record, daysBetween, today } from "./domain";
import type { Route } from "./navigation";
import { sameRecord } from "./records";
// Uso do app: quantas vezes por dia cada tela, painel e ação aconteceu. Só
// contagens, sem nomes de peças nem valores. Espelhado em firestore.rules:
// um evento novo entra lá também.
export const usageEvents = [
  // Aberturas do app, pelo layout que a pessoa viu.
  "abertura_celular",
  "abertura_computador",
  "tela_resumo",
  "tela_estoque",
  "tela_movimentacoes",
  "tela_peca",
  "tela_nova_peca",
  "tela_editar_peca",
  "tela_configuracoes",
  "tela_lojas",
  // Painéis abertos pela pessoa.
  "painel_venda",
  "painel_recebimento",
  "painel_avulso",
  "painel_enjoei",
  "painel_custos",
  // Avisos que o app mostra ao abrir, e a resposta.
  "aviso_custos",
  "aviso_custos_aceito",
  "aviso_custos_adiado",
  "aviso_estoque",
  "aviso_estoque_aceito",
  "aviso_estoque_adiado",
  // Ações concluídas.
  "peca_criada",
  "peca_editada",
  "peca_excluida",
  "venda_registrada",
  "venda_desfeita",
  "recebimento",
  "custo_informado",
  "foto_adicionada",
  "avulso_salvo",
  "avulso_excluido",
  "anuncio_importado",
  "enjoei_atualizado",
  "loja_salva",
  "exportacao",
  "copia_baixada",
  "busca",
  "periodo_alterado",
  "erro_exibido",
] as const;
export type UsageEvent = (typeof usageEvents)[number];
export type Counts = { [e in UsageEvent]?: number };
export type UsageDay = { day: string; counts: Counts; version: string };
export const usageLabel: { [e in UsageEvent]: string } = {
  abertura_celular: "Aberturas no celular",
  abertura_computador: "Aberturas no computador",
  tela_resumo: "Resumo",
  tela_estoque: "Estoque",
  tela_movimentacoes: "Movimentações",
  tela_peca: "Detalhe da peça",
  tela_nova_peca: "Nova peça",
  tela_editar_peca: "Edição de peça",
  tela_configuracoes: "Configurações",
  tela_lojas: "Lojas",
  painel_venda: "Registrar venda",
  painel_recebimento: "Confirmar recebimento",
  painel_avulso: "Despesa ou entrada",
  painel_enjoei: "Atualizar do Enjoei",
  painel_custos: "Revisar peças sem valor de compra",
  aviso_custos: "Peças sem valor de compra",
  aviso_custos_aceito: "Peças sem valor de compra: revisou",
  aviso_custos_adiado: "Peças sem valor de compra: adiou",
  aviso_estoque: "Atualizar o estoque",
  aviso_estoque_aceito: "Atualizar o estoque: aceitou",
  aviso_estoque_adiado: "Atualizar o estoque: adiou",
  peca_criada: "Peça cadastrada",
  peca_editada: "Peça editada",
  peca_excluida: "Peça excluída",
  venda_registrada: "Venda registrada",
  venda_desfeita: "Venda desfeita",
  recebimento: "Recebimento confirmado",
  custo_informado: "Valor de compra informado",
  foto_adicionada: "Foto adicionada",
  avulso_salvo: "Despesa ou entrada salva",
  avulso_excluido: "Despesa ou entrada excluída",
  anuncio_importado: "Anúncio importado por link",
  enjoei_atualizado: "Estoque atualizado pelo Enjoei",
  loja_salva: "Loja salva",
  exportacao: "Exportação em CSV",
  copia_baixada: "Cópia de segurança baixada",
  busca: "Busca no Estoque",
  periodo_alterado: "Período alterado",
  erro_exibido: "Mensagem de erro exibida",
};
const screens = usageEvents.filter((e) => e.startsWith("tela_"));
const actions: UsageEvent[] = [
  "peca_criada",
  "peca_editada",
  "peca_excluida",
  "venda_registrada",
  "venda_desfeita",
  "recebimento",
  "custo_informado",
  "foto_adicionada",
  "avulso_salvo",
  "avulso_excluido",
  "anuncio_importado",
  "enjoei_atualizado",
  "loja_salva",
  "exportacao",
  "copia_baixada",
  "busca",
  "periodo_alterado",
];
// Onde a pessoa começa algo e pode desistir no meio.
const funnels: { label: string; start: UsageEvent; done: UsageEvent[] }[] = [
  { label: "Cadastrar peça", start: "tela_nova_peca", done: ["peca_criada"] },
  {
    label: "Registrar venda",
    start: "painel_venda",
    done: ["venda_registrada"],
  },
  {
    label: "Confirmar recebimento",
    start: "painel_recebimento",
    done: ["recebimento"],
  },
  {
    label: "Despesa ou entrada",
    start: "painel_avulso",
    done: ["avulso_salvo", "avulso_excluido"],
  },
  {
    label: "Atualizar do Enjoei",
    start: "painel_enjoei",
    done: ["enjoei_atualizado"],
  },
];
const reminders: {
  label: string;
  shown: UsageEvent;
  accepted: UsageEvent;
  snoozed: UsageEvent;
}[] = [
  {
    label: "Peças sem valor de compra",
    shown: "aviso_custos",
    accepted: "aviso_custos_aceito",
    snoozed: "aviso_custos_adiado",
  },
  {
    label: "Atualizar o estoque pelo Enjoei",
    shown: "aviso_estoque",
    accepted: "aviso_estoque_aceito",
    snoozed: "aviso_estoque_adiado",
  },
];
export function screenEvent(route: Route): UsageEvent | null {
  if (route.name === "uso") return null;
  if (route.name === "editar")
    return route.id ? "tela_editar_peca" : "tela_nova_peca";
  return `tela_${route.name}`;
}
const noCost = (r: Record) =>
  r.kind === "piece" && !r.historical && r.cost === null;
// O que uma gravação de registro representa, comparando o antes e o depois.
export function recordEvents(
  before: Record | undefined,
  after: Record,
  removed = false,
): UsageEvent[] {
  const piece = after.kind === "piece";
  if (removed) return [piece ? "peca_excluida" : "avulso_excluido"];
  if (!piece) return ["avulso_salvo"];
  const grew = (after.photos?.length ?? 0) > (before?.photos?.length ?? 0);
  const photo: UsageEvent[] = grew ? ["foto_adicionada"] : [];
  if (!before) return ["peca_criada", ...photo];
  // Só fotos novas, como na tela da peça: não conta como edição.
  if (grew && sameRecord({ ...after, photos: before.photos }, before))
    return photo;
  const main: UsageEvent =
    before.sale === null && after.sale !== null
      ? "venda_registrada"
      : before.sale !== null && after.sale === null
        ? "venda_desfeita"
        : !before.received && after.received
          ? "recebimento"
          : noCost(before) && !noCost(after)
            ? "custo_informado"
            : "peca_editada";
  return [main, ...photo];
}
export type Sender = (day: string, counts: Counts) => Promise<void>;
// Junta os eventos e envia poucas vezes: um tempo depois do primeiro evento
// pendente, ou quando alguém pede (o app pede ao sair da tela).
export function createTracker(send: Sender, delay = 15_000) {
  let pending = new Map<string, Counts>(),
    timer: ReturnType<typeof setTimeout> | undefined,
    stopped = false;
  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    const batch = pending;
    pending = new Map();
    for (const [day, counts] of batch)
      // Regras ainda não publicadas ou conta sem acesso: o que falhou se
      // perde e o registro para até a próxima abertura, sem insistir.
      send(day, counts).catch(() => {
        stopped = true;
      });
  };
  return {
    track(event: UsageEvent, day = today()) {
      if (stopped) return;
      const counts = pending.get(day) ?? {};
      counts[event] = (counts[event] ?? 0) + 1;
      pending.set(day, counts);
      timer ??= setTimeout(flush, delay);
    },
    flush,
    stop() {
      flush();
      stopped = true;
    },
  };
}
// Um registro por vez, o da conta real aberta. Sem ele (demonstração, tela
// de entrada), track não faz nada.
let current: ReturnType<typeof createTracker> | null = null;
export function startUsage(send: Sender) {
  current?.stop();
  const mine = (current = createTracker(send));
  return () => {
    mine.stop();
    if (current === mine) current = null;
  };
}
export const track = (event: UsageEvent) => current?.track(event);
export const flushUsage = () => current?.flush();
// Leitura tolerante: o painel ignora o que não for contagem conhecida.
export function parseUsage(day: string, data: unknown): UsageDay {
  const raw = (data && typeof data === "object" ? data : {}) as {
    counts?: unknown;
    version?: unknown;
  };
  const source = (
    raw.counts && typeof raw.counts === "object" ? raw.counts : {}
  ) as { [key: string]: unknown };
  const counts: Counts = {};
  for (const e of usageEvents) {
    const n = source[e];
    if (typeof n === "number" && Number.isInteger(n) && n > 0) counts[e] = n;
  }
  return {
    day,
    counts,
    version: typeof raw.version === "string" ? raw.version.slice(0, 20) : "",
  };
}
export type Ranked = { event: UsageEvent; label: string; count: number };
// Resumo do período (datas inclusive) para o painel da administradora.
export function usageReport(days: UsageDay[], from: string, to: string) {
  const used = days
    .filter((d) => d.day >= from && d.day <= to)
    .filter((d) => usageEvents.some((e) => d.counts[e]))
    .sort((a, b) => a.day.localeCompare(b.day));
  const n = (e: UsageEvent) =>
    used.reduce((sum, d) => sum + (d.counts[e] ?? 0), 0);
  const rank = (events: readonly UsageEvent[]): Ranked[] =>
    events
      .map((event) => ({ event, label: usageLabel[event], count: n(event) }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const last = used.at(-1);
  return {
    days: daysBetween(from, to) + 1,
    activeDays: used.length,
    lastDay: last?.day ?? "",
    version: last?.version ?? "",
    mobile: n("abertura_celular"),
    desktop: n("abertura_computador"),
    screens: rank(screens),
    actions: rank(actions),
    funnels: funnels.map((f) => ({
      label: f.label,
      started: n(f.start),
      done: f.done.reduce((sum, e) => sum + n(e), 0),
    })),
    reminders: reminders.map((r) => ({
      label: r.label,
      shown: n(r.shown),
      accepted: n(r.accepted),
      snoozed: n(r.snoozed),
    })),
    errors: n("erro_exibido"),
    unused: [...screens, ...actions]
      .filter((e) => !n(e))
      .map((e) => usageLabel[e]),
  };
}
