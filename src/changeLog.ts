import { type Record } from "./domain";
import { type UsageEvent, recordEvents, usageLabel } from "./usage";
// Registro do que mudou nas peças: cada cadastro, alteração e exclusão, com o
// nome da peça e quais informações mudaram, sem os valores. Espelhado em
// firestore.rules (validChange): ações, origens, eventos e grupos novos
// entram lá também.
export const changeActions = ["create", "update", "delete"] as const;
export type ChangeAction = (typeof changeActions)[number];
// Por onde a mudança foi feita: telas do app, formulário preenchido a partir
// de um link de anúncio, ou a atualização do estoque pelo Enjoei.
export const changeVias = ["app", "link", "enjoei"] as const;
export type Via = (typeof changeVias)[number];
// O que as gravações de peça podem representar (ver recordEvents).
export const changeEvents = [
  "peca_criada",
  "peca_editada",
  "peca_excluida",
  "venda_registrada",
  "venda_desfeita",
  "recebimento",
  "custo_informado",
  "foto_adicionada",
] as const satisfies readonly UsageEvent[];
// Informações da peça, agrupadas como a pessoa as vê, e os campos de cada uma.
const groups = {
  name: ["name"],
  cost: ["cost"],
  date: ["date"],
  purchasePlace: ["origin", "purchaseStoreId"],
  notes: ["notes"],
  historical: ["historical"],
  reserved: ["reserved"],
  sale: ["sale", "fees", "saleDate"],
  received: ["received"],
  salePlace: ["saleChannel", "saleStoreId", "saleStoreOther"],
  listPrice: ["listPrice"],
  listing: ["listingStoreIds"],
  photos: ["photos"],
  enjoei: ["enjoeiId"],
} satisfies { [group: string]: (keyof Record)[] };
export type ChangeField = keyof typeof groups;
export const changeFields = Object.keys(groups) as ChangeField[];
const fieldLabel: { [f in ChangeField]: string } = {
  name: "nome",
  cost: "valor de compra",
  date: "data da compra",
  purchasePlace: "onde comprou",
  notes: "observações",
  historical: "peça que já tinha",
  reserved: "reserva",
  sale: "venda",
  received: "recebimento",
  salePlace: "onde vendeu",
  listPrice: "preço anunciado",
  listing: "lugares de anúncio",
  photos: "fotos",
  enjoei: "vínculo com o Enjoei",
};
export type Change = {
  action: ChangeAction;
  recordId: string;
  name: string;
  via: Via;
  what: UsageEvent[];
  fields: ChangeField[];
};
// at: momento da gravação no servidor, em milissegundos.
export type LoggedChange = Change & { at: number; version: string };
// Vazio, ausente e lista vazia são a mesma coisa para saber se mudou.
const plain = (v: unknown) =>
  JSON.stringify(
    v === undefined || v === "" || (Array.isArray(v) && !v.length) ? null : v,
  );
export const changedFields = (before: Record, after: Record) =>
  changeFields.filter((f) =>
    groups[f].some((key) => plain(before[key]) !== plain(after[key])),
  );
// A entrada do registro para uma gravação. Só peças entram.
export function describeChange(
  before: Record | undefined,
  after: Record,
  removed: boolean,
  via: Via,
): Change | null {
  if (after.kind !== "piece") return null;
  return {
    action: removed ? "delete" : before ? "update" : "create",
    recordId: after.id,
    name: after.name,
    via,
    what: recordEvents(before, after, removed),
    fields: before && !removed ? changedFields(before, after) : [],
  };
}
const within = <T extends string>(list: readonly T[], v: unknown): v is T =>
  (list as readonly unknown[]).includes(v);
// Leitura tolerante: entrada que não dá para entender é ignorada.
export function parseChange(data: unknown, at: number): LoggedChange | null {
  const raw = (data && typeof data === "object" ? data : {}) as {
    [key: string]: unknown;
  };
  if (
    !within(changeActions, raw.action) ||
    typeof raw.name !== "string" ||
    typeof raw.recordId !== "string" ||
    !Number.isFinite(at)
  )
    return null;
  const items = (v: unknown) => (Array.isArray(v) ? v : []);
  return {
    at,
    action: raw.action,
    recordId: raw.recordId,
    name: raw.name.slice(0, 120),
    via: within(changeVias, raw.via) ? raw.via : "app",
    what: items(raw.what).filter((e) => within(changeEvents, e)),
    fields: items(raw.fields).filter((f) => within(changeFields, f)),
    version: typeof raw.version === "string" ? raw.version.slice(0, 20) : "",
  };
}
const viaText: { [v in Via]: string } = {
  app: "pelo formulário",
  link: "por link de anúncio",
  enjoei: "pela atualização do Enjoei",
};
// Frase da entrada, como aparece no painel. many: a mesma mudança em várias
// peças de uma vez.
export function changeText(c: Change, many = false) {
  const s = many ? "s" : "";
  if (c.action === "create") return `Cadastrada${s} ${viaText[c.via]}`;
  const enjoei = c.via === "enjoei" ? " " + viaText.enjoei : "";
  if (c.action === "delete") return `Excluída${s}${enjoei}`;
  const main = c.what.find(
    (e) => e !== "foto_adicionada" && e !== "peca_editada",
  );
  if (main) return usageLabel[main] + enjoei;
  const fields = c.fields.map((f) => fieldLabel[f]).join(", ");
  return `Alterada${s}${enjoei}` + (fields ? ": " + fields : "");
}
export type ChangeRow = {
  key: string;
  at: number;
  title: string;
  text: string;
};
// Linhas do registro, da mais nova para a mais antiga. A atualização pelo
// Enjoei faz a mesma mudança em muitas peças em poucos segundos: essas
// entradas viram uma linha só, com a quantidade.
export function changeRows(items: LoggedChange[]): ChangeRow[] {
  const same = (a: LoggedChange, b: LoggedChange) =>
    a.via === "enjoei" &&
    b.via === "enjoei" &&
    Math.abs(a.at - b.at) <= 120_000 &&
    changeText(a) === changeText(b);
  const rows: ChangeRow[] = [];
  let run: LoggedChange[] = [];
  const close = () => {
    const first = run[0];
    if (first)
      rows.push({
        key: `${first.at}-${first.recordId}-${rows.length}`,
        at: first.at,
        title: run.length > 1 ? `${run.length} peças` : first.name,
        text: changeText(first, run.length > 1),
      });
    run = [];
  };
  for (const c of [...items].sort((a, b) => b.at - a.at)) {
    if (run.length && !same(run[run.length - 1], c)) close();
    run.push(c);
  }
  close();
  return rows;
}
// Totais do período (em milissegundos, inclusive): como as peças entraram e
// quantas foram alteradas e excluídas.
export function changeReport(items: LoggedChange[], from: number, to: number) {
  const inside = items
    .filter((c) => c.at >= from && c.at <= to)
    .sort((a, b) => b.at - a.at);
  const count = (action: ChangeAction, via?: Via) =>
    inside.filter((c) => c.action === action && (!via || c.via === via)).length;
  return {
    items: inside,
    created: [
      { label: "Pelo formulário, à mão", count: count("create", "app") },
      {
        label: "Pelo formulário, com “Importar de um anúncio”",
        count: count("create", "link"),
      },
      {
        label: "Pela atualização do estoque pelo Enjoei",
        count: count("create", "enjoei"),
      },
    ],
    updated: count("update"),
    deleted: count("delete"),
  };
}
