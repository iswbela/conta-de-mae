// Contas administradoras: custom claim "admin" no Firebase Authentication.
// O claim só pode ser alterado com credencial do projeto, por isso fica fora
// do app. Usa a sessão do gcloud; nenhuma chave é gravada em disco.
//
//   npm run admin -- listar
//   npm run admin -- definir EMAIL_OU_UID
//   npm run admin -- remover EMAIL_OU_UID
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const [action, target] = process.argv.slice(2);
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
if (
  !["listar", "definir", "remover"].includes(action) ||
  (action !== "listar" && !target)
)
  fail(
    "Uso:\n  npm run admin -- listar\n  npm run admin -- definir EMAIL_OU_UID\n  npm run admin -- remover EMAIL_OU_UID",
  );

const project =
  process.env.FIREBASE_PROJECT ||
  JSON.parse(readFileSync(new URL("../.firebaserc", import.meta.url), "utf8"))
    .projects.default;

function accessToken() {
  if (process.env.GOOGLE_OAUTH_ACCESS_TOKEN)
    return process.env.GOOGLE_OAUTH_ACCESS_TOKEN;
  try {
    return execSync("gcloud auth print-access-token", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    fail(
      "Não foi possível obter a credencial. Instale o Google Cloud CLI e entre com `gcloud auth login`, usando a conta Google dona do projeto Firebase.",
    );
  }
}
const token = accessToken();

async function call(path, body) {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${project}/${path}`,
    {
      method: body ? "POST" : "GET",
      headers: {
        authorization: `Bearer ${token}`,
        "x-goog-user-project": project,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body && JSON.stringify(body),
    },
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw Error(
      `${data.error?.message || "HTTP " + response.status} (projeto ${project})`,
    );
  return data;
}
const claims = (user) => {
  try {
    return JSON.parse(user.customAttributes || "{}");
  } catch {
    return {};
  }
};
const label = (user) => `${user.email || "(sem e-mail)"}  ${user.localId}`;

async function admins() {
  const found = [];
  let page = "";
  do {
    const data = await call(
      "accounts:batchGet?maxResults=1000" +
        (page ? "&nextPageToken=" + encodeURIComponent(page) : ""),
    );
    found.push(...(data.users ?? []).filter((u) => claims(u).admin === true));
    page = data.nextPageToken || "";
  } while (page);
  return found;
}
async function show() {
  const list = await admins();
  console.log(
    list.length
      ? `Administradoras em ${project} (${list.length}):\n` +
          list.map((u) => "  " + label(u)).join("\n")
      : `Nenhuma conta administradora em ${project}.`,
  );
  return list;
}

try {
  if (action === "listar") await show();
  else {
    const { users = [] } = await call(
      "accounts:lookup",
      target.includes("@") ? { email: [target] } : { localId: [target] },
    );
    if (users.length !== 1)
      fail(
        users.length
          ? `Há ${users.length} contas com "${target}". Informe o UID.`
          : `Conta "${target}" não encontrada em ${project}. Ela precisa ter entrado no app ao menos uma vez.`,
      );
    // Os outros claims da conta, se houver, são mantidos.
    const next = claims(users[0]);
    if (action === "definir") next.admin = true;
    else delete next.admin;
    await call("accounts:update", {
      localId: users[0].localId,
      customAttributes: JSON.stringify(next),
    });
    console.log(
      (action === "definir"
        ? `Agora é administradora: ${label(users[0])}`
        : `Deixou de ser administradora: ${label(users[0])}`) +
        "\nO acesso muda quando a conta sai e entra de novo no app (ou em até 1 hora).\n",
    );
    const list = await show();
    if (action === "definir" && list.length > 1)
      console.log(
        "\nAtenção: há mais de uma administradora. Use `remover` nas que não deveriam ser.",
      );
  }
} catch (err) {
  fail("Falhou: " + err.message);
}
