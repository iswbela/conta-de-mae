import { describe, it, expect } from "vitest";
import {
  accessDenied,
  authMessage,
  cloudMessage,
  ConflictError,
  ignoredAuthError,
  popupBlocked,
} from "./firebaseErrors";
const fail = (code: string) => Object.assign(Error(code), { code });
describe("mensagens do Firebase", () => {
  it("ignora janela de login fechada", () => {
    expect(ignoredAuthError(fail("auth/popup-closed-by-user"))).toBe(true);
    expect(ignoredAuthError(fail("auth/network-request-failed"))).toBe(false);
  });
  it("detecta janela bloqueada", () =>
    expect(popupBlocked(fail("auth/popup-blocked"))).toBe(true));
  it("traduz falhas de login", () => {
    expect(authMessage(fail("auth/unauthorized-domain"))).toMatch(
      /não está autorizado/,
    );
    expect(authMessage(fail("auth/invalid-credential"))).toBe(
      "E-mail ou senha incorretos.",
    );
    expect(authMessage(fail("auth/weak-password"))).toMatch(/6 caracteres/);
    expect(authMessage(fail("auth/email-already-in-use"))).toMatch(/Já existe/);
    expect(authMessage(fail("auth/desconhecido"))).toBe(
      "Não foi possível entrar. Tente novamente.",
    );
  });
  it("não expõe mensagens técnicas do servidor", () =>
    expect(cloudMessage(fail("internal"))).toBe(
      "Não foi possível salvar. Tente novamente.",
    ));
  it("preserva mensagens de validação e conflito", () => {
    expect(cloudMessage(Error("Valor inválido."))).toBe("Valor inválido.");
    expect(cloudMessage(new ConflictError())).toMatch(/outro aparelho/);
  });
  it("reconhece acesso negado", () => {
    expect(accessDenied(fail("permission-denied"))).toBe(true);
    expect(cloudMessage(fail("permission-denied"))).toMatch(/não autorizado/);
  });
});
describe("erros do armazenamento de fotos", () => {
  it("traduz falta de permissão", () =>
    expect(cloudMessage({ code: "storage/unauthorized" })).toBe(
      "Sem permissão para guardar esta foto.",
    ));
});
