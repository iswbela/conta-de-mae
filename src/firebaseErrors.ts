const code = (err: unknown) =>
  err && typeof err === "object" && "code" in err ? String(err.code) : "";
// Fechar a janela do Google não é um erro para a usuária.
export const ignoredAuthError = (err: unknown) =>
  ["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(
    code(err),
  );
export const popupBlocked = (err: unknown) =>
  code(err) === "auth/popup-blocked";
export function authMessage(err: unknown) {
  switch (code(err)) {
    case "auth/network-request-failed":
      return "Sem conexão. Verifique a internet e tente novamente.";
    case "auth/unauthorized-domain":
      return "Este endereço não está autorizado no Firebase Authentication.";
    case "auth/operation-not-allowed":
      return "Este jeito de entrar não está ativado no Firebase.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "E-mail ou senha incorretos.";
    case "auth/invalid-email":
    case "auth/missing-email":
      return "Confira o e-mail digitado.";
    case "auth/missing-password":
      return "Informe a senha.";
    case "auth/weak-password":
      return "A senha precisa ter pelo menos 6 caracteres.";
    case "auth/email-already-in-use":
      return "Já existe uma conta com este e-mail. Entre ou use “Esqueci a senha”.";
    case "auth/too-many-requests":
      return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
    case "auth/user-disabled":
      return "Esta conta foi desativada.";
    default:
      return "Não foi possível entrar. Tente novamente.";
  }
}
export function cloudMessage(err: unknown) {
  if (err instanceof ConflictError) return err.message;
  switch (code(err)) {
    case "permission-denied":
      return "Acesso não autorizado para esta conta.";
    case "unavailable":
    case "deadline-exceeded":
      return "Sem conexão com o servidor. Tente novamente em instantes.";
    case "unauthenticated":
      return "Sua sessão expirou. Entre novamente.";
    case "resource-exhausted":
    case "storage/quota-exceeded":
      return "Limite de uso do servidor atingido. Tente mais tarde.";
    case "storage/unauthorized":
      return "Sem permissão para guardar esta foto.";
    case "storage/retry-limit-exceeded":
      return "Sem conexão para enviar as fotos. Tente novamente.";
    default:
      return err instanceof Error && !code(err)
        ? err.message
        : "Não foi possível salvar. Tente novamente.";
  }
}
export const accessDenied = (err: unknown) => code(err) === "permission-denied";
export class ConflictError extends Error {
  constructor() {
    super(
      "Este registro foi alterado em outro aparelho ou aba. Feche e abra novamente antes de salvar.",
    );
  }
}
