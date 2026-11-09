// Animações de entrada e saída. A saída anima uma cópia do que sumiu, para
// que qualquer forma de fechar (X, Esc, Cancelar, voltar, salvar) faça o
// movimento inverso sem segurar a troca de tela ou de painel.
export const reducedMotion = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;
// Some a cópia ao fim da animação, com folga caso o evento não chegue.
function removeAfter(node: HTMLElement, target: HTMLElement) {
  const done = () => {
    clearTimeout(timer);
    node.remove();
  };
  const timer = setTimeout(done, 600);
  target.addEventListener("animationend", done, { once: true });
}
function ghost(className: string) {
  const node = document.createElement("div");
  node.className = className;
  node.setAttribute("aria-hidden", "true");
  node.inert = true;
  return node;
}
// Painel inferior: a cópia desce enquanto o véu clareia. Fica na camada de
// cima (popover) para aparecer mesmo sobre um painel que continua aberto.
export function sheetLeave(dialog: HTMLDialogElement) {
  if (reducedMotion()) return;
  const body = dialog.firstElementChild;
  if (!body) return;
  const rect = dialog.getBoundingClientRect();
  const layer = ghost("sheet-ghost");
  const veil = ghost("sheet-ghost-veil");
  const panel = ghost("sheet sheet-ghost-panel");
  panel.style.left = rect.left + "px";
  panel.style.width = rect.width + "px";
  panel.style.height = rect.height + "px";
  // No computador o painel é uma janela no meio da tela: a cópia sai dali.
  panel.style.setProperty("--ghost-top", rect.top + "px");
  panel.append(body.cloneNode(true));
  layer.append(veil, panel);
  document.body.append(layer);
  panel.scrollTop = dialog.scrollTop;
  if ("showPopover" in layer) {
    layer.popover = "manual";
    try {
      layer.showPopover();
    } catch {
      // Sem camada de cima, a cópia fica sob outros painéis abertos.
    }
  }
  removeAfter(layer, panel);
}
// Tela que sai: a cópia, presa à janela na posição em que estava, desliza
// para fora por cima da nova (voltar) ou fica por baixo enquanto a nova
// entra (abrir).
export function screenGhost(copy: HTMLElement, top: number, leaving: string) {
  const layer = ghost(
    "screen-ghost " + (leaving ? "leave-" + leaving : "under"),
  );
  // A moldura tem o tamanho da janela: é ela que se move, para a barra fixa
  // de botões da tela continuar no rodapé durante a animação.
  const frame = ghost("screen-ghost-frame");
  copy.style.marginTop = top + "px";
  frame.append(copy);
  layer.append(frame);
  document.body.append(layer);
  return { layer, frame };
}
export { removeAfter };
