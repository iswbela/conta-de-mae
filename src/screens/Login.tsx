import { useState, type ReactNode } from "react";
import { AtSign, Eye, EyeOff, Lock, Mail } from "lucide-react";
import {
  cloudReady,
  resetPassword,
  signIn,
  signInWithEmail,
  signUp,
} from "../cloud";
import { emulated } from "../firebase";
import { authMessage } from "../firebaseErrors";
import { BAD_HANDLE, enjoeiHandle } from "../importar";
// O @ do cadastro espera aqui até a conta ser liberada e poder gravar.
export const PENDING_ENJOEI_KEY = "conta-mae-enjoei-pendente";
// Logotipo do Google como pedem as regras de marca: o "G" nas cores oficiais.
const GoogleLogo = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 48 48"
    role="img"
    aria-label="Google"
  >
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);
// Faixa verde com o ícone e o nome; usada também nas telas de espera.
export function BrandShell({ children }: { children: ReactNode }) {
  return (
    <div className="brand-shell">
      <header className="brand-hero">
        <span className="hero-circle one" aria-hidden="true" />
        <span className="hero-circle two" aria-hidden="true" />
        <img src="/icone.png" alt="" width="96" height="96" />
        <h1>Conta de Mãe</h1>
        <p>Seu negócio, tudo em dia.</p>
      </header>
      <main className="brand-panel">{children}</main>
    </div>
  );
}
export default function Login({ onDemo }: { onDemo: () => void }) {
  const [mode, setMode] = useState<"entrar" | "criar">("entrar"),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [enjoei, setEnjoei] = useState(""),
    [show, setShow] = useState(false),
    [keep, setKeep] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [info, setInfo] = useState("");
  const creating = mode === "criar";
  const run = async (action: () => Promise<void>) => {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <BrandShell>
      <h2>{creating ? "Criar sua conta" : "Entrar na sua conta"}</h2>
      {!creating && (
        <>
          <button
            type="button"
            className="google-button"
            disabled={!cloudReady || busy}
            onClick={() => void run(() => signIn(keep))}
          >
            <GoogleLogo />
            Continuar com Google
          </button>
          <div className="divider" aria-hidden="true">
            <span />
            ou entre com e-mail
            <span />
          </div>
        </>
      )}
      <form
        className="login-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (creating && password !== confirm) {
            setError("As senhas não são iguais.");
            return;
          }
          const nick = creating && enjoei.trim() ? enjoeiHandle(enjoei) : "";
          if (nick === null) {
            setError(BAD_HANDLE);
            return;
          }
          try {
            if (nick) localStorage.setItem(PENDING_ENJOEI_KEY, nick);
          } catch {
            // Sem armazenamento local; o @ pode ser informado depois.
          }
          void run(() =>
            creating
              ? signUp(email, password, keep)
              : signInWithEmail(email, password, keep),
          );
        }}
      >
        <fieldset className="plain login-fields" disabled={!cloudReady || busy}>
          <label className="login-field">
            <Mail size={18} aria-hidden="true" />
            <input
              type="email"
              autoComplete="email"
              aria-label="E-mail"
              placeholder="E-mail"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="login-field">
            <Lock size={18} aria-hidden="true" />
            <input
              type={show ? "text" : "password"}
              autoComplete={creating ? "new-password" : "current-password"}
              aria-label="Senha"
              placeholder="Senha"
              required
              minLength={creating ? 6 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="eye"
              aria-label={show ? "Esconder senha" : "Mostrar senha"}
              aria-pressed={show}
              onClick={() => setShow(!show)}
            >
              {show ? (
                <EyeOff size={18} aria-hidden="true" />
              ) : (
                <Eye size={18} aria-hidden="true" />
              )}
            </button>
          </label>
          {creating && (
            <label className="login-field">
              <Lock size={18} aria-hidden="true" />
              <input
                type={show ? "text" : "password"}
                autoComplete="new-password"
                aria-label="Confirmar senha"
                placeholder="Confirmar senha"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
          )}
          {creating && (
            <label className="login-field">
              <AtSign size={18} aria-hidden="true" />
              <input
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-label="Seu @ no Enjoei, opcional"
                placeholder="Seu @ no Enjoei (opcional)"
                value={enjoei}
                onChange={(e) => setEnjoei(e.target.value)}
              />
            </label>
          )}
          <div className="login-options">
            <label>
              <input
                type="checkbox"
                checked={keep}
                onChange={(e) => setKeep(e.target.checked)}
              />
              Permanecer conectado
            </label>
            {!creating && (
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  if (!email.trim()) {
                    setInfo("");
                    setError("Digite seu e-mail acima para receber o link.");
                    return;
                  }
                  void run(async () => {
                    await resetPassword(email);
                    setInfo(
                      `Se houver uma conta com ${email.trim()}, enviamos um link para criar uma nova senha.`,
                    );
                  });
                }}
              >
                Esqueci a senha
              </button>
            )}
          </div>
          {creating && (
            <p className="login-note">
              A senha precisa ter pelo menos 6 caracteres. Depois de criar a
              conta, peça ao responsável para liberar o seu acesso.
            </p>
          )}
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          {info && (
            <p className="login-info" role="status">
              {info}
            </p>
          )}
          <button className="button primary login-submit">
            {busy ? "Aguarde…" : creating ? "Criar conta" : "Entrar"}
          </button>
        </fieldset>
      </form>
      <p className="login-switch">
        {creating ? "Já tem conta?" : "Ainda não tem conta?"}
        <button
          type="button"
          className="link-button"
          onClick={() => {
            setMode(creating ? "entrar" : "criar");
            setError("");
            setInfo("");
          }}
        >
          {creating ? "Entrar" : "Criar conta"}
        </button>
      </p>
      {!cloudReady && (
        <p className="login-note">
          O acesso real aguarda a configuração do Firebase.
        </p>
      )}
      {emulated && (
        <p className="login-note">Emuladores locais do Firebase ativos.</p>
      )}
      {/* A demonstração fica só no ambiente de desenvolvimento, para testes. */}
      {import.meta.env.DEV && (
        <p className="login-demo">
          Desenvolvimento:
          <button type="button" className="link-button strong" onClick={onDemo}>
            Ver demonstração
          </button>
        </p>
      )}
    </BrandShell>
  );
}
