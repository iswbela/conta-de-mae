import { useState, type ReactNode } from "react";
import {
  AtSign,
  BellOff,
  ChartNoAxesColumn,
  RefreshCw,
  ChevronRight,
  Download,
  FileSpreadsheet,
  LogOut,
  Store,
  Upload,
} from "lucide-react";
import { BackPill, Hero, Section } from "../ui";
import Dialog from "../Dialog";
import { HandleField } from "../EnjoeiSyncDialog";
import { BAD_HANDLE, enjoeiHandle } from "../importar";
function ActionRow({
  icon,
  title,
  detail,
  onClick,
  disabled,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="settings-row"
      onClick={onClick}
      disabled={disabled}
    >
      <span className="settings-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="row-main">
        <span className="row-title">{title}</span>
        <span className="row-sub">{detail}</span>
      </span>
    </button>
  );
}
export default function Configuracoes({
  demo,
  email,
  google,
  storeCount,
  onStores,
  admin,
  onUsage,
  enjoei,
  onSaveEnjoei,
  reminders,
  onSaveReminder,
  saveError,
  loadFailed,
  onBack,
  onBackup,
  onExportPieces,
  onRestore,
  onSignOut,
  banner,
}: {
  demo: boolean;
  email: string;
  google: boolean;
  storeCount: number;
  onStores: () => void;
  admin: boolean;
  onUsage: () => void;
  enjoei: string;
  onSaveEnjoei: (handle: string) => Promise<boolean>;
  reminders: { cost: boolean; stock: boolean };
  onSaveReminder: (kind: "cost" | "stock", off: boolean) => Promise<boolean>;
  saveError: string;
  loadFailed: boolean;
  onBack: () => void;
  onBackup: () => void;
  onExportPieces: () => void;
  onRestore: (file: File | undefined) => void;
  onSignOut: () => void;
  banner?: ReactNode;
}) {
  const [editing, setEditing] = useState(false),
    [savingReminder, setSavingReminder] = useState(false);
  return (
    <>
      <Hero
        top={<BackPill label="Resumo" onClick={onBack} />}
        title="Configurações"
        description="Cadastros, cópias dos seus dados e a sua conta."
      />
      <main className="screen settings">
        {banner}
        <Section
          id="sec-cad"
          title="Cadastros"
          description="Listas que você monta uma vez e usa ao registrar peças e vendas."
        >
          <div className="card">
            <button type="button" className="settings-row" onClick={onStores}>
              <span className="settings-icon" aria-hidden="true">
                <Store size={20} />
              </span>
              <span className="row-main">
                <span className="row-title">Lojas</span>
                <span className="row-sub">
                  {storeCount === 0
                    ? "Nenhuma cadastrada"
                    : storeCount === 1
                      ? "1 cadastrada"
                      : `${storeCount} cadastradas`}{" "}
                  · brechós, bazares, sites e redes
                </span>
              </span>
              <ChevronRight size={20} aria-hidden="true" className="muted" />
            </button>
            <button
              type="button"
              className="settings-row"
              onClick={() => setEditing(true)}
            >
              <span className="settings-icon" aria-hidden="true">
                <AtSign size={20} />
              </span>
              <span className="row-main">
                <span className="row-title">Perfil no Enjoei</span>
                <span className="row-sub">
                  {enjoei
                    ? "@" + enjoei + " · usado em “Atualizar do Enjoei”"
                    : "Informe o seu @ para atualizar o estoque pelo Enjoei"}
                </span>
              </span>
              <ChevronRight size={18} aria-hidden="true" className="muted" />
            </button>
          </div>
        </Section>
        {editing && (
          <HandleDialog
            value={enjoei}
            saveError={saveError}
            onSave={onSaveEnjoei}
            onClose={() => setEditing(false)}
          />
        )}
        <Section
          id="sec-lembretes"
          title="Lembretes"
          description="Avisos que aparecem quando você abre o app."
        >
          <div className="card">
            {(
              [
                [
                  "cost",
                  <BellOff size={20} />,
                  "Desativar aviso de peças sem valor de compra",
                  "As peças continuam aparecendo no Resumo e no Estoque.",
                ],
                [
                  "stock",
                  <RefreshCw size={20} />,
                  "Desativar aviso de atualizar o estoque",
                  "O botão Enjoei no Estoque continua disponível.",
                ],
              ] as const
            ).map(([kind, icon, title, detail]) => (
              <label key={kind} className="settings-row file">
                <span className="settings-icon" aria-hidden="true">
                  {icon}
                </span>
                <span className="row-main">
                  <span className="row-title">{title}</span>
                  <span className="row-sub">{detail}</span>
                </span>
                <input
                  type="checkbox"
                  checked={reminders[kind]}
                  disabled={savingReminder || loadFailed}
                  onChange={async (e) => {
                    setSavingReminder(true);
                    await onSaveReminder(kind, e.target.checked);
                    setSavingReminder(false);
                  }}
                />
              </label>
            ))}
          </div>
        </Section>
        <Section
          id="sec-dados"
          title="Seus dados"
          description="Guarde uma cópia de tudo o que você registrou."
        >
          <div className="card">
            <ActionRow
              icon={<Download size={20} />}
              title="Baixar cópia de segurança"
              detail="Um arquivo com todos os registros"
              disabled={loadFailed}
              onClick={onBackup}
            />
            <ActionRow
              icon={<FileSpreadsheet size={20} />}
              title="Exportar peças em CSV"
              detail="Para abrir numa planilha"
              disabled={loadFailed}
              onClick={onExportPieces}
            />
            {demo && (
              <label className="settings-row file">
                <span className="settings-icon" aria-hidden="true">
                  <Upload size={20} />
                </span>
                <span className="row-main">
                  <span className="row-title">Restaurar cópia</span>
                  <span className="row-sub">
                    Só na demonstração. Substitui os dados deste navegador.
                  </span>
                </span>
                <input
                  type="file"
                  className="visually-hidden"
                  accept=".json,application/json"
                  onChange={(e) => {
                    onRestore(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
          <p className="footnote">
            Cópias contêm todos os dados: guarde-as em local privado.
          </p>
        </Section>
        {admin && (
          <Section
            id="sec-admin"
            title="Administração"
            description="Só a sua conta vê esta parte."
          >
            <div className="card">
              <button type="button" className="settings-row" onClick={onUsage}>
                <span className="settings-icon" aria-hidden="true">
                  <ChartNoAxesColumn size={20} />
                </span>
                <span className="row-main">
                  <span className="row-title">Uso do app</span>
                  <span className="row-sub">
                    O que cada conta mais usa e onde desiste
                  </span>
                </span>
                <ChevronRight size={20} aria-hidden="true" className="muted" />
              </button>
            </div>
          </Section>
        )}
        <Section id="sec-conta" title="Conta">
          <div className="card">
            <div className="settings-row static">
              <span className="avatar" aria-hidden="true">
                {(email || "D")[0].toUpperCase()}
              </span>
              <span className="row-main">
                <span className="row-title">
                  {demo
                    ? "Demonstração local"
                    : google
                      ? "Conectada com Google"
                      : "Conectada com e-mail"}
                </span>
                <span className="row-sub">
                  {demo
                    ? "Dados guardados apenas neste navegador"
                    : email || "Conta sem e-mail"}
                </span>
              </span>
            </div>
            <button
              type="button"
              className="settings-row danger"
              onClick={onSignOut}
            >
              <span className="settings-icon plain" aria-hidden="true">
                <LogOut size={20} />
              </span>
              {demo ? "Sair da demonstração" : "Sair"}
            </button>
          </div>
        </Section>
        <p className="footnote center">
          Conta de Mãe · versão {__APP_VERSION__}
        </p>
      </main>
    </>
  );
}
function HandleDialog({
  value,
  saveError,
  onSave,
  onClose,
}: {
  value: string;
  saveError: string;
  onSave: (handle: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState(value ? "@" + value : ""),
    [problem, setProblem] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Dialog
      title="Perfil no Enjoei"
      description="Usado para comparar os seus anúncios ativos com o estoque."
      onClose={onClose}
      busy={busy}
    >
      <form
        className="sheet-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setProblem("");
          const nick = typed.trim() ? enjoeiHandle(typed) : "";
          if (nick === null) return setProblem(BAD_HANDLE);
          setBusy(true);
          const ok = await onSave(nick);
          setBusy(false);
          if (ok) onClose();
        }}
      >
        <fieldset className="group" disabled={busy}>
          <HandleField value={typed} onChange={setTyped} />
          {(problem || saveError) && (
            <p className="alert" role="alert">
              {problem || saveError}
            </p>
          )}
          <div className="sheet-actions">
            <button className="button primary">
              {busy ? "Salvando…" : "Salvar"}
            </button>
            <button type="button" className="button ghost" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
