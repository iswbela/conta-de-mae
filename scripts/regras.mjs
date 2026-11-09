// Confere firestore.rules com pedidos simulados, pela API de regras do
// Firebase (a mesma do simulador do console). Nada é lido nem gravado no
// banco e nada é publicado: os pedidos e o exists() são de mentira.
//
//   npm run regras
//
// Rode antes de publicar as regras, e sempre que entrar um evento de uso
// novo: o caso com todos os eventos mostra se a conferência ainda cabe no
// limite de 1000 expressões por pedido.
import { readFileSync } from "node:fs";
import { accessToken, fail, project } from "./credencial.mjs";

const rules = readFileSync(
  new URL("../firestore.rules", import.meta.url),
  "utf8",
).replace(/\r\n/g, "\n");
const headers = {
  authorization: `Bearer ${accessToken()}`,
  "x-goog-user-project": project,
  "content-type": "application/json",
};
const api = "https://firebaserules.googleapis.com/v1/";
const events = [...rules.matchAll(/c\.get\('([a-z_]+)', 0\) is int/g)].map(
  (m) => m[1],
);
const doc = (path) => `/databases/(default)/documents/${path}`;
const user = (uid, claims = {}) => ({ uid, token: { sub: uid, ...claims } });
const adm = user("adm", { admin: true });
const mae = user("mae");
const day = "2026-11-09";
const usagePath = doc(`users/mae/usage/${day}`);
const usage = (counts, more = {}) => ({
  data: { day, version: "1.3.0", counts, ...more },
});
// Hora do pedido simulado: uma data em texto vale como a hora do servidor.
const now = `${day}T12:00:00Z`;
const logPath = doc("users/mae/log/abc");
const change = (more = {}) => ({
  data: {
    at: now,
    action: "update",
    recordId: "r1",
    name: "Peça",
    via: "app",
    what: ["peca_editada", "foto_adicionada"],
    fields: ["listPrice", "photos"],
    version: "1.4.0",
    ...more,
  },
});
const record = {
  id: "r1",
  name: "Peça",
  kind: "piece",
  cost: 3590,
  date: day,
  origin: "",
  notes: "",
  historical: false,
  reserved: false,
  sale: null,
  fees: 0,
  saleDate: "",
  received: "",
};
const read = (auth, method, path) => ({ auth, method, path });
const write = (auth, method, path, resource) => ({
  auth,
  method,
  path,
  resource,
});
// [descrição, esperado, pedido, opções]. Opções: liberada (a conta está em
// allowedUsers; padrão sim) e existente (documento já gravado).
const cases = [
  [
    "admin lê a lista de liberadas",
    "ALLOW",
    read(adm, "get", doc("allowedUsers/mae")),
  ],
  [
    "admin lista as liberadas",
    "ALLOW",
    read(adm, "list", doc("allowedUsers/mae")),
  ],
  [
    "conta comum não lê a lista",
    "DENY",
    read(mae, "get", doc("allowedUsers/mae")),
  ],
  [
    "admin: false não lê a lista",
    "DENY",
    read(user("mae", { admin: false }), "get", doc("allowedUsers/mae")),
  ],
  [
    'admin: "true" em texto não lê a lista',
    "DENY",
    read(user("mae", { admin: "true" }), "get", doc("allowedUsers/mae")),
  ],
  [
    "sem login não lê a lista",
    "DENY",
    { method: "get", path: doc("allowedUsers/mae") },
  ],
  [
    "admin não grava na lista",
    "DENY",
    write(adm, "create", doc("allowedUsers/x"), { data: { ok: true } }),
  ],
  ["admin lê o uso de outra conta", "ALLOW", read(adm, "get", usagePath)],
  ["admin lista o uso de outra conta", "ALLOW", read(adm, "list", usagePath)],
  [
    "admin não lê registros de outra conta",
    "DENY",
    read(adm, "get", doc("users/mae/records/r1")),
  ],
  [
    "admin não lê lojas de outra conta",
    "DENY",
    read(adm, "list", doc("users/mae/stores/s1")),
  ],
  [
    "admin não lê o perfil de outra conta",
    "DENY",
    read(adm, "get", doc("users/mae/settings/profile")),
  ],
  [
    "admin não grava o uso de outra conta",
    "DENY",
    write(adm, "create", usagePath, usage({ tela_resumo: 1 })),
  ],
  ["dona não lê o próprio uso", "DENY", read(mae, "get", usagePath)],
  [
    "dona cria o uso do dia",
    "ALLOW",
    write(mae, "create", usagePath, usage({ tela_resumo: 2, peca_criada: 1 })),
  ],
  [
    "dona atualiza o uso do dia",
    "ALLOW",
    write(mae, "update", usagePath, usage({ tela_resumo: 5, busca: 1 })),
    { existente: usage({ tela_resumo: 2 }) },
  ],
  [
    `dia com todos os ${events.length} eventos (limite de expressões)`,
    "ALLOW",
    write(
      mae,
      "update",
      usagePath,
      usage(Object.fromEntries(events.map((e, i) => [e, i + 1]))),
    ),
    { existente: usage({ tela_resumo: 2 }) },
  ],
  [
    "uso sem versão",
    "ALLOW",
    write(mae, "create", usagePath, { data: { day, counts: { busca: 1 } } }),
  ],
  [
    "evento desconhecido",
    "DENY",
    write(mae, "create", usagePath, usage({ tela_resumo: 1, outra_coisa: 1 })),
  ],
  [
    "contagem em texto",
    "DENY",
    write(mae, "create", usagePath, usage({ tela_resumo: "3" })),
  ],
  [
    "contagem fracionada",
    "DENY",
    write(mae, "create", usagePath, usage({ tela_resumo: 1.5 })),
  ],
  [
    "contagem que é um mapa",
    "DENY",
    write(mae, "create", usagePath, usage({ tela_resumo: { nome: "Peça X" } })),
  ],
  [
    "dia diferente do documento",
    "DENY",
    write(mae, "create", usagePath, {
      data: { day: "2026-11-08", counts: {} },
    }),
  ],
  [
    "documento que não é um dia",
    "DENY",
    write(mae, "create", doc("users/mae/usage/qualquer"), {
      data: { day: "qualquer", counts: {} },
    }),
  ],
  [
    "campo a mais no uso",
    "DENY",
    write(mae, "create", usagePath, usage({ busca: 1 }, { nome: "Peça X" })),
  ],
  [
    "counts que não é mapa",
    "DENY",
    write(mae, "create", usagePath, { data: { day, counts: 5 } }),
  ],
  [
    "outra conta não grava o uso da mãe",
    "DENY",
    write(user("outra"), "create", usagePath, usage({ busca: 1 })),
  ],
  [
    "conta não liberada não grava uso",
    "DENY",
    write(mae, "create", usagePath, usage({ busca: 1 })),
    { liberada: false },
  ],
  [
    "dona não apaga o uso",
    "DENY",
    read(mae, "delete", usagePath),
    { existente: usage({ busca: 1 }) },
  ],
  // O que já existia continua valendo.
  [
    "dona cria um registro válido",
    "ALLOW",
    write(mae, "create", doc("users/mae/records/r1"), { data: record }),
  ],
  [
    "registro com valor em texto",
    "DENY",
    write(mae, "create", doc("users/mae/records/r1"), {
      data: { ...record, cost: "35,90" },
    }),
  ],
  [
    "dona lê os próprios registros",
    "ALLOW",
    read(mae, "list", doc("users/mae/records/r1")),
  ],
  [
    "outra conta não lê os registros da mãe",
    "DENY",
    read(user("outra"), "get", doc("users/mae/records/r1")),
  ],
  [
    "conta não liberada não lê registros",
    "DENY",
    read(mae, "list", doc("users/mae/records/r1")),
    { liberada: false },
  ],
  [
    "perfil com aviso desativado",
    "ALLOW",
    write(mae, "create", doc("users/mae/settings/profile"), {
      data: { enjoei: "", costReminderOff: true },
    }),
  ],
  // Registro das peças.
  [
    "dona registra uma alteração de peça",
    "ALLOW",
    write(mae, "create", logPath, change()),
  ],
  [
    "dona registra um cadastro pela atualização do Enjoei",
    "ALLOW",
    write(
      mae,
      "create",
      logPath,
      change({
        action: "create",
        via: "enjoei",
        what: ["peca_criada"],
        fields: [],
      }),
    ),
  ],
  [
    "dona registra uma exclusão",
    "ALLOW",
    write(
      mae,
      "create",
      logPath,
      change({ action: "delete", what: ["peca_excluida"], fields: [] }),
    ),
  ],
  [
    "registro com hora que não é a do servidor",
    "DENY",
    write(mae, "create", logPath, change({ at: "2026-11-01T12:00:00Z" })),
  ],
  [
    "registro com hora em número",
    "DENY",
    write(mae, "create", logPath, change({ at: 1794225600000 })),
  ],
  [
    "registro com ação desconhecida",
    "DENY",
    write(mae, "create", logPath, change({ action: "outra" })),
  ],
  [
    "registro com origem desconhecida",
    "DENY",
    write(mae, "create", logPath, change({ via: "outra" })),
  ],
  [
    "registro com evento desconhecido",
    "DENY",
    write(mae, "create", logPath, change({ what: ["tela_resumo"] })),
  ],
  [
    "registro com informação desconhecida",
    "DENY",
    write(mae, "create", logPath, change({ fields: ["valor"] })),
  ],
  [
    "registro com campo a mais (valor)",
    "DENY",
    write(mae, "create", logPath, change({ cost: 3590 })),
  ],
  [
    "registro sem nome",
    "DENY",
    write(mae, "create", logPath, change({ name: "" })),
  ],
  [
    "registro com nome longo demais",
    "DENY",
    write(mae, "create", logPath, change({ name: "x".repeat(121) })),
  ],
  [
    "registro sem versão",
    "DENY",
    write(mae, "create", logPath, {
      data: {
        at: now,
        action: "delete",
        recordId: "r1",
        name: "Peça",
        via: "app",
        what: [],
        fields: [],
      },
    }),
  ],
  [
    "dona não altera o que foi registrado",
    "DENY",
    write(mae, "update", logPath, change({ name: "Outra" })),
    { existente: change() },
  ],
  [
    "dona não apaga o registro",
    "DENY",
    read(mae, "delete", logPath),
    { existente: change() },
  ],
  ["dona não lê o registro", "DENY", read(mae, "list", logPath)],
  ["admin lê o registro de outra conta", "ALLOW", read(adm, "get", logPath)],
  [
    "admin lista o registro de outra conta",
    "ALLOW",
    read(adm, "list", logPath),
  ],
  [
    "admin não grava no registro de outra conta",
    "DENY",
    write(adm, "create", logPath, change()),
  ],
  [
    "admin não apaga o registro de outra conta",
    "DENY",
    read(adm, "delete", logPath),
    { existente: change() },
  ],
  [
    "outra conta não grava no registro da mãe",
    "DENY",
    write(user("outra"), "create", logPath, change()),
  ],
  [
    "conta não liberada não grava no registro",
    "DENY",
    write(mae, "create", logPath, change()),
    { liberada: false },
  ],
];
const response = await fetch(`${api}projects/${project}:test`, {
  method: "POST",
  headers,
  body: JSON.stringify({
    source: { files: [{ name: "firestore.rules", content: rules }] },
    testSuite: {
      testCases: cases.map(([, expectation, request, options = {}]) => ({
        expectation,
        request: { time: now, ...request },
        ...(options.existente ? { resource: options.existente } : {}),
        functionMocks: [
          {
            function: "exists",
            args: [{ anyValue: {} }],
            result: { value: options.liberada ?? true },
          },
        ],
      })),
    },
  }),
});
const result = await response.json();
if (!response.ok || !result.testResults)
  fail(
    "As regras não puderam ser testadas: " +
      JSON.stringify(result.error?.message ?? result.issues ?? result).slice(
        0,
        800,
      ),
  );
let failed = 0;
result.testResults.forEach((r, i) => {
  const ok = r.state === "SUCCESS";
  if (!ok) failed++;
  console.log(
    `${ok ? "ok   " : "FALHA"} ${cases[i][1] === "ALLOW" ? "permite" : "recusa "}  ${cases[i][0]}` +
      (ok || !r.debugMessages ? "" : "\n        " + r.debugMessages.join(" ")),
  );
});
console.log(
  `\n${cases.length - failed} de ${cases.length} casos como esperado (${events.length} eventos de uso).`,
);
// Só informa: publicar continua sendo um passo à parte.
const release = await (
  await fetch(`${api}projects/${project}/releases/cloud.firestore`, { headers })
).json();
if (release.rulesetName) {
  const ruleset = await (
    await fetch(api + release.rulesetName, { headers })
  ).json();
  const published = ruleset.source?.files?.[0]?.content.replace(/\r\n/g, "\n");
  console.log(
    published === rules
      ? `As regras publicadas em ${project} são as deste arquivo (${release.updateTime}).`
      : `As regras publicadas em ${project} são diferentes deste arquivo: falta publicar.`,
  );
}
process.exit(failed ? 1 : 0);
