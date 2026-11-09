import { Component, createRef, type ReactNode } from "react";
import {
  type Motion,
  type Route,
  takeScrollBefore,
  transition,
} from "./navigation";
import { reducedMotion, removeAfter, screenGhost } from "./motion";
type Snapshot = {
  open: boolean;
  motion: Motion;
  copy: HTMLElement;
  top: number;
};
const ENTER = ["enter-right", "enter-up"];
// Palco das telas. Na troca de rota, copia a tela antiga antes de o React
// trocá-la (só um componente de classe tem esse momento) e anima a entrada
// da nova ou a saída da antiga.
export default class ScreenStage extends Component<{
  route: Route;
  children: ReactNode;
}> {
  ref = createRef<HTMLDivElement>();
  getSnapshotBeforeUpdate(prev: { route: Route }): Snapshot | null {
    if (prev.route === this.props.route) return null;
    const y = takeScrollBefore();
    const move = transition(prev.route, this.props.route);
    const stage = this.ref.current;
    if (!move || !stage || reducedMotion()) return null;
    return {
      ...move,
      copy: stage.cloneNode(true) as HTMLElement,
      top: stage.getBoundingClientRect().top - y,
    };
  }
  componentDidUpdate(_: unknown, __: unknown, snap: Snapshot | null) {
    const stage = this.ref.current;
    if (!snap || !stage) return;
    snap.copy.classList.remove(...ENTER);
    if (!snap.open) {
      const { layer, frame } = screenGhost(
        snap.copy,
        snap.top,
        snap.motion === "up" ? "down" : "right",
      );
      removeAfter(layer, frame);
      return;
    }
    const { layer } = screenGhost(snap.copy, snap.top, "");
    const name = "enter-" + snap.motion;
    stage.classList.remove(...ENTER);
    // Força o recomeço da animação se outra troca acabou de acontecer.
    void stage.offsetWidth;
    stage.classList.add(name);
    const done = (e?: AnimationEvent) => {
      if (e && e.target !== stage) return;
      stage.classList.remove(name);
      stage.removeEventListener("animationend", done);
    };
    stage.addEventListener("animationend", done);
    setTimeout(done, 600);
    removeAfter(layer, stage);
  }
  render() {
    return (
      <div className="stage" ref={this.ref}>
        {this.props.children}
      </div>
    );
  }
}
