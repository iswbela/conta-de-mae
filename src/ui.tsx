import { useState, type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  House,
  ImageIcon,
  Info,
  Package,
  Plus,
  Settings,
  Tag as TagIcon,
} from "lucide-react";
import Dialog from "./Dialog";
import {
  type Period,
  type Preset,
  type Record,
  type Store,
  MONTHS,
  money,
  monthName,
  net,
  presetPeriod,
  salePlace,
  shortDate,
  signed,
  today,
} from "./domain";
import { type Tab } from "./navigation";
import { usePhotoUrl } from "./photos";
import { ago } from "./text";
// Faixa verde do topo. Nas abas leva título, frase e os números do período;
// nas subtelas, a pílula de voltar acima do título.
export function Hero({
  title,
  description,
  action,
  top,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  top?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="hero">
      <span className="hero-circle" aria-hidden="true" />
      {top && <div className="hero-top">{top}</div>}
      <div className="hero-head">
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </header>
  );
}
// Pílula branca de 44 px: voltar com o nome da tela de origem.
export function BackPill({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="pill back"
      onClick={onClick}
      disabled={disabled}
    >
      <ChevronLeft size={22} strokeWidth={2.4} aria-hidden="true" />
      {label}
    </button>
  );
}
export function SectionHeader({
  id,
  title,
  description,
}: {
  id: string;
  title: string;
  description?: ReactNode;
}) {
  return (
    <div className="section-head">
      <h2 id={id}>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}
export function Section({
  id,
  title,
  description,
  children,
  anchor,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  anchor?: string;
}) {
  return (
    <section className="section" id={anchor} aria-labelledby={id}>
      <SectionHeader id={id} title={title} description={description} />
      {children}
    </section>
  );
}
export type Tone = "sage" | "amber" | "neutral";
export function Thumb({
  tone = "sage",
  photo,
}: {
  tone?: Tone;
  photo?: string;
}) {
  const url = usePhotoUrl(photo);
  if (url) return <img className="thumb" src={url} alt="" />;
  return (
    <span className={"thumb " + tone} role="img" aria-label="Sem foto">
      <ImageIcon size={22} strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}
// Peças sem valor de compra: abre a revisão uma a uma.
export function MissingCostCard({
  count,
  onOpen,
}: {
  count: number;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      className="attention-card amber"
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      <span className="attention-icon" aria-hidden="true">
        <TagIcon size={20} strokeWidth={2} />
      </span>
      <span className="attention-text">
        <span>Sem valor de compra</span>
        <strong>{count === 1 ? "1 peça" : `${count} peças`}</strong>
        <small>Informe quanto pagou ou marque que já tinha</small>
      </span>
      <ChevronRight
        className="attention-go"
        size={20}
        strokeWidth={2.2}
        aria-hidden="true"
      />
    </button>
  );
}
export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={"tag " + tone}>{children}</span>;
}
// Linha de peça: miniatura, nome, contexto e valor à direita.
export function PieceRow({
  title,
  tag,
  detail,
  end,
  tone,
  photo,
  onOpen,
  action,
}: {
  title: string;
  photo?: string;
  tag?: ReactNode;
  detail: ReactNode;
  end?: ReactNode;
  tone?: Tone;
  onOpen: () => void;
  action?: ReactNode;
}) {
  const body = (
    <>
      <span className="row-main">
        <span className="row-title">{title}</span>
        <span className="row-sub">
          {tag}
          {detail}
        </span>
      </span>
      {end && <span className="row-end">{end}</span>}
    </>
  );
  if (action)
    return (
      <div className="row">
        <button type="button" className="row-link" onClick={onOpen}>
          <Thumb tone={tone} photo={photo} />
          {body}
        </button>
        {action}
      </div>
    );
  return (
    <button type="button" className="row" onClick={onOpen}>
      <Thumb tone={tone} photo={photo} />
      {body}
    </button>
  );
}
// Cartão da visualização em grade: foto grande, nome, valor e contexto.
export function GridCard({
  title,
  photo,
  tone = "sage",
  tag,
  value,
  detail,
  onOpen,
}: {
  title: string;
  photo?: string;
  tone?: Tone;
  tag?: ReactNode;
  value: ReactNode;
  detail: ReactNode;
  onOpen: () => void;
}) {
  const url = usePhotoUrl(photo);
  return (
    <button type="button" className="grid-card" onClick={onOpen}>
      <span className={"grid-photo " + tone}>
        {url ? (
          <img src={url} alt="" />
        ) : (
          <ImageIcon
            size={28}
            strokeWidth={1.75}
            role="img"
            aria-label="Sem foto"
          />
        )}
        {tag}
      </span>
      <span className="grid-body">
        <span className="grid-title">{title}</span>
        <span className="grid-value">{value}</span>
        <span className="grid-detail">{detail}</span>
      </span>
    </button>
  );
}
// Linha de movimentação: seta de entrada ou saída, descrição e valor.
export function MoneyRow({
  title,
  detail,
  value,
  onOpen,
}: {
  title: string;
  detail: string;
  value: number;
  onOpen?: () => void;
}) {
  const body = (
    <>
      <span className={"flow " + (value < 0 ? "out" : "in")} aria-hidden="true">
        {value < 0 ? (
          <ArrowUpRight size={18} strokeWidth={2.2} />
        ) : (
          <ArrowDownLeft size={18} strokeWidth={2.2} />
        )}
      </span>
      <span className="row-main">
        <span className="row-title">{title}</span>
        <span className="row-sub">{detail}</span>
      </span>
      <strong className={"amount" + (value < 0 ? "" : " positive")}>
        {signed(value)}
      </strong>
    </>
  );
  return onOpen ? (
    <button type="button" className="money-row" onClick={onOpen}>
      {body}
    </button>
  ) : (
    <div className="money-row">{body}</div>
  );
}
// Última linha de um grupo: mostra o resto da lista ou leva a outra tela.
export function MoreRow({
  label,
  onClick,
  expand = false,
}: {
  label: string;
  onClick: () => void;
  expand?: boolean;
}) {
  return (
    <button type="button" className="more-row" onClick={onClick}>
      {label}
      {expand ? (
        <ChevronDown size={16} strokeWidth={2.4} aria-hidden="true" />
      ) : (
        <ChevronRight size={16} strokeWidth={2.4} aria-hidden="true" />
      )}
    </button>
  );
}
// Vendas que ainda não viraram dinheiro, com o botão "Recebi".
export function PendingList({
  records,
  stores,
  onOpen,
  onReceive,
}: {
  records: Record[];
  stores: Store[];
  onOpen: (r: Record) => void;
  onReceive: (r: Record) => void;
}) {
  const now = today();
  return (
    <div className="card amber">
      {records.map((r) => (
        <PieceRow
          key={r.id}
          photo={r.photos?.[0]}
          tone="amber"
          title={r.name}
          detail={
            <>
              <strong>{money(net(r))}</strong>
              {salePlace(r, stores) ? " · " + salePlace(r, stores) : ""} ·{" "}
              {ago(r.saleDate, now)}
            </>
          }
          onOpen={() => onOpen(r)}
          action={
            <button
              type="button"
              className="button small"
              aria-label={`Recebi o dinheiro de ${r.name}`}
              onClick={() => onReceive(r)}
            >
              <Check size={16} strokeWidth={2.6} aria-hidden="true" />
              Recebi
            </button>
          }
        />
      ))}
    </div>
  );
}
export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <p className="info-note">
      <Info size={18} strokeWidth={2.2} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
const tabItems: [Tab, string, typeof Package][] = [
  ["resumo", "Resumo", House],
  ["estoque", "Estoque", Package],
  ["movimentacoes", "Movimentações", ArrowRightLeft],
];
export function TabBar({
  current,
  onSelect,
}: {
  current: Tab;
  onSelect: (tab: Tab) => void;
}) {
  return (
    <nav className="tabbar" aria-label="Seções">
      {tabItems.map(([tab, label, Icon]) => (
        <a
          key={tab}
          href={"#/" + tab}
          aria-current={current === tab ? "page" : undefined}
          onClick={(e) => {
            e.preventDefault();
            onSelect(tab);
          }}
        >
          <span>
            <Icon size={22} strokeWidth={2} aria-hidden="true" />
          </span>
          {label}
        </a>
      ))}
    </nav>
  );
}
// Barra lateral da versão para computador: marca, ações de cadastro, abas e
// Configurações. Fica oculta no celular, onde valem a barra de abas e o
// botão flutuante.
export function SideNav({
  current,
  demo,
  onSelect,
  onNewPiece,
  onNewMovement,
  onSettings,
}: {
  current: Tab | "configuracoes";
  demo: boolean;
  onSelect: (tab: Tab) => void;
  onNewPiece: () => void;
  onNewMovement: () => void;
  onSettings: () => void;
}) {
  return (
    <aside className="sidenav">
      <div className="sidenav-brand">
        <img src="/icone.png" alt="" width="40" height="40" />
        <span>
          <strong>Conta de Mãe</strong>
          <small>{demo ? "Demonstração" : "Seu negócio em dia"}</small>
        </span>
      </div>
      <div className="sidenav-actions">
        <button type="button" className="button primary" onClick={onNewPiece}>
          <Plus size={20} strokeWidth={2.4} aria-hidden="true" />
          Nova peça
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={onNewMovement}
        >
          <ArrowRightLeft size={18} strokeWidth={2.2} aria-hidden="true" />
          Despesa ou entrada
        </button>
      </div>
      <nav className="sidenav-links" aria-label="Seções">
        {tabItems.map(([tab, label, Icon]) => (
          <a
            key={tab}
            href={"#/" + tab}
            aria-current={current === tab ? "page" : undefined}
            onClick={(e) => {
              e.preventDefault();
              onSelect(tab);
            }}
          >
            <Icon size={20} strokeWidth={2} aria-hidden="true" />
            {label}
          </a>
        ))}
      </nav>
      <a
        className="sidenav-settings"
        href="#/configuracoes"
        aria-current={current === "configuracoes" ? "page" : undefined}
        onClick={(e) => {
          e.preventDefault();
          onSettings();
        }}
      >
        <Settings size={20} strokeWidth={2} aria-hidden="true" />
        Configurações
      </a>
    </aside>
  );
}
export function Fab({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="fab" onClick={onClick}>
      <Plus size={20} strokeWidth={2.4} aria-hidden="true" />
      {label}
    </button>
  );
}
// Campo de moeda com prefixo R$. O valor fica como texto até salvar.
export function MoneyField({
  label,
  value,
  onChange,
  hint,
  large = false,
  required = false,
}: {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  large?: boolean;
  required?: boolean;
}) {
  return (
    <label className="field">
      {label}
      <span className={"money-input" + (large ? " large" : "")}>
        <span aria-hidden="true">R$</span>
        <input
          inputMode="decimal"
          autoComplete="off"
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}
export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
  label,
}: {
  legend?: string;
  label?: string;
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const buttons = (
    <div
      className="segmented"
      role={legend ? undefined : "group"}
      aria-label={legend ? undefined : label}
      style={{
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
      }}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
  return legend ? (
    <fieldset className="plain">
      <legend>{legend}</legend>
      {buttons}
    </fieldset>
  ) : (
    buttons
  );
}
export function Chips<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="plain">
      <legend>{legend}</legend>
      <div className="chips">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className="chip"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
// "Hoje" ou "Outra data", com o campo de data só quando necessário.
export function DateChoice({
  legend,
  value,
  onChange,
}: {
  legend: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const now = today();
  const [other, setOther] = useState(value !== now);
  return (
    <div className="stack-8">
      <Segmented
        legend={legend}
        value={other ? "other" : "today"}
        onChange={(choice) => {
          setOther(choice === "other");
          if (choice === "today") onChange(now);
        }}
        options={[
          { value: "today", label: "Hoje, " + shortDate(now) },
          { value: "other", label: "Outra data" },
        ]}
      />
      {other && (
        <input
          type="date"
          aria-label={legend}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}
// Quadro "Como fica". Com `aside`, o valor fica à direita do texto.
export function Preview({
  tone = "sage",
  children,
  aside,
}: {
  tone?: "sage" | "amber";
  children: ReactNode;
  aside?: ReactNode;
}) {
  const title = <span className="preview-title">COMO FICA</span>;
  return (
    <div className={"preview " + tone} aria-live="polite">
      {aside ? (
        <>
          <span className="preview-main">
            {title}
            {children}
          </span>
          {aside}
        </>
      ) : (
        <>
          {title}
          {children}
        </>
      )}
    </div>
  );
}
export type PeriodChoice = { preset: Preset } & Period;
const mon = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1].slice(0, 3);
const dayMonth = (date: string) =>
  `${Number(date.slice(8, 10))} de ${mon(date)}`;
// Frase curta do período, como em "Sobrou · 1 a 5 de nov".
export function describePeriod(p: PeriodChoice, now = today()) {
  if (p.preset === "all" || (!p.start && !p.end)) return "todo o período";
  if (p.preset === "lastMonth") return monthName(p.start);
  if (p.preset === "90days") return "desde " + dayMonth(p.start);
  if (p.preset === "month") {
    const end = p.end > now ? now : p.end;
    return end <= p.start
      ? dayMonth(p.start)
      : `${Number(p.start.slice(8, 10))} a ${dayMonth(end)}`;
  }
  if (!p.start) return "até " + dayMonth(p.end);
  if (!p.end) return "desde " + dayMonth(p.start);
  return `${dayMonth(p.start)} a ${dayMonth(p.end)}`;
}
const presets: [Preset, string][] = [
  ["month", "Este mês"],
  ["lastMonth", "Mês passado"],
  ["90days", "90 dias"],
  ["all", "Tudo"],
  ["custom", "Personalizado"],
];
// Chips do período sobre a faixa verde. "Personalizado" abre as datas.
export function PeriodChips({
  period,
  onChange,
}: {
  period: PeriodChoice;
  onChange: (p: PeriodChoice) => void;
}) {
  const [custom, setCustom] = useState(false);
  return (
    <>
      <div className="hero-chips" role="group" aria-label="Período">
        {presets.map(([preset, label]) => (
          <button
            key={preset}
            type="button"
            aria-pressed={period.preset === preset}
            aria-haspopup={preset === "custom" ? "dialog" : undefined}
            onClick={() =>
              preset === "custom"
                ? setCustom(true)
                : onChange({ preset, ...presetPeriod(preset, today()) })
            }
          >
            {label}
          </button>
        ))}
      </div>
      {custom && (
        <CustomPeriod
          period={period}
          onClose={() => setCustom(false)}
          onChange={(p) => {
            onChange(p);
            setCustom(false);
          }}
        />
      )}
    </>
  );
}
function CustomPeriod({
  period,
  onChange,
  onClose,
}: {
  period: PeriodChoice;
  onChange: (p: PeriodChoice) => void;
  onClose: () => void;
}) {
  const [start, setStart] = useState(period.start),
    [end, setEnd] = useState(period.end);
  return (
    <Dialog
      title="Período personalizado"
      description="Escolha de quando são os valores que aparecem nas telas."
      onClose={onClose}
    >
      <form
        className="sheet-form"
        onSubmit={(e) => {
          e.preventDefault();
          onChange({ preset: "custom", start, end });
        }}
      >
        <div className="grid-2">
          <label className="field">
            De
            <input
              type="date"
              max={end || undefined}
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label className="field">
            Até
            <input
              type="date"
              min={start || undefined}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
        </div>
        <div className="sheet-actions">
          <button className="button primary">Mostrar período</button>
          <button type="button" className="button ghost" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </form>
    </Dialog>
  );
}
// Confirmação para ações que não têm volta.
export function Confirm({
  title,
  description,
  confirm,
  danger = false,
  busy = false,
  error = "",
  notice = false,
  onConfirm,
  onClose,
}: {
  title: string;
  description: ReactNode;
  confirm: string;
  danger?: boolean;
  busy?: boolean;
  error?: string;
  // Só um aviso: sem o botão Cancelar.
  notice?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      title={title}
      description={description}
      onClose={onClose}
      busy={busy}
    >
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <div className="sheet-actions">
        <button
          type="button"
          className={"button " + (danger ? "danger-solid" : "primary")}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Salvando…" : confirm}
        </button>
        {!notice && (
          <button
            type="button"
            className="button ghost"
            disabled={busy}
            onClick={onClose}
          >
            Cancelar
          </button>
        )}
      </div>
    </Dialog>
  );
}
