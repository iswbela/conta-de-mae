import { type ReactNode } from "react";
import { Download, FileSpreadsheet, LogOut, Upload } from "lucide-react";
import { Section, SubHeader } from "../ui";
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
  loadFailed,
  onBack,
  onBackup,
  onExportPieces,
  onRestore,
  onSignOut,
}: {
  demo: boolean;
  email: string;
  loadFailed: boolean;
  onBack: () => void;
  onBackup: () => void;
  onExportPieces: () => void;
  onRestore: (file: File | undefined) => void;
  onSignOut: () => void;
}) {
  return (
    <>
      <SubHeader back="Resumo" onBack={onBack} />
      <main className="screen sub settings">
        <h1 className="page-title">Configurações</h1>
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
        <Section id="sec-conta" title="Conta">
          <div className="card">
            <div className="settings-row static">
              <span className="avatar" aria-hidden="true">
                {(email || "D")[0].toUpperCase()}
              </span>
              <span className="row-main">
                <span className="row-title">
                  {demo ? "Demonstração local" : "Conectada com Google"}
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
      </main>
    </>
  );
}
