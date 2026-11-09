import { ImageIcon, Plus, RefreshCw, Tag } from "lucide-react";
import Dialog from "./Dialog";
// Dia em que a pessoa pediu para lembrar amanhã da atualização do estoque,
// por conta e só neste navegador.
export const stockKey = (owner: string) =>
  `conta-mae-lembrete-estoque-${owner}`;
// Aviso ao abrir o app, depois do aviso de peças sem valor de compra:
// oferece a mesma atualização do botão Enjoei do Estoque.
export default function StockReminder({
  handle,
  onUpdate,
  onSnooze,
  onClose,
}: {
  handle: string;
  onUpdate: () => void;
  onSnooze: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      title="Atualizar o estoque pelo Enjoei?"
      description={
        handle
          ? "O app confere seus anúncios ativos e mostra o que mudou desde a última vez."
          : "Informe o seu @ do Enjoei uma vez. Depois, o app confere seus anúncios ativos e mostra o que mudou no estoque."
      }
      onClose={onClose}
    >
      {handle ? (
        <ul className="card review-summary">
          <li>
            <span className="flow out" aria-hidden="true">
              <Tag size={18} strokeWidth={2} />
            </span>
            <span>Anúncios que saíram do ar: vendeu ou retirou?</span>
          </li>
          <li>
            <span className="flow" aria-hidden="true">
              <Plus size={18} strokeWidth={2} />
            </span>
            <span>Anúncios novos viram peças no estoque</span>
          </li>
          <li>
            <span className="flow neutral" aria-hidden="true">
              <ImageIcon size={18} strokeWidth={2} />
            </span>
            <span>Fotos que faltam nas peças já ligadas</span>
          </li>
        </ul>
      ) : (
        <p className="owed-total stock-note">
          O @ fica guardado na sua conta. Dá para trocar depois em Configurações
          › Perfil no Enjoei.
        </p>
      )}
      <div className="sheet-actions">
        <button type="button" className="button primary" onClick={onUpdate}>
          {handle && (
            <RefreshCw size={18} strokeWidth={2.25} aria-hidden="true" />
          )}
          {handle ? "Atualizar agora" : "Informar meu perfil"}
        </button>
        <button type="button" className="button secondary" onClick={onSnooze}>
          Lembrar amanhã
        </button>
      </div>
      <p className="footnote center">
        {handle ? `Usa o perfil @${handle}. ` : ""}Para não ver este aviso,
        desative em Configurações.
      </p>
    </Dialog>
  );
}
