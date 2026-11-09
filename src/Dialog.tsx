import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { sheetLeave } from "./motion";
// Painel inferior sobre <dialog>: foco contido, Escape fecha e o foco volta
// ao botão que abriu o painel. Fica no fim do <body>, para que um painel
// aberto de dentro de um formulário não crie formulários aninhados.
export default function Dialog({
  title,
  description,
  children,
  onClose,
  busy = false,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const focus = document.activeElement as HTMLElement | null;
    const opened = performance.now();
    dialog.showModal();
    // Em telas de toque, abrir o teclado de imediato cobriria o painel.
    const field = matchMedia("(pointer: fine)").matches
      ? dialog.querySelector<HTMLElement>(
          'input:not([type="checkbox"]), textarea, select',
        )
      : null;
    (field ?? dialog).focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      // O modo estrito monta e desmonta de imediato: isso não é fechar.
      if (performance.now() - opened > 100) sheetLeave(dialog);
      dialog.close();
      document.body.style.overflow = overflow;
      focus?.focus();
    };
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className="sheet"
      tabIndex={-1}
      aria-labelledby={id}
      onCancel={(e) => {
        // Escape fecha só o painel de cima, não quem o abriu.
        e.preventDefault();
        e.stopPropagation();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        // Tocar no véu, fora do painel, fecha.
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="sheet-body">
        <span className="sheet-grip" aria-hidden="true" />
        <div className="sheet-head">
          <div>
            <h2 id={id}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button
            type="button"
            className="icon-button round"
            aria-label="Fechar"
            disabled={busy}
            onClick={onClose}
          >
            <X size={18} strokeWidth={2.25} />
          </button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
