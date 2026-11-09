// Projeto do Firebase e credencial para os scripts de administração. Usa a
// sessão do Google Cloud CLI; nenhuma chave é gravada em disco.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

export const fail = (message) => {
  console.error(message);
  process.exit(1);
};
// O projeto vem de .firebaserc; FIREBASE_PROJECT escolhe outro.
export const project =
  process.env.FIREBASE_PROJECT ||
  JSON.parse(readFileSync(new URL("../.firebaserc", import.meta.url), "utf8"))
    .projects.default;
export function accessToken() {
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
